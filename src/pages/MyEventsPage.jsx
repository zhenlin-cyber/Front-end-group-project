import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { loadMyEvents, splitByEnd } from '../lib/myEvents'
import { useNow } from '../lib/useNow'
import { Body, Card, DateTile, InfoRow, Label, Section, Stack, Tile, Title } from '../components/ui'

// "Fri, Dec 4 · 3-5 PM"
function formatWhen(start, end) {
  if (!start) return 'Time TBD'
  const day = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const time = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return end ? `${day} · ${time(start)} – ${time(end)}` : `${day} · ${time(start)}`
}

// Going is a solid pill, Interested an outlined one, so the two read apart at a glance.
function StatusBadge({ status }) {
  const going = status !== 'interested'
  return (
    <span className={`me-status ${going ? 'me-status--going' : 'me-status--interested'}`}>
      {going ? 'Going' : 'Interested'}
    </span>
  )
}

// One event as a card: date tile, title, time and place, linking to the event
// page. `badge` adds a Going/Interested pill.
function EventRow({ event, note, badge }) {
  return (
    <Card as="li" className={`me-row ${badge === 'interested' ? 'me-row--interested' : ''}`.trim()}>
      <Link to={`/events/${event.id}`} className="me-row__link">
        <InfoRow
          leading={event.startsAt ? <DateTile date={event.startsAt} /> : <Tile size={48} aria-hidden="true" />}
          title={event.title}
          subtitle={[formatWhen(event.startsAt, event.endsAt), event.locationName, note].filter(Boolean).join(' · ')}
        />
      </Link>
      {badge && <StatusBadge status={badge} />}
    </Card>
  )
}

// A titled group of event rows with its count, e.g. "Upcoming · Going (2)".
// Shows `empty` when there's nothing in it, and an optional `hint` line.
function EventList({ title, events, empty, renderRow, hint }) {
  return (
    <Section title={`${title} (${events.length})`}>
      {hint && events.length > 0 && <Body className="muted me-hint">{hint}</Body>}
      {events.length === 0 ? (
        <Body className="muted">{empty}</Body>
      ) : (
        <ul className="me-list">{events.map(renderRow)}</ul>
      )}
    </Section>
  )
}

// My events (/my-events): events you RSVP'd to (Attending) and events you
// created (Hosting), each split into upcoming and past.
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

  // Results belong to one user: if someone else signs in, show Loading until
  // their own events arrive, never the previous person's.
  const status = result.uid === uid ? result.status : 'loading'
  const ready = status === 'ready'
  // Re-renders when any listed event ends, so it moves from Upcoming to Past.
  const now = useNow(ready ? [...result.attending, ...result.hosting].map((e) => e.endsAt || e.startsAt) : [])
  const attending = useMemo(() => splitByEnd(ready ? result.attending : [], now), [ready, result, now])
  const hosting = useMemo(() => splitByEnd(ready ? result.hosting : [], now), [ready, result, now])

  if (status === 'loading') return <p className="center muted">Loading your events…</p>
  if (status === 'error') return <p className="center error">Couldn't load your events. Try refreshing.</p>

  // Upcoming RSVPs are split, so "I'm in" and "maybe" don't blur together.
  const upcomingGoing = attending.upcoming.filter((e) => e.myStatus !== 'interested')
  const upcomingInterested = attending.upcoming.filter((e) => e.myStatus === 'interested')
  const attendingRow = (e) => <EventRow key={e.id} event={e} badge={e.myStatus === 'interested' ? 'interested' : 'going'} />
  const hostingRow = (e) => <EventRow key={e.id} event={e} />

  return (
    <div className="me-page">
      <Stack>
        <Title>My events</Title>

        <Stack>
          <Label as="h2" className="me-group">Attending</Label>
          {attending.upcoming.length === 0 ? (
            <EventList
              title="Upcoming"
              events={[]}
              empty="You haven't RSVP'd to any upcoming events."
              renderRow={attendingRow}
            />
          ) : (
            <>
              <EventList
                title="Upcoming · Going"
                events={upcomingGoing}
                empty="Nothing you've committed to yet."
                renderRow={attendingRow}
                hint="You've saved a spot. Hosts count on you showing up."
              />
              <EventList
                title="Upcoming · Interested"
                events={upcomingInterested}
                empty="No maybes right now."
                renderRow={attendingRow}
                hint="No spot held. Switch to Going on the event page if you decide to come."
              />
            </>
          )}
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
            renderRow={hostingRow}
          />
          <EventList
            title="Past"
            events={hosting.past}
            empty="Events you hosted will show up here once they end."
            renderRow={hostingRow}
          />
        </Stack>
      </Stack>
    </div>
  )
}
