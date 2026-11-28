import { Link } from 'react-router-dom'
import { ACTIVITY_TYPES } from '../lib/events'
import { formatDay, formatTimeRange } from '../lib/format'
import { Card, DateTile } from './ui'

const typeLabel = (value) => ACTIVITY_TYPES.find((t) => t.value === value)?.label

// One event in the board list. The whole card links to the event page.
export default function EventCard({ event, now }) {
  const { id, title, activityType, startsAt, endsAt, locationName, goingCount, capacity } = event
  const live = startsAt <= now && now < endsAt
  const going = goingCount ?? 0
  const full = capacity != null && going >= capacity
  const spots = capacity == null
    ? `${going} going`
    : full ? `Full (${going}/${capacity})` : `${going}/${capacity} going`

  return (
    <Link to={`/events/${id}`} className="event-card">
      <Card as="article">
        <div className="event-card__row">
          <DateTile date={startsAt} />
          <div className="event-card__text">
            <p className="event-card__title">{title}</p>
            <p>{live ? 'Happening now' : formatDay(startsAt, now)} · {formatTimeRange(startsAt, endsAt)}</p>
            <p className="muted">{locationName}</p>
          </div>
        </div>
        <div className="event-card__meta">
          {typeLabel(activityType) && <span className="event-card__chip">{typeLabel(activityType)}</span>}
          {live && <span className="event-card__chip event-card__chip--live">Live</span>}
          <span className={full ? 'event-card__spots event-card__spots--full' : 'event-card__spots'}>{spots}</span>
        </div>
      </Card>
    </Link>
  )
}
