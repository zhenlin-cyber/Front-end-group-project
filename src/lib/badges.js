import { collection, getCountFromServer, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { hasEnded } from './events'
import { loadEvents } from './myEvents'
import { GOING, rsvpStatus } from './rsvps'

// Badge tiers. Positive-only: we never store or show no-shows.
export const TIERS = [
  { min: 20, label: 'Local Fixture' },
  { min: 5, label: 'Regular' },
  { min: 0, label: 'New' },
]

export function tierFor(attendedCount) {
  return TIERS.find((t) => attendedCount >= t.min).label
}

// "Attended" = events someone else hosted that this user RSVP'd Going to and
// that have since ended. RSVPs lock when an event ends, so the count can't be
// gamed after the fact. Deleted events drop out of the count.
async function countAttended(uid) {
  const rsvpSnap = await getDocs(query(collection(db, 'rsvps'), where('userId', '==', uid)))
  const ids = rsvpSnap.docs
    .map((d) => d.data())
    .filter((r) => typeof r.eventId === 'string' && rsvpStatus(r) === GOING)
    .map((r) => r.eventId)
  const events = await loadEvents(ids)
  return events.filter((e) => e.hostId !== uid && hasEnded(e)).length
}

// Cache so a list of 20 RSVPs doesn't re-query the same user on every render.
const statsCache = new Map()

export function getUserStats(uid) {
  if (!statsCache.has(uid)) {
    const promise = Promise.all([
      countAttended(uid),
      getCountFromServer(query(collection(db, 'events'), where('hostId', '==', uid))),
    ])
      .then(([attendedCount, hosted]) => ({
        attended: attendedCount,
        hosted: hosted.data().count,
        tier: tierFor(attendedCount),
      }))
      .catch((err) => {
        statsCache.delete(uid) // let it retry next time
        throw err
      })
    statsCache.set(uid, promise)
  }
  return statsCache.get(uid)
}

// Call after someone posts an event so the next badge render shows the new number.
export function clearUserStats(uid) {
  statsCache.delete(uid)
}
