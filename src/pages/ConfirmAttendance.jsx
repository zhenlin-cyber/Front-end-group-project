import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/authContext'
import { readEvent } from '../lib/events'
import { GOING, rsvpStatus } from '../lib/rsvps'
import { confirmAttendance, loadConfirmedIds, unconfirmAttendance } from '../lib/attendance'
import { BackLink, Body, Button, Card, Person, Stack, Title } from '../components/ui'

const text = (v) => (typeof v === 'string' ? v : '')

export default function ConfirmAttendance() {
  const { eventId } = useParams()
  const { user } = useAuth()
  const uid = user.uid // this route is wrapped in ProtectedRoute
  const [state, setState] = useState({ key: null, status: 'loading' })
  const [confirmed, setConfirmed] = useState(new Set())
  const [busyId, setBusyId] = useState(null)
  const [now] = useState(() => new Date()) // when the page opened
  const [error, setError] = useState('')

  // One-time read: the event, who RSVP'd, and who is already confirmed.
  useEffect(() => {
    const key = `${eventId}_${uid}`
    let cancelled = false
    ;(async () => {
      try {
        const snap = await getDoc(doc(db, 'events', eventId))
        if (!snap.exists()) return !cancelled && setState({ key, status: 'not-found' })
        const event = readEvent(snap)
        if (event.hostId !== uid) return !cancelled && setState({ key, status: 'not-host' })

        const [rsvpSnap, confirmedIds] = await Promise.all([
          getDocs(query(collection(db, 'rsvps'), where('eventId', '==', eventId))),
          loadConfirmedIds(eventId),
        ])
        // Only people who said they're going; the host can't confirm themselves.
        const people = rsvpSnap.docs
          .map((d) => d.data())
          .filter((r) => rsvpStatus(r) === GOING && r.userId !== uid)
          .map((r) => ({
            uid: text(r.userId),
            name: text(r.displayName) || 'Link Up member',
            photoURL: text(r.photoURL) || null,
          }))
        if (cancelled) return
        setConfirmed(confirmedIds)
        setState({ key, status: 'ready', event, people })
      } catch (err) {
        console.error('Loading attendance failed:', err)
        if (!cancelled) setState({ key, status: 'error' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [eventId, uid])

  const status = state.key === `${eventId}_${uid}` ? state.status : 'loading'
  if (status === 'loading') return <p className="center muted">Loading attendance…</p>
  if (status === 'not-found') return <p className="center">This event doesn't exist.</p>
  if (status === 'not-host') return <p className="center">Only the host can confirm attendance.</p>
  if (status === 'error') return <p className="center error">Couldn't load this event. Try refreshing.</p>

  const { event, people } = state
  const started = event.startsAt && event.startsAt <= now

  const toggle = async (person) => {
    const isConfirmed = confirmed.has(person.uid)
    setBusyId(person.uid)
    setError('')
    try {
      if (isConfirmed) await unconfirmAttendance(eventId, person.uid)
      else await confirmAttendance(eventId, uid, person.uid)
      setConfirmed((prev) => {
        const next = new Set(prev)
        if (isConfirmed) next.delete(person.uid)
        else next.add(person.uid)
        return next
      })
    } catch (err) {
      console.error(err)
      setError(`Couldn't update ${person.name}. Try again.`)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="me-page">
      <Stack>
        <BackLink to="/my-events">Back to my events</BackLink>
        <Title>Confirm attendance</Title>
        <Body>
          {event.title} — mark who showed up. This counts toward their attendance badge. People you
          don't mark are simply not counted.
        </Body>

        {!started && <p className="muted">You can confirm attendance once the event has started.</p>}
        {error && <p className="error">{error}</p>}

        {people.length === 0 ? (
          <Body className="muted">No one has RSVP'd as going.</Body>
        ) : (
          <ul className="me-list">
            {people.map((p) => (
              <Card as="li" key={p.uid} className="me-row">
                <Person uid={p.uid} name={p.name} photoURL={p.photoURL} />
                <Button
                  variant={confirmed.has(p.uid) ? 'primary' : 'secondary'}
                  className="me-row__action"
                  aria-pressed={confirmed.has(p.uid)}
                  disabled={!started || busyId === p.uid}
                  onClick={() => toggle(p)}
                >
                  {confirmed.has(p.uid) ? 'Attended ✓' : 'Confirm'}
                </Button>
              </Card>
            ))}
          </ul>
        )}
      </Stack>
    </div>
  )
}
