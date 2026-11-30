import { useState } from 'react'
import { useAuth } from '../context/authContext'
import { Body, Button, ButtonGroup, Card, Label } from '../components/ui'
import EventCard from '../components/EventCard'
import { activityPin, ICONS } from '../components/ActivityIcon'

// The three "How it works" cards, in order, each in an activity's color.
const STEPS = [
  {
    title: 'Post it',
    type: 'sports',
    body: 'Drop a pin, pick a time and say how many people you need. Posts expire when the event ends, so the board stays about right now.',
  },
  {
    title: 'RSVP',
    type: 'experiences',
    body: 'Tap Going or Interested. Counts update live for everyone, and a full event stops taking new spots on its own.',
  },
  {
    title: 'Show up',
    type: 'nature',
    body: 'Your profile counts the events you’ve been to, with no record of the ones you skipped.',
  },
]

// The "Built for casual plans" feature columns.
const FEATURES = [
  { title: 'Map first', type: 'sports', body: 'See what’s happening near you, then tap a pin for the details.' },
  { title: 'Live counts', type: 'experiences', body: 'Who’s going and who’s interested, updated as people RSVP.' },
  { title: 'Nothing stale', type: 'nature', body: 'Events disappear from the board once they’re over.' },
  { title: 'Shame-free badges', type: 'arts', body: 'New, Regular, Local Fixture: earned by showing up, never lost.' },
]

// Example events in the hero picture: an illustration, not real posts.
// `pin` places each one on the drawn map (percent of its width and height).
const EXAMPLES = [
  { title: 'Pickup basketball', type: 'sports', start: [15, 0], end: [17, 0], going: '6/10 going', offsetDays: 0, pin: [24, 30] },
  { title: 'Pottery night', type: 'arts', start: [19, 0], end: [21, 0], going: '4/8 going', offsetDays: 1, pin: [56, 14] },
  { title: 'Sunset hike', type: 'nature', start: [17, 30], end: [19, 0], going: '9 going', offsetDays: 2, pin: [76, 50] },
]

// The hero illustration: a drawn map (plain SVG, not Google Maps, so the
// landing page loads instantly) with the board's pins, and the example events
// as the board's result cards.
function HeroPicture() {
  // Example dates follow today, so the picture never looks out of date.
  const [today] = useState(() => new Date())
  const at = (days, [h, m]) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, h, m)

  return (
    <div className="landing-picture" aria-label="Example of the Link Up board: a map with pins and three upcoming events">
      <div className="landing-map" aria-hidden="true">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
          <rect width="400" height="220" fill="#ecebe7" />
          <path d="M0 150 C 90 130, 160 175, 250 140 S 360 110, 400 125" stroke="#d9d9d9" strokeWidth="18" fill="none" />
          <path d="M60 0 L 95 220 M210 0 L 185 220 M320 0 L 345 220 M0 60 L 400 78" stroke="#ffffff" strokeWidth="7" fill="none" />
          <rect x="235" y="22" width="70" height="44" rx="6" fill="#dfe6da" />
          <rect x="18" y="168" width="58" height="36" rx="6" fill="#dfe6da" />
        </svg>
        {EXAMPLES.map((e, i) => (
          <span
            key={e.title}
            className="map-marker landing-pin"
            style={{ left: `${e.pin[0]}%`, top: `${e.pin[1]}%`, animationDelay: `${i * 120}ms` }}
          >
            <img className="map-marker__pin" src={activityPin(e.type)} alt="" />
            <img className="map-marker__icon" src={ICONS[e.type]} alt="" />
          </span>
        ))}
      </div>
      <ul className="landing-examples">
        {EXAMPLES.map((e, i) => (
          <li key={e.title} style={{ animationDelay: `${150 + i * 120}ms` }}>
            <EventCard
              linked={false}
              person
              detail={e.going}
              event={{
                id: e.title,
                title: e.title,
                activityType: e.type,
                startsAt: at(e.offsetDays, e.start),
                endsAt: at(e.offsetDays, e.end),
              }}
            />
          </li>
        ))}
      </ul>
      <p className="landing-caption">Example events</p>
    </div>
  )
}

// What Link Up is: the first page everyone sees, at "/".
export default function Landing() {
  const { user } = useAuth()

  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="landing-hero__text">
          <p className="landing-eyebrow">Casual plans, happening nearby</p>
          <h1 className="landing-title">Find something to do today, and people to do it with.</h1>
          <Body className="landing-lead">
            Link Up is a community event board for informal get-togethers: a pickup game, a pottery
            night, a group hike. Post what you’re doing, see who’s in, and just show up.
          </Body>
          <ButtonGroup>
            <Button to="/board" variant="primary">Browse events</Button>
            {user ? (
              <Button to="/events/new">Post an event</Button>
            ) : (
              <Button to="/login">Sign in to post</Button>
            )}
          </ButtonGroup>
        </div>
        <HeroPicture />
      </section>

      <section className="landing-section" aria-labelledby="how-it-works">
        <Label id="how-it-works" className="landing-section__title">How it works</Label>
        <ol className="landing-steps">
          {STEPS.map((s, i) => (
            <Card as="li" key={s.title} className={`landing-step activity--${s.type}`}>
              <span className="landing-step__num" aria-hidden="true">{i + 1}</span>
              <h3>{s.title}</h3>
              <Body>{s.body}</Body>
            </Card>
          ))}
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="why">
        <Label id="why" className="landing-section__title">Built for casual plans</Label>
        <div className="landing-features">
          {FEATURES.map((f) => (
            <div key={f.title} className={`landing-feature activity--${f.type}`}>
              <h3>{f.title}</h3>
              <Body className="muted">{f.body}</Body>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-cta">
        <h2>Something’s probably happening near you right now.</h2>
        <Button to="/board" variant="primary">Open the board</Button>
      </section>

      <footer className="landing-footer">
        Link Up is a frontend class project by Zhen Lin, Kamilah Idris, Ajia Grant and Philmon Abraha.
        Built with React, Firebase and Google Maps.
      </footer>
    </div>
  )
}
