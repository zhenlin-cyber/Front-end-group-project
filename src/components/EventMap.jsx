import { useEffect, useRef, useState } from 'react'
import { ACTIVITY_TYPES } from '../lib/events'
import { DEFAULT_CENTER, googleMapsKey, importMapsLibrary, mapId } from '../lib/googleMaps'
import pinCircle from '../assets/board/pin-icon-circle.svg'
import { activityPin, ICONS } from './ActivityIcon'
import { Button, DateTile } from './ui'

const typeLabel = (value) => ACTIVITY_TYPES.find((t) => t.value === value)?.label

// "Sat, Nov 28 · 3:00 – 5:00 PM"
function formatWhen(start, end) {
  if (!start) return 'Time TBD'
  const day = start.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const time = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return end ? `${day} · ${time(start)} – ${time(end)}` : `${day} · ${time(start)}`
}

function spotsText({ goingCount, capacity }) {
  const going = goingCount ?? 0
  if (capacity == null) return `${going} going`
  return going >= capacity ? `Full (${going}/${capacity})` : `${going}/${capacity} going`
}

// The pin itself: the Figma event marker for the event's activity type, with
// that type's icon in the top of the pin. Plain DOM (Maps draws it), so it can react
// to hover.
function makePin(event) {
  const pin = document.createElement('div')
  pin.className = `map-marker activity--${event.activityType || 'none'}`
  const shape = document.createElement('img')
  shape.className = 'map-marker__pin'
  shape.src = activityPin(event.activityType)
  shape.alt = ''
  pin.append(shape)
  const icon = ICONS[event.activityType]
  if (icon) {
    const glyph = document.createElement('img')
    glyph.className = 'map-marker__icon'
    glyph.src = icon
    glyph.alt = ''
    pin.append(glyph)
  } else {
    // No type: the design's empty circle.
    const circle = document.createElement('img')
    circle.className = 'map-marker__circle'
    circle.src = pinCircle
    circle.alt = ''
    pin.append(circle)
  }
  return pin
}

// The small label shown while hovering a pin. Built with textContent only:
// event text comes from other people.
function makeTooltip(event) {
  const box = document.createElement('div')
  box.className = 'map-tooltip'
  const title = document.createElement('strong')
  title.textContent = event.title
  const when = document.createElement('span')
  when.textContent = formatWhen(event.startsAt, event.endsAt)
  box.append(title, when)
  return box
}

// Marks the picked and highlighted pins (they grow and come to the front).
function styleMarkers(markers, selectedId, highlightId) {
  for (const [id, { pin, marker }] of markers) {
    pin.classList.toggle('map-marker--selected', id === selectedId)
    pin.classList.toggle('map-marker--highlight', id === highlightId && id !== selectedId)
    marker.zIndex = id === selectedId || id === highlightId ? 10 : null
  }
}

// Details for the pin you clicked, shown over the bottom of the map.
function EventDetailCard({ event, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), [])
  const type = typeLabel(event.activityType)
  const full = event.capacity != null && (event.goingCount ?? 0) >= event.capacity

  return (
    <div className="map-detail" role="dialog" aria-label={`${event.title} details`}>
      <button ref={closeRef} type="button" className="map-detail__close" onClick={onClose} aria-label="Close details">
        ×
      </button>
      <div className="map-detail__head">
        {event.startsAt && <DateTile date={event.startsAt} />}
        <div className="map-detail__text">
          <p className="map-detail__title">{event.title}</p>
          <p>{formatWhen(event.startsAt, event.endsAt)}</p>
          {event.locationName && <p className="muted">{event.locationName}</p>}
        </div>
      </div>
      <div className="map-detail__meta">
        {type && <span className="map-chip">{type}</span>}
        <span className={full ? 'map-chip map-chip--full' : 'map-chip map-chip--dark'}>{spotsText(event)}</span>
      </div>
      <Button to={`/events/${encodeURIComponent(event.id)}`} variant="primary">View event</Button>
    </div>
  )
}

// Frames `events` on the map, leaving `padding` clear around the edges. A
// single location (or several pins on one spot) is centred instead, since
// fitting a zero-size area would zoom all the way in.
function fitTo(map, LatLngBounds, events, padding) {
  const bounds = new LatLngBounds()
  const locations = new Set()
  for (const e of events) {
    bounds.extend({ lat: e.lat, lng: e.lng })
    locations.add(`${e.lat},${e.lng}`)
  }
  if (locations.size > 1) map.fitBounds(bounds, padding)
  else map.setCenter({ lat: events[0].lat, lng: events[0].lng })
}

