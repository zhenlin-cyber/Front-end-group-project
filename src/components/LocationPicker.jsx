import { useEffect, useRef, useState } from 'react'
import { DEFAULT_CENTER, hasMapsKey, importMapsLibrary } from '../lib/googleMaps'
import { Button, Field, Input } from './ui'
import LocationCard from './LocationCard'
import locationPin from '../assets/board/location-pin.svg'

const distanceFormat = new Intl.NumberFormat('en-US', {
  style: 'unit',
  unit: 'mile',
  maximumFractionDigits: 1,
})

function distanceInMiles(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180
  const fromLat = radians(from.lat)
  const toLat = radians(to.lat())
  const latDelta = toLat - fromLat
  const lngDelta = radians(to.lng() - from.lng)
  const a = Math.sin(latDelta / 2) ** 2 +
    Math.cos(fromLat) * Math.cos(toLat) * Math.sin(lngDelta / 2) ** 2
  return 2 * 3959 * Math.asin(Math.sqrt(Math.min(1, a)))
}

// Map you can click (or search) to choose where an event happens.
// Calls onChange({ lat, lng, address, placeName }) whenever the pin moves.
// placeName comes from the Places result, or is empty for a dropped pin.
// While `disabled`, the map ignores clicks and the pin can't be dragged.
// `children` (e.g. a place-name field) render between the place info and the search.
export default function LocationPicker({ value, onChange, error, disabled = false, className = '', children }) {
  const canvasRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const geocoderRef = useRef(null)
  const onChangeRef = useRef(onChange)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [attempt, setAttempt] = useState(0) // bumped by "Try again" to reload the map
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [matches, setMatches] = useState([])
  const [searchError, setSearchError] = useState('')

  // The pin the map starts with (an existing event's, when editing).
  const valueRef = useRef(value)
  useEffect(() => {
    onChangeRef.current = onChange
    valueRef.current = value
  })

  // Every click, drag or search is a new selection. Geocoding is async, so a
  // slow lookup for an older selection can finish after a newer one; results
  // are only applied if their selection is still the latest.
  const selectionRef = useRef(0)
  const startSelection = () => ++selectionRef.current
  const isCurrent = (id) => id === selectionRef.current

  // Move the pin and report the new location.
  const placePin = (latLng, details) => {
    const position = { lat: latLng.lat(), lng: latLng.lng() }
    markerRef.current.setPosition(position)
    markerRef.current.setVisible(true)
    mapRef.current.panTo(position)
    onChangeRef.current({ ...position, ...details })
  }

  // Clicking the map or dragging the pin: move the pin right away, then fill
  // in the address once the lookup returns, unless the host has moved on.
  const selectPoint = (latLng) => {
    if (disabled) {
      // A drag can't be refused, so put the pin back where it was.
      if (value.lat != null) markerRef.current.setPosition({ lat: value.lat, lng: value.lng })
      return
    }
    const id = startSelection()
    setSearchError('')
    setSearching(false) // any search still running is now out of date
    setMatches([])
    // A dropped pin has no place name, so any name from an earlier search no
    // longer applies.
    placePin(latLng, { address: '', placeName: '' })
    geocoderRef.current
      .geocode({ location: latLng })
      .then(({ results }) => results[0]?.formatted_address || '')
      .catch(() => '')
      .then((address) => {
        if (isCurrent(id) && address) placePin(latLng, { address, placeName: '' })
      })
  }
  // The map listeners are attached once, so they call through a ref to get
  // the latest selectPoint.
  const selectPointRef = useRef(selectPoint)
  useEffect(() => {
    selectPointRef.current = selectPoint
  })

  useEffect(() => {
    let cancelled = false
    let clickListener
    let dragListener
    Promise.all([importMapsLibrary('maps'), importMapsLibrary('marker'), importMapsLibrary('geocoding')])
      .then(([{ Map }, { Marker }, { Geocoder }]) => {
        if (cancelled) return
        const map = new Map(canvasRef.current, {
          center: DEFAULT_CENTER,
          zoom: 14,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
        })
        const marker = new Marker({ map, visible: false, draggable: true })
        const start = valueRef.current
        if (start.lat != null && start.lng != null) {
          const position = { lat: start.lat, lng: start.lng }
          marker.setPosition(position)
          marker.setVisible(true)
          map.setCenter(position)
          map.setZoom(16)
        }
        mapRef.current = map
        markerRef.current = marker
        geocoderRef.current = new Geocoder()

        clickListener = map.addListener('click', (e) => selectPointRef.current(e.latLng))
        dragListener = marker.addListener('dragend', (e) => selectPointRef.current(e.latLng))
        setStatus('ready')
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
      selectionRef.current += 1
      clickListener?.remove()
      dragListener?.remove()
      markerRef.current?.setMap(null)
    }
  }, [attempt])

  const retry = () => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }

  useEffect(() => {
    markerRef.current?.setDraggable(!disabled)
  }, [disabled, status])

  const search = async () => {
    const textQuery = query.trim()
    if (disabled || searching || !textQuery || status !== 'ready') return
    const id = startSelection()
    setSearching(true)
    setSearchError('')
    setMatches([])
    const map = mapRef.current
    const center = map.getCenter()?.toJSON() || DEFAULT_CENTER
    const locationBias = map.getBounds() || center
    try {
      const { Place } = await importMapsLibrary('places')
      if (!isCurrent(id)) return
      const { places } = await Place.searchByText({
        textQuery,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias,
        maxResultCount: 5,
      })
      if (!isCurrent(id)) return // the host may have clicked, dragged or searched again
      const ranked = places
        .filter((place) => place.location)
        .map((place) => ({
          id: place.id,
          location: place.location,
          name: place.displayName || place.formattedAddress || textQuery,
          address: place.formattedAddress || '',
          distance: distanceInMiles(center, place.location),
        }))
        .sort((a, b) => a.distance - b.distance)

      if (!ranked.length) throw new Error('ZERO_RESULTS')
      setMatches(ranked)
    } catch (err) {
      if (!isCurrent(id)) return
      const status = [err?.code, err?.message, String(err)].join(' ')
      if (status.includes('ZERO_RESULTS')) {
        setSearchError("No location matched. Try adding the city or entering a full street address.")
      } else if (/REQUEST_DENIED|PERMISSION_DENIED|API_KEY_SERVICE_BLOCKED/i.test(status)) {
        setSearchError("Google denied location search. Check the Maps key's Places API (New) access, or click the map to drop a pin.")
      } else if (/OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED/i.test(status)) {
        setSearchError("Google's location search limit was reached. Try again later, or click the map to drop a pin.")
      } else {
        console.error('Location search failed:', err)
        setSearchError("Location search is unavailable. Try again, or click the map to drop a pin.")
      }
    } finally {
      if (isCurrent(id)) setSearching(false)
    }
  }

  const chooseMatch = (match) => {
    if (disabled) return
    startSelection()
    setMatches([])
    mapRef.current.setZoom(16)
    placePin(match.location, { address: match.address, placeName: match.name })
  }

  const map =
    status === 'error' && !hasMapsKey() ? (
      <span className="muted">Map unavailable. Set VITE_GOOGLE_MAPS_API_KEY in .env to choose a location.</span>
    ) : status === 'error' ? (
      <div className="location-card__error">
        <span className="muted">The map couldn't load. Check your connection.</span>
        <Button onClick={retry}>Try again</Button>
      </div>
    ) : (
      <div ref={canvasRef} className="location-card__canvas" />
    )

  return (
    <LocationCard
      className={className}
      map={map}
      leading={<img src={locationPin} alt="" width="32" height="42" className="location-card__pin" />}
      title={value.locationName || (value.lat != null ? 'Pinned location' : 'No location yet')}
      subtitle={value.address || 'Search below or click the map to drop a pin.'}
    >
      {children}
      <Field label="Find a place" htmlFor="location-search" error={searchError || error}>
        <div className="location-search">
          <Input
            id="location-search"
            type="search"
            placeholder="Search for a place or address"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setMatches([])
              setSearchError('')
              if (searching) {
                startSelection()
                setSearching(false)
              }
            }}
            onKeyDown={(e) => {
              // Lives inside the page's form, so Enter searches instead of submitting it.
              if (e.key === 'Enter') {
                e.preventDefault()
                search()
              }
            }}
            invalid={Boolean(searchError || error)}
            aria-describedby={searchError || error ? 'location-search-message' : undefined}
            disabled={disabled || status !== 'ready'}
          />
          <Button onClick={search} disabled={disabled || searching || !query.trim() || status !== 'ready'}>
            {searching ? 'Searching…' : 'Search'}
          </Button>
        </div>
        <div role="status" className="location-search-status">
          {matches.length > 0 && `${matches.length} ${matches.length === 1 ? 'match' : 'matches'} · Closest to map center first`}
        </div>
        {matches.length > 0 && (
          <ul className="location-search-results" aria-label="Matching locations">
            {matches.map((match) => (
              <li key={match.id}>
                <button type="button" onClick={() => chooseMatch(match)} disabled={disabled}>
                  <span>
                    <strong>{match.name}</strong>
                    {match.address && match.address !== match.name && <span className="muted">{match.address}</span>}
                  </span>
                  <span className="muted">{distanceFormat.format(match.distance)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Field>
    </LocationCard>
  )
}
