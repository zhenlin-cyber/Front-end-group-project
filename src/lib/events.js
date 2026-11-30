import { collection, doc, getDocs, limit, query, runTransaction, serverTimestamp, Timestamp, where, writeBatch } from 'firebase/firestore'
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
    version: count(d.version) ?? 0,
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
      version: 0, // +1 on every host edit; see updateEvent
      hostId: host.uid,
      createdAt: serverTimestamp(),
    })
  })
  return eventId
}

// Thrown when an event has already ended. Past events are locked: no RSVP
// changes and no deleting.
export class EventEndedError extends Error {
  constructor() {
    super('This event has ended.')
    this.name = 'EventEndedError'
  }
}

// Thrown when an edit would leave fewer spots than people already going.
// `goingCount` is the count at the time of the save, which may be higher than
// when the edit form loaded if people RSVPed in between.
export class CapacityBelowGoingError extends Error {
  constructor(goingCount) {
    super(`${goingCount} people are already going.`)
    this.name = 'CapacityBelowGoingError'
    this.goingCount = goingCount
  }
}

// Thrown when the event was edited (say in another tab) after the form being
// saved was loaded. Saving anyway would silently undo that edit.
export class StaleEventError extends Error {
  constructor() {
    super('This event was changed since it was loaded.')
    this.name = 'StaleEventError'
  }
}

// Saves the host's edits to events/{eventId}. Only the editable fields are
// written: the host, creation time and going count stay as they are (the
// rules refuse changes to those anyway).
//
// The new capacity is checked against the going count inside a transaction,
// so an RSVP that lands while the host is editing can't leave the event with
// more people going than spots. The rules enforce the same check.
//
// `baseVersion` is the event's `version` when the form loaded (from
// readEvent). Every edit bumps it, so if it has moved, someone saved in
// between and this throws StaleEventError instead of overwriting their
// changes. RSVPs don't bump it, so they never cause a conflict.
export async function updateEvent(eventId, e, baseVersion) {
  const ref = doc(db, 'events', eventId)
  const fields = editableFields(e)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Event not found.')
    const current = readEvent(snap)
    if (current.version !== baseVersion) throw new StaleEventError()
    const going = current.goingCount ?? 0
    if (fields.capacity != null && fields.capacity < going) throw new CapacityBelowGoingError(going)
    tx.update(ref, { ...fields, version: current.version + 1 })
  })
}

// Firestore allows 500 writes per transaction or batch; leave room for the
// event itself.
const DELETE_CHUNK = 450

const rsvpsFor = (eventId, max) =>
  getDocs(query(collection(db, 'rsvps'), where('eventId', '==', eventId), limit(max)))

// Deletes events/{eventId} and its RSVPs (host only, per the rules). RSVPs
// carry attendees' names and photos, so they go with the event rather than
// staying readable after it's gone.
// Ended events can't be deleted (they count toward badges), so this reads the
// event as it is now and throws EventEndedError if it's over. The rules check
// the same.
//
// A transaction can't run a query, so the RSVPs are looked up first and
// deleted in the same write as the event. One made between the lookup and the
// delete (or past the first chunk) is swept up afterwards: once the event is
// gone no new RSVPs can be made, so the sweep finds everything left.
export async function deleteEvent(eventId) {
  const ref = doc(db, 'events', eventId)
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists()) return // already gone; the sweep below still tidies up
    if (hasEnded(readEvent(snap))) throw new EventEndedError()
    const rsvps = await rsvpsFor(eventId, DELETE_CHUNK)
    rsvps.docs.forEach((r) => tx.delete(r.ref))
    tx.delete(ref)
  })
  for (;;) {
    const rest = await rsvpsFor(eventId, DELETE_CHUNK)
    if (rest.empty) break
    const batch = writeBatch(db)
    rest.docs.forEach((r) => batch.delete(r.ref))
    await batch.commit()
  }
}

// An event has ended once its end time passes (or its start, if it has no end).
// Ended events are locked: no new RSVPs or changes. The rules enforce this too.
export function hasEnded(event, now = new Date()) {
  const end = event.endsAt || event.startsAt
  return Boolean(end && end <= now)
}