// Board map (Philmon's). Fills its parent; the board floats its search bar
// and results panel on top. One pin per event:
//   hover a pin  → a label with the title and time
//   click a pin  → a detail card with place, spots and a link (Enter works too)
// `highlightId` (the list row under the mouse) enlarges that pin.
// `padding` keeps pins clear of whatever is floating over the map when it
// first zooms to fit them.
export default function EventMap({ events, highlightId, padding = 64 }) {
  const canvasRef = useRef(null)
  const mapRef = useRef(null) // { map, tooltip, AdvancedMarkerElement, LatLngBounds }
  const fittedRef = useRef(false)
  // Read by the fit below without rebuilding the pins when it changes.
  const paddingRef = useRef(padding)
  paddingRef.current = padding
  const markersRef = useRef(new Map()) // id → { marker, pin }
  const [status, setStatus] = useState(googleMapsKey ? 'loading' : 'no-key')
  const [selectedId, setSelectedId] = useState(null)

  // Google calls window.gm_authFailure when it refuses the key (wrong site,
  // or a demo key's daily quota is used up). Show the "unavailable" message
  // instead of a broken map.
  useEffect(() => {
    const previous = window.gm_authFailure
    window.gm_authFailure = () => {
      previous?.()
      setStatus('error')
    }
    return () => {
      window.gm_authFailure = previous
    }
  }, [])

  // The map is made once. Filtering or a live update only swaps the pins, so
  // the view doesn't jump while someone types in the search box.
  useEffect(() => {
    if (!googleMapsKey) return
    let cancelled = false
    let clickAway
    Promise.all([importMapsLibrary('maps'), importMapsLibrary('core'), importMapsLibrary('marker')])
      .then(([{ Map, InfoWindow }, { LatLngBounds }, { AdvancedMarkerElement }]) => {
        if (cancelled) return
        const map = new Map(canvasRef.current, {
          center: DEFAULT_CENTER, zoom: 14, mapId, clickableIcons: false,
          streetViewControl: false, mapTypeControl: false, fullscreenControl: false,
        })
        // Clicking empty map closes the detail card.
        clickAway = map.addListener('click', () => setSelectedId(null))
        const tooltip = new InfoWindow({ headerDisabled: true, disableAutoPan: true })
        mapRef.current = { map, tooltip, AdvancedMarkerElement, LatLngBounds }
        setStatus('ready')
      })
      .catch((error) => {
        if (cancelled) return
        console.error(error)
        setStatus('error')
      })
    return () => {
      cancelled = true
      clickAway?.remove()
      mapRef.current?.tooltip.close()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    if (status !== 'ready') return
    const { map, tooltip, AdvancedMarkerElement, LatLngBounds } = mapRef.current
    const markers = markersRef.current
    const cleanups = []

    for (const event of events) {
      const position = { lat: event.lat, lng: event.lng }
      const pin = makePin(event)
      const marker = new AdvancedMarkerElement({ map, position, content: pin, title: event.title, gmpClickable: true })
      const showTip = () => {
        tooltip.setContent(makeTooltip(event))
        tooltip.open({ map, anchor: marker, shouldFocus: false })
      }
      const hideTip = () => tooltip.close()
      const select = () => {
        hideTip()
        setSelectedId(event.id)
        map.panTo(position)
      }
      pin.addEventListener('mouseenter', showTip)
      pin.addEventListener('mouseleave', hideTip)
      marker.addEventListener('gmp-click', select)
      cleanups.push(() => {
        pin.removeEventListener('mouseenter', showTip)
        pin.removeEventListener('mouseleave', hideTip)
        marker.removeEventListener('gmp-click', select)
        marker.map = null
      })
      markers.set(event.id, { marker, pin })
    }

    // Zoom to the events the first time there are some; after that, leave the
    // view where the person put it (unless the layout changes; see below).
    if (!fittedRef.current && events.length > 0) {
      fittedRef.current = true
      fitTo(map, LatLngBounds, events, paddingRef.current)
    }
    styleMarkers(markers, selectedId, highlightId)

    return () => {
      tooltip.close()
      cleanups.forEach((fn) => fn())
      markers.clear()
    }
    // selectedId/highlightId are applied by the effect below; listing them
    // here would rebuild every pin on hover.
  }, [events, status])

  // A new padding means the layout around the map changed (the board's
  // results panel moved between the side and below). The old view was framed
  // for the old layout, so refit the pins shown now.
  const eventsRef = useRef(events)
  eventsRef.current = events
  const lastPaddingRef = useRef(padding)
  useEffect(() => {
    if (lastPaddingRef.current === padding) return
    lastPaddingRef.current = padding
    if (status !== 'ready' || !fittedRef.current || eventsRef.current.length === 0) return
    const { map, LatLngBounds } = mapRef.current
    fitTo(map, LatLngBounds, eventsRef.current, padding)
  }, [padding, status])

  // Selected and highlighted pins grow; done on the existing pins, so nothing is rebuilt.
  useEffect(() => styleMarkers(markersRef.current, selectedId, highlightId), [selectedId, highlightId, status])

  // Escape closes the detail card.
  useEffect(() => {
    if (!selectedId) return
    const onKey = (e) => e.key === 'Escape' && setSelectedId(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])

  // An event that disappears (expired, deleted, filtered out) takes its card
  // with it, and the selection is cleared so the card doesn't come back by
  // itself when the event is shown again. Cleared during render (React's
  // pattern for state that follows props), so there's no stale frame.
  const selected = events.find((e) => e.id === selectedId)
  if (selectedId && !selected) setSelectedId(null)

  return (
    <div className="event-board-map" aria-label="Event locations" role="region">
      <div ref={canvasRef} className="event-board-map-canvas" />
      {status !== 'ready' && (
        <p role="status" className="event-board-map-status muted">
          {status === 'loading' ? 'Loading map…' : 'The event map is unavailable. You can still browse the results.'}
        </p>
      )}
      {selected && <EventDetailCard key={selected.id} event={selected} onClose={() => setSelectedId(null)} />}
    </div>
  )
}
