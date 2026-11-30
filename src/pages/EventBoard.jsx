import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { Link } from 'react-router-dom'
import { EventLocations } from '../components/EventMap'
import { Card, DateTile, InfoRow, Title } from '../components/ui'
import { db } from '../firebase'
import { readEvent } from '../lib/events'

// "Sat, Nov 28 · 3:00 PM"
const formatStart = (d) =>
  d ? `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : 'Time TBD'

function hasCoordinates({ lat, lng }) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lng) && Math.abs(lng) <= 180
}

export default function EventBoard() {
  const [events, setEvents] = useState(null)
  const [error, setError] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [hoveredId, setHoveredId] = useState(null) // list row under the mouse → its pin grows

  useEffect(() => {
    const stop = onSnapshot(
      collection(db, 'events'),
      (snapshot) => {
        setNow(Date.now())
        // readEvent checks each field's type (dates become Dates); expiresAt
        // stays a Firestore Timestamp for the expiry logic below.
        setEvents(snapshot.docs.map((doc) => ({ ...readEvent(doc), expiresAt: doc.data().expiresAt })))
      },
      (err) => {
        console.error('Event board listener failed:', err)
        setError(true)
      },
    )
    return stop
  }, [])

  const nextExpiration = events?.reduce((next, event) => {
    const expiresAt = event.expiresAt?.toMillis?.()
    return expiresAt > now ? Math.min(next, expiresAt) : next
  }, Infinity)
  useEffect(() => {
    if (!Number.isFinite(nextExpiration)) return
    const delay = Math.min(Math.max(0, nextExpiration - Date.now()), 2_147_483_647)
    const timer = window.setTimeout(() => setNow(Date.now()), delay)
    return () => window.clearTimeout(timer)
  }, [nextExpiration, now])

  const [eventList, mappedEvents] = useMemo(() => {
    const active = (events || [])
      .filter((event) => (event.expiresAt?.toMillis?.() ?? Infinity) > now)
      .sort((a, b) => (a.startsAt?.getTime() ?? Infinity) - (b.startsAt?.getTime() ?? Infinity))
    return [active, active.filter(hasCoordinates)]
  }, [events, now])

  return (
    <section className="event-board">
      <Title>Event map</Title>
      {error ? (
        <p role="status" className="error">Couldn't load events. Refresh to try again.</p>
      ) : events === null ? (
        <p role="status" className="muted">Loading events…</p>
      ) : (
        <>
          {eventList.length > 0 ? (
            <>
              <EventLocations events={mappedEvents} highlightId={hoveredId} />
              <h2>Events</h2>
              <ul className="event-board-list">
                {eventList.map((event) => (
                  <li
                    key={event.id}
                    onMouseEnter={() => setHoveredId(event.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(event.id)}
                    onBlur={() => setHoveredId(null)}
                  >
                    <Link to={`/events/${encodeURIComponent(event.id)}`} className="event-board-row">
                      <Card>
                        <InfoRow
                          leading={event.startsAt ? <DateTile date={event.startsAt} /> : null}
                          title={event.title}
                          subtitle={[formatStart(event.startsAt), event.locationName].filter(Boolean).join(' · ')}
                        />
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="muted">No upcoming events yet.</p>}
        </>
      )}
    </section>
  )
}
