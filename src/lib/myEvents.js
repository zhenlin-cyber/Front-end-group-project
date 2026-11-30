import { collection, documentId, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { readEvent } from './events'
import { INTERESTED, rsvpStatus } from './rsvps'

// Firestore allows at most 30 values in an `in` query.
const IN_LIMIT = 30

// Loads events by ID, 30 at a time. IDs whose event was deleted are skipped.
export async function loadEvents(ids) {
  const chunks = []
  for (let i = 0; i < ids.length; i += IN_LIMIT) chunks.push(ids.slice(i, i + IN_LIMIT))
  const snaps = await Promise.all(
    chunks.map((chunk) => getDocs(query(collection(db, 'events'), where(documentId(), 'in', chunk)))),
  )
  return snaps.flatMap((snap) => snap.docs.map(readEvent))
}

// One-time read of everything the My Events page shows for `uid`:
//   attending: events the user RSVP'd to (each with `myStatus`: 'going' | 'interested')
//   hosting:   events where hostId == uid (each with `interestedCount`, since
//              events only store the going count)
// Neither list is split into upcoming/past here; see splitByEnd below.
export async function loadMyEvents(uid) {
  const [rsvpSnap, hostedSnap] = await Promise.all([
    getDocs(query(collection(db, 'rsvps'), where('userId', '==', uid))),
    getDocs(query(collection(db, 'events'), where('hostId', '==', uid))),
  ])

  const statusByEvent = new Map()
  rsvpSnap.docs.forEach((d) => {
    const data = d.data()
    if (typeof data.eventId === 'string') statusByEvent.set(data.eventId, rsvpStatus(data))
  })

  const attending = (await loadEvents([...statusByEvent.keys()])).map((e) => ({
    ...e,
    myStatus: statusByEvent.get(e.id),
  }))
  const hosting = hostedSnap.docs.map(readEvent)
  const interested = await countInterested(hosting.map((e) => e.id))
  return {
    attending,
    hosting: hosting.map((e) => ({ ...e, interestedCount: interested.get(e.id) || 0 })),
  }
}

// How many Interested RSVPs each event has, 30 events per query. The query
// filters on eventId alone and the status is checked here, so it runs on
// Firestore's automatic single-field index (an eventId + status filter would
// need a composite index to be deployed first).
async function countInterested(ids) {
  const counts = new Map()
  const chunks = []
  for (let i = 0; i < ids.length; i += IN_LIMIT) chunks.push(ids.slice(i, i + IN_LIMIT))
  const snaps = await Promise.all(
    chunks.map((chunk) => getDocs(query(collection(db, 'rsvps'), where('eventId', 'in', chunk)))),
  )
  for (const snap of snaps) {
    for (const d of snap.docs) {
      const data = d.data()
      if (rsvpStatus(data) === INTERESTED) counts.set(data.eventId, (counts.get(data.eventId) || 0) + 1)
    }
  }
  return counts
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
