import { useState } from 'react'
import { useAuth } from '../context/authContext'
import { Body, Button, ButtonGroup, Card, DateTile, InfoRow, Label } from '../components/ui'

// The three "How it works" cards, in order.
const STEPS = [
  {
    title: 'Post it',
    body: 'Drop a pin, pick a time and say how many people you need. Posts expire when the event ends, so the board stays about right now.',
  },
  {
    title: 'RSVP',
    body: 'Tap Going or Interested. Counts update live for everyone, and a full event stops taking new spots on its own.',
  },
  {
    title: 'Show up',
    body: 'Your profile counts the events you’ve been to, with no record of the ones you skipped.',
  },
]

// The "Built for casual plans" feature columns.
const FEATURES = [
  { title: 'Map first', body: 'See what’s happening near you, then tap a pin for the details.' },
  { title: 'Live counts', body: 'Who’s going and who’s interested, updated as people RSVP.' },
  { title: 'Nothing stale', body: 'Events disappear from the board once they’re over.' },
  { title: 'Shame-free badges', body: 'New, Regular, Local Fixture: earned by showing up, never lost.' },
]

// Example events in the hero picture: an illustration, not real posts.
const EXAMPLES = [
  { title: 'Pickup basketball', place: 'Live Oak Park courts', time: '3–5 PM', going: '6/10 going', offsetDays: 0 },
  { title: 'Pottery night', place: 'Berkeley Arts Studio', time: '7–9 PM', going: '4/8 going', offsetDays: 1 },
  { title: 'Sunset hike', place: 'Grizzly Peak trailhead', time: '5:30–7 PM', going: '9 going', offsetDays: 2 },
]

// The hero illustration: a drawn map with pins (plain SVG, not Google Maps,
// so the landing page loads instantly) and three example event cards.
function HeroPicture() {
  // Example dates follow today, so the picture never looks out of date.
  const [today] = useState(() => new Date())
  const dayFrom = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n)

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
        <span className="landing-pin landing-pin--1" />
        <span className="landing-pin landing-pin--2" />
        <span className="landing-pin landing-pin--3" />
      </div>
      <ul className="landing-examples">
        {EXAMPLES.map((e, i) => (
          <Card as="li" key={e.title} className="landing-example" style={{ animationDelay: `${150 + i * 120}ms` }}>
            <InfoRow leading={<DateTile date={dayFrom(e.offsetDays)} />} title={e.title} subtitle={`${e.place} · ${e.time}`} />
            <span className="landing-chip">{e.going}</span>
          </Card>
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
            <Button to="/board" variant="primary" size="lg">Browse events</Button>
            {user ? (
              <Button to="/events/new" size="lg">Post an event</Button>
            ) : (
              <Button to="/login" size="lg">Sign in to post</Button>
            )}
          </ButtonGroup>
        </div>
        <HeroPicture />
      </section>

      <section className="landing-section" aria-labelledby="how-it-works">
        <Label id="how-it-works" className="landing-section__title">How it works</Label>
        <ol className="landing-steps">
          {STEPS.map((s, i) => (
            <Card as="li" key={s.title} className="landing-step">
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
            <div key={f.title} className="landing-feature">
              <h3>{f.title}</h3>
              <Body className="muted">{f.body}</Body>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-cta">
        <h2>Something’s probably happening near you right now.</h2>
        <Button to="/board" variant="primary" size="lg">Open the board</Button>
      </section>

      <footer className="landing-footer">
        Link Up is a frontend class project by Zhen Lin, Kamilah Idris, Ajia Grant and Philmon Abraha.
        Built with React, Firebase and Google Maps.
      </footer>
    </div>
  )
}
