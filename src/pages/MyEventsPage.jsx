import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/authContext'
import { loadMyEvents, splitByEnd } from '../lib/myEvents'
import { useNow } from '../lib/useNow'
import EventCard, { rsvpSummary } from '../components/EventCard'
import { BackLink, Title } from '../components/ui'

// One subsection of a panel, e.g. "Upcoming (2)" and its cards, or `empty`
// when it has none.
function EventList({ title, events, empty, detail, person = false }) {
  return (
    <section className="me-list">
      <h3>{title} ({events.length})</h3>
      {events.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : (
        <ul>
          {events.map((e) => (
            <li key={e.id}><EventCard event={e} detail={detail(e)} person={person} /></li>
          ))}
        </ul>
      )}
    </section>
  )
}

const rsvpLabel = (e) => (e.myStatus === 'interested' ? 'RSVP: Interested' : 'RSVP: Going')

// My events (/my-events), from the Figma 'my events' frame: two panels, the
// events you RSVP'd to (Attended) and the ones you created (Hosted), each
// split into upcoming and past.
export default function MyEventsPage() {
  const { user } = useAuth()
  const uid = user?.uid
  const [result, setResult] = useState({ uid: null, status: 'loading' })

  // One-time read; this page doesn't need live updates. Re-runs if the user changes.
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    loadMyEvents(uid)
      .then((data) => !cancelled && setResult({ uid, status: 'ready', ...data }))
      .catch((err) => {
        console.error('Loading My Events failed:', err)
        if (!cancelled) setResult({ uid, status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [uid])

  // Results belong to one user: if someone else signs in, show Loading until
  // their own events arrive, never the previous person's.
  const status = result.uid === uid ? result.status : 'loading'
  const ready = status === 'ready'
  // Re-renders when any listed event ends, so it moves from Upcoming to Past.
  const now = useNow(ready ? [...result.attending, ...result.hosting].map((e) => e.endsAt || e.startsAt) : [])
  const attending = useMemo(() => splitByEnd(ready ? result.attending : [], now), [ready, result, now])
  const hosting = useMemo(() => splitByEnd(ready ? result.hosting : [], now), [ready, result, now])

  // Loading and error stay inside .me-page so the yellow background shows
  // from the start instead of switching on once the events load.
  if (status === 'loading') return <div className="ui-page-wide me-page"><p className="center muted">Loading your events…</p></div>
  if (status === 'error') return <div className="ui-page-wide me-page"><p className="center error">Couldn't load your events. Try refreshing.</p></div>

  return (
    <div className="ui-page-wide me-page">
      <BackLink to="/board">Back to event map</BackLink>
      <Title>My events</Title>

      <div className="me-panels">
        <section className="me-panel" aria-labelledby="me-attended">
          <h2 id="me-attended">Attended</h2>
          <EventList
            title="Upcoming"
            events={attending.upcoming}
            empty="You haven't RSVP'd to any upcoming events."
            detail={rsvpLabel}
          />
          <EventList
            title="Past"
            events={attending.past}
            empty="Events you've attended will show up here once they end."
            detail={rsvpLabel}
          />
        </section>

        <section className="me-panel" aria-labelledby="me-hosted">
          <h2 id="me-hosted">Hosted</h2>
          <EventList
            title="Upcoming"
            events={hosting.upcoming}
            empty="You're not hosting any upcoming events."
            detail={(e) => rsvpSummary(e, e.interestedCount)}
            person
          />
          <EventList
            title="Past"
            events={hosting.past}
            empty="Events you hosted will show up here once they end."
            detail={(e) => `${e.goingCount ?? 0} attended`}
            person
          />
        </section>
      </div>
    </div>
  )
}
