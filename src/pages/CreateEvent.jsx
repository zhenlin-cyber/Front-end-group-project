import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { createEvent, newEventId } from '../lib/events'
import EventForm, { EMPTY_FORM } from '../components/EventForm'

// Create event (/events/new): the shared event form, empty.
export default function CreateEvent() {
  const { user } = useAuth()
  const navigate = useNavigate()
  // One ID for this form: a retry after an unclear failure reuses it, so it
  // can't post the event twice.
  const [eventId] = useState(newEventId)

  return (
    <EventForm
      initial={EMPTY_FORM}
      heading="Create an event"
      submitLabel="Post event"
      savingLabel="Posting…"
      saveError="Couldn't post your event. Try again."
      onSave={async (event) => {
        await createEvent(user, eventId, event)
        navigate(`/events/${eventId}`)
      }}
      onCancel={() => navigate('/board')}
    />
  )
}
