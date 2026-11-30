import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/authContext'
import { hasEnded, readEvent, updateEvent } from '../lib/events'
import { clearUserStats } from '../lib/badges'
import EventForm, { formFromEvent } from '../components/EventForm'
import DeleteEventButton from '../components/DeleteEventButton'

// Edit event (/events/:eventId/edit), from the Figma "edit event" frame: the
// create form, filled in with the event, plus Delete event. Only the host can
// open it, and only before the event ends (after that its times are locked).
export default function EditEvent() {
  const { eventId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [result, setResult] = useState({ eventId: null, status: 'loading' })
  const [deleting, setDeleting] = useState(false)

  // One read: the form starts from the event as it is now, and the host's
  // edits shouldn't be overwritten if someone RSVPs while they type.
  useEffect(() => {
    let cancelled = false
    getDoc(doc(db, 'events', eventId))
      .then((snap) => {
        if (cancelled) return
        setResult(snap.exists()
          ? { eventId, status: 'ready', event: readEvent(snap) }
          : { eventId, status: 'not-found' })
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setResult({ eventId, status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [eventId])

  const status = result.eventId === eventId ? result.status : 'loading'
  if (status === 'loading') return <p className="center muted">Loading event…</p>
  if (status === 'not-found') return <p className="center">This event doesn't exist.</p>
  if (status === 'error') return <p className="center error">Couldn't load this event.</p>

  const { event } = result
  if (event.hostId !== user.uid) return <p className="center">Only the host can edit this event.</p>
  if (hasEnded(event)) return <p className="center">This event has ended, so it can't be edited.</p>

  const detailsPath = `/events/${encodeURIComponent(eventId)}`
  return (
    <EventForm
      key={eventId}
      initial={formFromEvent(event)}
      heading="Edit event"
      submitLabel="Save event"
      savingLabel="Saving…"
      saveError="Couldn't save your changes. Try again."
      backTo={detailsPath}
      backLabel="Back to event"
      minCapacity={event.goingCount ?? 0}
      busy={deleting}
      onSave={async (changes) => {
        await updateEvent(eventId, changes)
        navigate(detailsPath)
      }}
      onCancel={() => navigate(detailsPath)}
      footer={
        <DeleteEventButton
          eventId={eventId}
          className="ce-delete"
          onBusy={setDeleting}
          onDeleted={() => {
            clearUserStats(user.uid) // hosted count changed
            navigate('/my-events', { replace: true })
          }}
        />
      }
    />
  )
}
