import { useState } from 'react'
import { useAuth } from '../context/authContext'
import { ACTIVITY_TYPES } from '../lib/events'
import { useUpcomingEvents } from '../lib/useUpcomingEvents'
import EventCard from '../components/EventCard'
import EventMap from '../components/EventMap'
import { Body, Button, ChoiceChips, Title } from '../components/ui'

const FILTERS = [{ value: 'all', label: 'All' }, ...ACTIVITY_TYPES]

const inBounds = (e, b) =>
  e.lat != null && e.lat <= b.north && e.lat >= b.south &&
  (b.west <= b.east ? e.lng >= b.west && e.lng <= b.east : e.lng >= b.west || e.lng <= b.east) // across the date line

// The home page: map of what's happening on the left, list on the right.
// Both show the same events. Moving the map narrows the list to the visible
// area; the activity chips filter both.
export default function Board() {
  const { user } = useAuth()
  const { status, events, now } = useUpcomingEvents()
  const [type, setType] = useState('all')
  const [bounds, setBounds] = useState(null) // null = no map, so don't filter by area
  const [useArea, setUseArea] = useState(true)

  const ofType = type === 'all' ? events : events.filter((e) => e.activityType === type)
  const areaOn = useArea && bounds != null
  const shown = areaOn ? ofType.filter((e) => inBounds(e, bounds)) : ofType
  const hiddenByArea = ofType.length - shown.length

  return (
    <div className="ui-page-wide board">
      <div className="ui-split board__split">
        <aside className="board__map-col">
          <EventMap events={ofType} onBoundsChange={setBounds} />
        </aside>

        <section className="board__list-col">
          <div className="board__header">
            <Title>Happening near you</Title>
            {user && <Button to="/events/new" variant="primary">Post an event</Button>}
          </div>

          <ChoiceChips label="Activity" options={FILTERS} value={type} onChange={setType} />

          {bounds != null && (
            <p className="board__area muted">
              {areaOn ? (
                <>
                  Showing events in the map area
                  {hiddenByArea > 0 && ` (${hiddenByArea} more outside it)`}.{' '}
                  <button type="button" className="board__link" onClick={() => setUseArea(false)}>Show all</button>
                </>
              ) : (
                <>
                  Showing all events.{' '}
                  <button type="button" className="board__link" onClick={() => setUseArea(true)}>Only the map area</button>
                </>
              )}
            </p>
          )}

          {status === 'loading' && <Body className="muted">Loading events…</Body>}
          {status === 'error' && <Body className="error">Couldn't load events. Refresh to try again.</Body>}

          {status === 'ready' && shown.length === 0 && (
            <div className="board__empty">
              <Body>
                {events.length === 0
                  ? 'Nothing posted right now.'
                  : areaOn
                    ? 'No events match. Try another activity or zoom the map out.'
                    : 'No events match. Try another activity.'}
              </Body>
              {events.length === 0 && (
                <Button to={user ? '/events/new' : '/login'}>{user ? 'Post the first one' : 'Sign in to post one'}</Button>
              )}
            </div>
          )}

          {shown.length > 0 && (
            <ul className="board__list">
              {shown.map((e) => (
                <li key={e.id}><EventCard event={e} now={now} /></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
