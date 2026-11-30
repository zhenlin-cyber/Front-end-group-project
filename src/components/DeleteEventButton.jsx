import { useState } from 'react'
import { deleteEvent } from '../lib/events'
import { Button } from './ui'
import trashIcon from '../assets/board/trash.svg'

// The red "Delete event" button (Figma host view and edit event). Deleting
// can't be undone, so the first click asks right here on the page; the second
// deletes. `onBusy(true|false)` reports while the delete is running, and
// `onDeleted()` runs once it's gone.
export default function DeleteEventButton({ eventId, onDeleted, onBusy, disabled = false, className = '' }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const remove = async () => {
    setDeleting(true)
    onBusy?.(true)
    setError('')
    try {
      await deleteEvent(eventId)
      onDeleted()
    } catch (err) {
      console.error(err)
      setError("Couldn't delete the event. Try again.")
      setDeleting(false)
      onBusy?.(false)
    }
  }

  if (!confirming) {
    return (
      <Button className={`ed-delete ${className}`.trim()} disabled={disabled} onClick={() => setConfirming(true)}>
        <img src={trashIcon} alt="" width="18" height="18" />
        Delete event
      </Button>
    )
  }

  return (
    <div className={`ed-delete-confirm ${className}`.trim()} role="group" aria-labelledby={`delete-${eventId}`}>
      <p id={`delete-${eventId}`}>
        <strong>Delete this event?</strong> It comes off the map and everyone's RSVPs go with it. This can't be undone.
      </p>
      <div className="ed-delete-confirm__actions">
        <Button className="ed-delete" loading={deleting} disabled={disabled || deleting} onClick={remove}>
          <img src={trashIcon} alt="" width="18" height="18" />
          {deleting ? 'Deleting…' : 'Delete event'}
        </Button>
        <Button disabled={deleting} onClick={() => setConfirming(false)} autoFocus>Keep it</Button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
