import { Link } from 'react-router-dom'
import Icon from './ActivityIcon'
import { Card } from './ui'
import personIcon from '../assets/board/person.svg'

// "3-5PM on Sat, Dec 5", "11AM-1PM on Sun, Dec 6", "6:30PM on Fri, Dec 4".
// An event ending on a later day (e.g. past midnight) shows both dates:
// "10PM Sat, Dec 5-1AM Sun, Dec 6".
export function formatWhen(start, end) {
  if (!start) return 'Time TBD'
  const part = (d) => {
    const h = d.getHours() % 12 || 12
    const m = d.getMinutes()
    return m ? `${h}:${String(m).padStart(2, '0')}` : `${h}`
  }
  const meridiem = (d) => (d.getHours() < 12 ? 'AM' : 'PM')
  const dayOf = (d) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const day = dayOf(start)
  if (end && end.toDateString() !== start.toDateString()) {
    return `${part(start)}${meridiem(start)} ${day}-${part(end)}${meridiem(end)} ${dayOf(end)}`
  }
  const time = !end
    ? `${part(start)}${meridiem(start)}`
    : meridiem(start) === meridiem(end)
      ? `${part(start)}-${part(end)}${meridiem(end)}`
      : `${part(start)}${meridiem(start)}-${part(end)}${meridiem(end)}`
  return `${time} on ${day}`
}

// Pass as `interested` to rsvpSummary when the count couldn't be loaded.
export const UNAVAILABLE = 'unavailable'

// "2/5 going, 10 interested", or just "2/5 going" when `interested` is null
// (not loaded, or not shown), or "2/5 going, interested count unavailable".
export function rsvpSummary(event, interested) {
  const going = event.goingCount ?? 0
  const goingText = event.capacity != null ? `${going}/${event.capacity} going` : `${going} going`
  if (interested == null) return goingText
  if (interested === UNAVAILABLE) return `${goingText}, interested count unavailable`
  return `${goingText}, ${interested} interested`
}

// The Figma "event preview card", linking to the event page: activity icon on
// a soft tile, then title, time and a `detail` line (with a person icon when
// `person` is set). Used on the event board and My events, and unlinked
// (`linked={false}`) for the landing page's example events.
export default function EventCard({ event, detail, person = false, linked = true }) {
  const card = (
    <Card className="board-card">
      <span className={`board-card__type activity--${event.activityType || 'none'}`}>
        <Icon name={event.activityType} size={28} />
      </span>
      <div className="board-card__text">
        <p className="board-card__title">{event.title}</p>
        <p>{formatWhen(event.startsAt, event.endsAt)}</p>
        <p className="board-card__rsvps">
          {person && <img src={personIcon} alt="" width="14" height="15" />}
          {detail}
        </p>
      </div>
    </Card>
  )
  if (!linked) return card
  return (
    <Link to={`/events/${encodeURIComponent(event.id)}`} className="event-board-row">
      {card}
    </Link>
  )
}
