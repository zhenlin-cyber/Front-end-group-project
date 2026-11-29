import { collection, documentId, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { readEvent } from './events'
import { rsvpStatus } from './rsvps'

// Firestore allows at most 30 values in an `in` query.
const IN_LIMIT = 30

// Loads events by ID, 30 at a time. IDs whose event was deleted are skipped.
async function loadEvents(ids) {
  const chunks = []
  for (let i = 0; i < ids.length; i += IN_LIMIT) chunks.push(ids.slice(i, i + IN_LIMIT))
  const snaps = await Promise.all(
    chunks.map((chunk) => getDocs(query(collection(db, 'events'), where(documentId(), 'in', chunk)))),
  )
  return snaps.flatMap((snap) => snap.docs.map(readEvent))
}

// One-time read of everything the My Events page shows for `uid`:
//   attending: events the user RSVP'd to (each with `myStatus`: 'going' | 'interested')
//   hosting:   events where hostId == uid (each with `attendedCount`, how many
//              guests the host confirmed came)
// Neither list is split into upcoming/past here; see splitByEnd below.
export async function loadMyEvents(uid) {
  const [rsvpSnap, hostedSnap, attendanceSnap] = await Promise.all([
    getDocs(query(collection(db, 'rsvps'), where('userId', '==', uid))),
    getDocs(query(collection(db, 'events'), where('hostId', '==', uid))),
    getDocs(query(collection(db, 'attendance'), where('hostId', '==', uid))),
  ])

  const attendedByEvent = new Map()
  attendanceSnap.docs.forEach((d) => {
    const { eventId } = d.data()
    if (typeof eventId === 'string') attendedByEvent.set(eventId, (attendedByEvent.get(eventId) || 0) + 1)
  })

  const statusByEvent = new Map()
  rsvpSnap.docs.forEach((d) => {
    const data = d.data()
    if (typeof data.eventId === 'string') statusByEvent.set(data.eventId, rsvpStatus(data))
  })

  const attending = (await loadEvents([...statusByEvent.keys()])).map((e) => ({
    ...e,
    myStatus: statusByEvent.get(e.id),
  }))
  const hosting = hostedSnap.docs.map((d) => {
    const e = readEvent(d)
    return { ...e, attendedCount: attendedByEvent.get(e.id) || 0 }
  })
  return { attending, hosting }
}

// Splits events into ones that haven't ended yet and ones that have.
// Upcoming are soonest first; past are most recent first. An event with no
// end time counts as ended once it has started.
export function splitByEnd(events, now = new Date()) {
  const endOf = (e) => e.endsAt || e.startsAt
  const time = (d) => (d ? d.getTime() : 0)
  const upcoming = []
  const past = []
  for (const e of events) {
    const end = endOf(e)
    ;(end && end <= now ? past : upcoming).push(e)
  }
  upcoming.sort((a, b) => time(a.startsAt) - time(b.startsAt))
  past.sort((a, b) => time(b.startsAt) - time(a.startsAt))
  return { upcoming, past }
}
