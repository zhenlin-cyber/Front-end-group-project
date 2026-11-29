import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore'
import { db } from '../firebase'
import { clearUserStats } from './badges'

// attendance/{eventId}_{userId}: written only by the event's host, only for
// people who RSVP'd, and only once the event has started (see firestore.rules).
// No record means a no-show, so nothing negative is ever stored.
const attendanceRef = (eventId, userId) => doc(db, 'attendance', `${eventId}_${userId}`)

// Calls `onChange` with the Set of user IDs confirmed for this event, live.
export function watchAttendance(eventId, onChange, onError) {
  return onSnapshot(
    query(collection(db, 'attendance'), where('eventId', '==', eventId)),
    (snap) => onChange(new Set(snap.docs.map((d) => d.data().userId).filter((v) => typeof v === 'string'))),
    onError,
  )
}

export async function confirmAttendance(eventId, hostId, userId) {
  await setDoc(attendanceRef(eventId, userId), { eventId, userId, hostId, attended: true })
  clearUserStats(userId) // so their badge shows the new count
}

// Undo a mistaken confirmation.
export async function unconfirmAttendance(eventId, userId) {
  await deleteDoc(attendanceRef(eventId, userId))
  clearUserStats(userId)
}
