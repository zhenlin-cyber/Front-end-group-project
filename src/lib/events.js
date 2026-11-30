import { collection, deleteDoc, doc, runTransaction, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'

// Activity types, matching the board's filter chips in Figma.
export const ACTIVITY_TYPES = [
  { value: 'sports', label: 'Sports' },
  { value: 'experiences', label: 'Experiences' },
  { value: 'nature', label: 'Nature' },
  { value: 'arts', label: 'Arts' },
]

const TYPES = new Set(ACTIVITY_TYPES.map((t) => t.value))
const str = (v) => (typeof v === 'string' ? v : '')
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const count = (v) => (Number.isInteger(v) && v >= 0 ? v : null)
const date = (v) => (v instanceof Timestamp ? v.toDate() : null)

// Turns an event snapshot into values that are safe to render. The security
// rules check field types, but older or hand-edited events could still hold
// anything, and one bad field shouldn't take down a public page. Text fields
// are always strings ('' when missing), numbers are finite or null, and times
// are Dates or null.
export function readEvent(snap) {
  const d = snap.data() || {}
  const lat = num(d.lat)
  const lng = num(d.lng)
  const hasPoint = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  return {
    id: snap.id,
    title: str(d.title) || 'Untitled event',
    activityType: TYPES.has(d.activityType) ? d.activityType : null,
    description: str(d.description),
    lat: hasPoint ? lat : null,
    lng: hasPoint ? lng : null,
    locationName: str(d.locationName),
    address: str(d.address),
    capacity: count(d.capacity) || null,
    goingCount: count(d.goingCount),
    startsAt: date(d.startsAt),
    endsAt: date(d.endsAt),
    hostId: str(d.hostId) || null,
  }
}

// The fields the host fills in, as stored. Shared by create and edit so the
// two can't drift apart.
function editableFields(e) {
  return {
    title: e.title,
    activityType: e.activityType,
    description: e.description || null,
    lat: e.lat,
    lng: e.lng,
    locationName: e.locationName,
    address: e.address || null,
    capacity: e.capacity ?? null,
    startsAt: Timestamp.fromDate(e.startsAt),
    endsAt: Timestamp.fromDate(e.endsAt),
    expiresAt: Timestamp.fromDate(e.endsAt),
  }
}

// A fresh event ID. Pick one per form, before the first submit, and pass it to
// every createEvent attempt for that form.
export function newEventId() {
  return doc(collection(db, 'events')).id
}

// Creates events/{eventId} and returns the ID.
// Shape matches the README data model; description, address and capacity are optional.
// Posts expire when the event ends, so the board only shows what's happening now.
//
// Safe to retry with the same ID: if an earlier attempt already saved the event
// (say its reply was lost), this returns that event instead of posting a duplicate.
export async function createEvent(host, eventId, e) {
  const ref = doc(db, 'events', eventId)
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(ref)
    if (existing.exists()) {
      if (existing.data().hostId === host.uid) return // already posted
      throw new Error('Event ID already in use.')
    }
    tx.set(ref, {
      ...editableFields(e),
      goingCount: 0, // kept in step with RSVPs; see lib/rsvps.js
      hostId: host.uid,
      createdAt: serverTimestamp(),
    })
  })
  return eventId
}

// Saves the host's edits to events/{eventId}. Only the editable fields are
// written: the host, creation time and going count stay as they are (the
// rules refuse changes to those anyway).
export function updateEvent(eventId, e) {
  return updateDoc(doc(db, 'events', eventId), editableFields(e))
}

// Deletes events/{eventId} (host only, per the rules). RSVPs to it are left in
// place; pages skip RSVPs whose event is gone, and badges don't count them.
export function deleteEvent(eventId) {
  return deleteDoc(doc(db, 'events', eventId))
}

// An event has ended once its end time passes (or its start, if it has no end).
// Ended events are locked: no new RSVPs or changes. The rules enforce this too.
export function hasEnded(event, now = new Date()) {
  const end = event.endsAt || event.startsAt
  return Boolean(end && end <= now)
}

