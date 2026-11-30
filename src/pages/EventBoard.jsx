import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { Link } from 'react-router-dom'
import EventMap from '../components/EventMap'
import Icon from '../components/ActivityIcon'
import { Card } from '../components/ui'
import { useAuth } from '../context/authContext'
import { db } from '../firebase'
import { ACTIVITY_TYPES, readEvent } from '../lib/events'
import { INTERESTED } from '../lib/rsvps'
import searchIcon from '../assets/board/search.svg'

// "3-5PM on Sat, Dec 5", "11AM-1PM on Sun, Dec 6", "6:30PM on Fri, Dec 4"
function formatWhen(start, end) {
  if (!start) return 'Time TBD'
  const part = (d) => {
    const h = d.getHours() % 12 || 12
    const m = d.getMinutes()
    return m ? `${h}:${String(m).padStart(2, '0')}` : `${h}`
  }
  const meridiem = (d) => (d.getHours() < 12 ? 'AM' : 'PM')
  const day = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const time = !end
    ? `${part(start)}${meridiem(start)}`
    : meridiem(start) === meridiem(end)
      ? `${part(start)}-${part(end)}${meridiem(end)}`
      : `${part(start)}${meridiem(start)}-${part(end)}${meridiem(end)}`
  return `${time} on ${day}`
}

// "2/5 going, 10 interested". Interested counts come from RSVPs, which only
// signed-in members can read, so signed-out visitors see the going count alone.
function rsvpSummary(event, interested) {
  const going = event.goingCount ?? 0
  const goingText = event.capacity != null ? `${going}/${event.capacity} going` : `${going} going`
  return interested == null ? goingText : `${goingText}, ${interested} interested`
}

// Only events with a real latitude/longitude can be pinned on the map.
function hasCoordinates({ lat, lng }) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lng) && Math.abs(lng) <= 180
}

const matchesSearch = (event, words) => {
  const text = `${event.title} ${event.locationName} ${event.address} ${event.description}`.toLowerCase()
  return words.every((w) => text.includes(w))
}

// Room the map leaves for the search bar and results panel when it zooms to
// fit the pins (matches the layout in index.css; narrow screens stack instead).
const MAP_PADDING = window.matchMedia('(min-width: 900px)').matches
  ? { top: 96, right: 64, bottom: 64, left: 500 }
  : 48

// The event board (/board): a full-screen map of upcoming events, with search
// and activity filters on top (Create event and My events are in the navbar) and the matching events listed on the left.
// Events update live, and each one drops off the board when it ends.
export default function EventBoard() {
  const { user } = useAuth()
  const [events, setEvents] = useState(null) // null = still loading
  const [error, setError] = useState(false)
  const [now, setNow] = useState(() => Date.now()) // the time used to hide ended events
  const [hoveredId, setHoveredId] = useState(null) // list row under the mouse → its pin grows
  const [search, setSearch] = useState('')
  const [activity, setActivity] = useState(null) // the chip that's on, or null for all
  const [interestedResult, setInterested] = useState({ uid: null, counts: {} })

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

  // "Interested" counts for the result cards. Events only store the going
  // count, so these are tallied from RSVPs (members only, per firestore.rules).
  const uid = user?.uid
  useEffect(() => {
    if (!uid) return
    return onSnapshot(
      query(collection(db, 'rsvps'), where('status', '==', INTERESTED)),
      (snap) => {
        const counts = {}
        snap.docs.forEach((d) => {
          const id = d.data().eventId
          if (typeof id === 'string') counts[id] = (counts[id] || 0) + 1
        })
        setInterested({ uid, counts })
      },
      (err) => console.error('Interested counts failed:', err),
    )
  }, [uid])
  const interestedCounts = uid && interestedResult.uid === uid ? interestedResult.counts : null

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

  // Events that haven't ended and match the search and chip, soonest first
  // (list), and the ones that can be pinned (map).
  const [results, mappedEvents] = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    const shown = (events || [])
      .filter((event) => (event.expiresAt?.toMillis?.() ?? Infinity) > now)
      .filter((event) => !activity || event.activityType === activity)
      .filter((event) => matchesSearch(event, words))
      .sort((a, b) => (a.startsAt?.getTime() ?? Infinity) - (b.startsAt?.getTime() ?? Infinity))
    return [shown, shown.filter(hasCoordinates)]
  }, [events, now, search, activity])

  const filtering = Boolean(search.trim() || activity)

  return (
    <section className="board">
      <h1 className="visually-hidden">Event map</h1>
      <EventMap events={mappedEvents} highlightId={hoveredId} padding={MAP_PADDING} />

      <div className="board-toolbar">
        <label className="board-search">
          <img src={searchIcon} alt="" width="18" height="18" />
          <span className="visually-hidden">Search events</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
          />
        </label>
        <div className="board-chips" role="group" aria-label="Filter by activity">
          {ACTIVITY_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              className={`board-chip activity--${t.value}`}
              aria-pressed={activity === t.value}
              onClick={() => setActivity((current) => (current === t.value ? null : t.value))}
            >
              <Icon name={t.value} size={16} />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <aside className="board-results" aria-labelledby="board-results-title">
        <h2 id="board-results-title">Results</h2>
        {error ? (
          <p role="status" className="error">Couldn't load events. Refresh to try again.</p>
        ) : events === null ? (
          <p role="status" className="muted">Loading events…</p>
        ) : results.length === 0 ? (
          <p className="muted">{filtering ? 'No events match your search.' : 'No upcoming events yet.'}</p>
        ) : (
          <ul className="board-results__list">
            {results.map((event) => (
              // Hovering or focusing a row enlarges its pin on the map.
              <li
                key={event.id}
                onMouseEnter={() => setHoveredId(event.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(event.id)}
                onBlur={() => setHoveredId(null)}
              >
                <Link to={`/events/${encodeURIComponent(event.id)}`} className="event-board-row">
                  <Card className="board-card">
                    <span className={`board-card__type activity--${event.activityType || 'none'}`}>
                      <Icon name={event.activityType} size={22} />
                    </span>
                    <div className="board-card__text">
                      <p className="board-card__title">{event.title}</p>
                      <p>{formatWhen(event.startsAt, event.endsAt)}</p>
                      <p className="board-card__rsvps">
                        <Icon name="person" size={16} />
                        {rsvpSummary(event, interestedCounts ? interestedCounts[event.id] || 0 : null)}
                      </p>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </section>
  )
}
