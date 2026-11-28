import { useEffect, useState } from 'react'
import { collection, onSnapshot, orderBy, query, Timestamp, where } from 'firebase/firestore'
import { db } from '../firebase'
import { readEvent } from './events'

// Live list of events that haven't ended yet, soonest first.
//   const { status, events, now } = useUpcomingEvents()
// status: 'loading' | 'ready' | 'error'. Events come from readEvent(), so
// fields are safe to render. `now` is a Date that ticks once a minute, for
// labels like "Happening now".
//
// Posts "expire" when they end (expiresAt = endsAt). The query skips ones that
// had already ended when the page opened, and a once-a-minute clock drops any
// that end while the page stays open.
export function useUpcomingEvents() {
  const [state, setState] = useState({ status: 'loading', events: [] })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const q = query(
      collection(db, 'events'),
      where('expiresAt', '>', Timestamp.now()),
      orderBy('expiresAt'),
    )
    const unsubscribe = onSnapshot(
      q,
      (snap) => setState({ status: 'ready', events: snap.docs.map(readEvent) }),
      (err) => {
        console.error('Could not load events:', err)
        setState((s) => ({ ...s, status: 'error' }))
      },
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const events = state.events
    .filter((e) => e.startsAt && e.endsAt && e.endsAt.getTime() > now)
    .sort((a, b) => a.startsAt - b.startsAt)

  return { status: state.status, events, now: new Date(now) }
}
