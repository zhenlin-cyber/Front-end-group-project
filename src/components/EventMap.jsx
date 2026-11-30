import { useEffect, useRef, useState } from 'react'
import { ACTIVITY_TYPES } from '../lib/events'
import { googleMapsKey, importMapsLibrary, mapId } from '../lib/googleMaps'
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

// The pin itself: a plain element, so it can react to hover.
function makePin() {
  const pin = document.createElement('div')
  pin.className = 'map-pin'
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
    pin.classList.toggle('map-pin--selected', id === selectedId)
    pin.classList.toggle('map-pin--highlight', id === highlightId && id !== selectedId)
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

// Board map (Philmon's). One pin per event:
//   hover a pin  → a label with the title and time
//   click a pin  → a detail card with place, spots and a link (Enter works too)
// `highlightId` (the list row under the mouse) enlarges that pin.
export default function EventMap({ events, highlightId }) {
  const canvasRef = useRef(null)
  const markersRef = useRef(new Map()) // id → { marker, pin }
  const [status, setStatus] = useState('loading')
  const [selectedId, setSelectedId] = useState(null)

  useEffect(() => {
    let cancelled = false
    const markers = markersRef.current
    const cleanups = []

    async function showMap() {
      const [{ Map, InfoWindow }, { LatLngBounds }, { AdvancedMarkerElement }] = await Promise.all([
        importMapsLibrary('maps'),
        importMapsLibrary('core'),
        importMapsLibrary('marker'),
      ])
      if (cancelled) return

      const center = { lat: events[0].lat, lng: events[0].lng }
      const map = new Map(canvasRef.current, {
        center, zoom: 15, mapId, clickableIcons: false, streetViewControl: false, mapTypeControl: false,
      })
      const tooltip = new InfoWindow({ headerDisabled: true, disableAutoPan: true })
      const bounds = new LatLngBounds()
      const locations = new Set()

      for (const event of events) {
        const position = { lat: event.lat, lng: event.lng }
        bounds.extend(position)
        locations.add(`${event.lat},${event.lng}`)

        const pin = makePin()
        const marker = new AdvancedMarkerElement({
          map,
          position,
          content: pin,
          title: event.title,
          gmpClickable: true,
        })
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

      // Clicking empty map closes the detail card.
      const clickAway = map.addListener('click', () => setSelectedId(null))
      cleanups.push(() => clickAway.remove(), () => tooltip.close())

      if (locations.size > 1) map.fitBounds(bounds, 64)
      setStatus('ready')
    }

    showMap().catch((error) => {
      if (cancelled) return
      console.error(error)
      setStatus('error')
    })

    return () => {
      cancelled = true
      cleanups.forEach((fn) => fn())
      markers.clear()
    }
  }, [events])

  // Selected and highlighted pins grow; done on the existing pins, so the map isn't rebuilt.
  useEffect(() => styleMarkers(markersRef.current, selectedId, highlightId), [selectedId, highlightId, status])

  // Escape closes the detail card.
  useEffect(() => {
    if (!selectedId) return
    const onKey = (e) => e.key === 'Escape' && setSelectedId(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])

  // An event that disappears (expired, deleted) takes its card with it.
  const selected = events.find((e) => e.id === selectedId)

  return (
    <>
      {status === 'loading' && <p role="status" className="muted">Loading map…</p>}
      {status === 'error' && <p role="status" className="muted">Google Maps is unavailable. You can still browse events below.</p>}
      <div className="event-board-map" aria-label="Event locations" role="region" hidden={status === 'error'}>
        <div ref={canvasRef} className="event-board-map-canvas" />
        {selected && <EventDetailCard key={selected.id} event={selected} onClose={() => setSelectedId(null)} />}
        {status === 'ready' && !selected && (
          <p className="map-hint" aria-hidden="true">Hover a pin for a preview · click for details</p>
        )}
      </div>
    </>
  )
}

export function EventLocations({ events, highlightId }) {
  if (events.length === 0) return <p className="muted">No events with mapped locations yet.</p>
  if (!googleMapsKey) return <p className="muted">The event map is unavailable. Browse events below.</p>
  return <EventMap events={events} highlightId={highlightId} />
}
