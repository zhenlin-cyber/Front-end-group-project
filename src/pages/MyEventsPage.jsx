import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { loadMyEvents, splitByEnd } from '../lib/myEvents'
import { Body, Button, Card, DateTile, InfoRow, Label, Section, Stack, Tile, Title } from '../components/ui'

// P4's attendance confirmation screen. Agree the real URL with P4 and change it here.
const confirmAttendancePath = (eventId) => `/events/${eventId}/attendance`

// "Fri, Dec 4 · 3-5 PM"
function formatWhen(start, end) {
  if (!start) return 'Time TBD'
  const day = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const time = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return end ? `${day} · ${time(start)} – ${time(end)}` : `${day} · ${time(start)}`
}

function EventRow({ event, note, action }) {
  return (
    <Card as="li" className="me-row">
      <Link to={`/events/${event.id}`} className="me-row__link">
        <InfoRow
          leading={event.startsAt ? <DateTile date={event.startsAt} /> : <Tile size={48} aria-hidden="true" />}
          title={event.title}
          subtitle={[formatWhen(event.startsAt, event.endsAt), event.locationName, note].filter(Boolean).join(' · ')}
        />
      </Link>
      {action}
    </Card>
  )
}

function EventList({ title, events, empty, renderRow }) {
  return (
    <Section title={`${title} (${events.length})`}>
      {events.length === 0 ? (
        <Body className="muted">{empty}</Body>
      ) : (
        <ul className="me-list">{events.map(renderRow)}</ul>
      )}
    </Section>
  )
}

export default function MyEventsPage() {
  const { user } = useAuth()
  const uid = user?.uid
  const [result, setResult] = useState({ uid: null, status: 'loading' })

  // One-time read; this page doesn't need live updates. Re-runs if the user changes.
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    loadMyEvents(uid)
      .then((data) => !cancelled && setResult({ uid, status: 'ready', ...data }))
      .catch((err) => {
        console.error('Loading My Events failed:', err)
        if (!cancelled) setResult({ uid, status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [uid])

  const status = result.uid === uid ? result.status : 'loading'
  const ready = status === 'ready'
  const attending = useMemo(() => splitByEnd(ready ? result.attending : []), [ready, result])
  const hosting = useMemo(() => splitByEnd(ready ? result.hosting : []), [ready, result])

  if (status === 'loading') return <p className="center muted">Loading your events…</p>
  if (status === 'error') return <p className="center error">Couldn't load your events. Try refreshing.</p>

  const attendingRow = (e) => (
    <EventRow key={e.id} event={e} note={e.myStatus === 'interested' ? 'Interested' : 'Going'} />
  )
  const hostingRow = (e, isPast) => (
    <EventRow
      key={e.id}
      event={e}
      action={
        isPast && (
          <Button to={confirmAttendancePath(e.id)} className="me-row__action">
            Confirm attendance
          </Button>
        )
      }
    />
  )

  return (
    <div className="me-page">
      <Stack>
        <Title>My events</Title>

        <Stack>
          <Label as="h2" className="me-group">Attending</Label>
          <EventList
            title="Upcoming"
            events={attending.upcoming}
            empty="You haven't RSVP'd to any upcoming events."
            renderRow={attendingRow}
          />
          <EventList
            title="Past"
            events={attending.past}
            empty="Events you've attended will show up here once they end."
            renderRow={attendingRow}
          />
        </Stack>

        <Stack>
          <Label as="h2" className="me-group">Hosting</Label>
          <EventList
            title="Upcoming"
            events={hosting.upcoming}
            empty="You're not hosting any upcoming events."
            renderRow={(e) => hostingRow(e, false)}
          />
          <EventList
            title="Past"
            events={hosting.past}
            empty="Events you hosted will show up here once they end."
            renderRow={(e) => hostingRow(e, true)}
          />
        </Stack>
      </Stack>
    </div>
  )
}
