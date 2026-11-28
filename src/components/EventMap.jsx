import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DEFAULT_CENTER, hasMapsKey, importMapsLibrary } from '../lib/maps'
import { Body, Button, MediaFrame } from './ui'

const VIEW_KEY = 'linkup-board-view'

// Last map position, so coming back to the board keeps your neighborhood.
function savedView() {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY))
    if (Number.isFinite(v?.lat) && Number.isFinite(v?.lng) && Number.isFinite(v?.zoom)) return v
  } catch { /* storage unavailable or bad JSON */ }
  return null
}

// Board map: one pin per event. Reports the visible area through
// onBoundsChange({ north, south, east, west }) whenever the user stops moving
// the map, so the list beside it can show only what's in view.
// Calls onBoundsChange(null) when there's no map (no key, or it failed), which
// means "don't filter by area".
export default function EventMap({ events, onBoundsChange }) {
  const canvasRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef(new Map())
  const MarkerRef = useRef(null)
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)
  const onBoundsRef = useRef(onBoundsChange)
  const [status, setStatus] = useState(hasMapsKey() ? 'loading' : 'no-key') // loading | ready | error | no-key
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    navigateRef.current = navigate
    onBoundsRef.current = onBoundsChange
  })

  // Create the map once (or again after "Try again").
  useEffect(() => {
    if (!hasMapsKey()) {
      onBoundsRef.current(null)
      return
    }
    let cancelled = false
    Promise.all([importMapsLibrary('maps'), importMapsLibrary('marker')])
      .then(([{ Map }, { Marker }]) => {
        if (cancelled) return
        const view = savedView()
        const map = new Map(canvasRef.current, {
          center: view ? { lat: view.lat, lng: view.lng } : DEFAULT_CENTER,
          zoom: view?.zoom ?? 13,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
        })
        mapRef.current = map
        MarkerRef.current = Marker
        // "idle" fires once the user stops panning/zooming, not on every pixel.
        map.addListener('idle', () => {
          const b = map.getBounds()
          if (!b) return
          const ne = b.getNorthEast()
          const sw = b.getSouthWest()
          onBoundsRef.current({ north: ne.lat(), east: ne.lng(), south: sw.lat(), west: sw.lng() })
          const c = map.getCenter()
          try {
            sessionStorage.setItem(VIEW_KEY, JSON.stringify({ lat: c.lat(), lng: c.lng(), zoom: map.getZoom() }))
          } catch { /* ignore */ }
        })
        setStatus('ready')
      })
      .catch((err) => {
        if (cancelled) return
        console.error(err)
        onBoundsRef.current(null)
        setStatus('error')
      })
    const markers = markersRef.current
    return () => {
      cancelled = true
      markers.forEach((m) => m.setMap(null))
      markers.clear()
      mapRef.current = null
    }
  }, [attempt])

  // Keep one pin per event, adding and removing as the list changes.
  useEffect(() => {
    const map = mapRef.current
    const Marker = MarkerRef.current
    if (status !== 'ready' || !map || !Marker) return
    const markers = markersRef.current
    const wanted = new Set()
    for (const e of events) {
      if (e.lat == null) continue
      wanted.add(e.id)
      let m = markers.get(e.id)
      if (!m) {
        m = new Marker({ map })
        m.addListener('click', () => navigateRef.current(`/events/${e.id}`))
        markers.set(e.id, m)
      }
      m.setPosition({ lat: e.lat, lng: e.lng })
      m.setTitle(e.title)
    }
    for (const [id, m] of markers) {
      if (!wanted.has(id)) {
        m.setMap(null)
        markers.delete(id)
      }
    }
  }, [events, status])

  return (
    <MediaFrame className="board-map">
      {status === 'no-key' && (
        <div className="board-map__message">
          <Body>Map unavailable.</Body>
          <Body className="muted">Set VITE_GOOGLE_MAPS_API_KEY in .env to see events on a map.</Body>
        </div>
      )}
      {status === 'error' && (
        <div className="board-map__message">
          <Body>The map couldn't load.</Body>
          <Button onClick={() => { setStatus('loading'); setAttempt((n) => n + 1) }}>Try again</Button>
        </div>
      )}
      <div
        ref={canvasRef}
        className="board-map__canvas"
        hidden={status === 'no-key' || status === 'error'}
        aria-label="Map of events"
      />
    </MediaFrame>
  )
}
