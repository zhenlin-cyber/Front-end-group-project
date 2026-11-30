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

// Only events with a real latitude/longitude can be pinned on the map.
function hasCoordinates({ lat, lng }) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lng) && Math.abs(lng) <= 180
}

// The event board (/board): a map of upcoming events with the list below it.
// Events update live, and each one drops off the board when it ends.
export default function EventBoard() {
  const [events, setEvents] = useState(null) // null = still loading
  const [error, setError] = useState(false)
  const [now, setNow] = useState(() => Date.now()) // the time used to hide ended events
  const [hoveredId, setHoveredId] = useState(null) // list row under the mouse → its pin grows

  // Live listener on every event: Firestore calls this again whenever an event
  // is added, changed or deleted, so the board never needs a refresh.
  // Returning `stop` unsubscribes when you leave the page.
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

  // Posts expire when the event ends. Find the next one to expire and set a
  // timer for that moment, so it disappears from the board on time.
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

  // Events that haven't ended, soonest first (list), and the ones that can be
  // pinned (map). useMemo only recalculates when the events or time change.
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
                  // Hovering or focusing a row enlarges its pin on the map.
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
