import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import EventMap from '../components/EventMap'
import ErrorBoundary from '../components/ErrorBoundary'
import Icon from '../components/ActivityIcon'
import EventCard, { rsvpSummary, UNAVAILABLE } from '../components/EventCard'
import { useAuth } from '../context/authContext'
import { db } from '../firebase'
import { ACTIVITY_TYPES, readEvent } from '../lib/events'
import { INTERESTED, rsvpStatus } from '../lib/rsvps'
import searchIcon from '../assets/board/search.svg'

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
// Followed live, so crossing the breakpoint (resizing, rotating a tablet)
// refits the map for the new layout.
const WIDE_LAYOUT = window.matchMedia('(min-width: 900px)')
const WIDE_PADDING = { top: 72, right: 64, bottom: 64, left: 420 }
const NARROW_PADDING = 48
const watchLayout = (onChange) => {
  WIDE_LAYOUT.addEventListener('change', onChange)
  return () => WIDE_LAYOUT.removeEventListener('change', onChange)
}
const isWideLayout = () => WIDE_LAYOUT.matches

// The event board (/board): a full-screen map of upcoming events, with search
// and activity filters on top (Create event and My events are in the navbar) and the matching events listed on the left.
// Events update live, and each one drops off the board when it ends.
export default function EventBoard() {
  const { user } = useAuth()
  const mapPadding = useSyncExternalStore(watchLayout, isWideLayout) ? WIDE_PADDING : NARROW_PADDING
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
  // Only RSVPs for events still on the board are read, so the cost follows
  // what's on the map rather than every RSVP ever made. The listeners restart
  // only when that set of events changes (an event is posted, deleted or
  // ends), not on searches or other edits. Doc IDs can't contain '/', so it
  // joins the IDs safely.
  const uid = user?.uid
  const liveIds = useMemo(
    () => (events || [])
      .filter((event) => (event.expiresAt?.toMillis?.() ?? Infinity) > now)
      .map((event) => event.id)
      .sort()
      .join('/'),
    [events, now],
  )
  useEffect(() => {
    if (!uid || !liveIds) return
    const ids = liveIds.split('/')
    // Firestore allows 30 values in an `in` filter. The query filters on
    // eventId alone (no composite index needed) and the status is checked here.
    const chunks = []
    for (let i = 0; i < ids.length; i += 30) chunks.push(ids.slice(i, i + 30))
    // Each chunk's events map to a count once it loads, or to UNAVAILABLE if
    // its listener fails (Firestore doesn't retry a failed listener, so the
    // last counts would go stale). Events in a chunk still loading are left
    // out, so their cards skip the count rather than show a wrong 0.
    const perChunk = chunks.map(() => ({}))
    const publish = () => setInterested({ uid, counts: Object.assign({}, ...perChunk) })
    const stops = chunks.map((chunk, i) => onSnapshot(
      query(collection(db, 'rsvps'), where('eventId', 'in', chunk)),
      (snap) => {
        const counts = Object.fromEntries(chunk.map((id) => [id, 0]))
        snap.docs.forEach((d) => {
          const data = d.data()
          if (rsvpStatus(data) === INTERESTED && data.eventId in counts) counts[data.eventId] += 1
        })
        perChunk[i] = counts
        publish()
      },
      (err) => {
        console.error('Interested counts failed:', err)
        perChunk[i] = Object.fromEntries(chunk.map((id) => [id, UNAVAILABLE]))
        publish()
      },
    ))
    return () => stops.forEach((stop) => stop())
  }, [uid, liveIds])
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
      {/* If Google Maps fails, only the map is replaced; search and results keep working. */}
      <ErrorBoundary
        fallback={
          <div className="event-board-map" role="region" aria-label="Event locations">
            <p role="status" className="event-board-map-status muted">
              The event map is unavailable. You can still browse the results.
            </p>
          </div>
        }
      >
        <EventMap events={mappedEvents} highlightId={hoveredId} padding={mapPadding} />
      </ErrorBoundary>

      <div className="board-toolbar">
        <label className="board-search">
          <img src={searchIcon} alt="" width="16" height="16" />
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
              <Icon name={t.value} size={20} />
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
                <EventCard
                  event={event}
                  person
                  detail={rsvpSummary(event, interestedCounts?.[event.id] ?? null)}
                />
              </li>
            ))}
          </ul>
        )}
      </aside>
    </section>
  )
}
