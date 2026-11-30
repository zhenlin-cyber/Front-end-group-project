import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore'
import { db } from '../firebase'
import { clearUserStats } from './badges'

// attendance/{eventId_userId} exists only for people the host confirmed.
// No record means a no-show; nothing negative is ever stored.
const attendanceRef = (eventId, userId) => doc(db, 'attendance', `${eventId}_${userId}`)

// IDs of people already confirmed for this event.
export async function loadConfirmedIds(eventId) {
  const snap = await getDocs(query(collection(db, 'attendance'), where('eventId', '==', eventId)))
  return new Set(snap.docs.map((d) => d.data().userId))
}

// The security rules only let the event's host do this, only for people who
// RSVP'd, and never for the host themselves.
export async function confirmAttendance(eventId, hostId, userId) {
  await setDoc(attendanceRef(eventId, userId), { eventId, userId, hostId, attended: true })
  clearUserStats(userId) // so their badge count refreshes
}

// Undo a mistaken confirmation.
export async function unconfirmAttendance(eventId, userId) {
  await deleteDoc(attendanceRef(eventId, userId))
  clearUserStats(userId)
}
