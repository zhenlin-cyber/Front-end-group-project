import { useEffect, useState } from 'react'

// setTimeout can't wait longer than this (about 24.8 days); longer waits just
// wake up early and schedule again.
const MAX_DELAY = 2_147_483_647

// Returns the current time as a Date, and re-renders the caller when the
// soonest of `times` (Dates, nulls ignored) passes. Use it so a page notices
// an event ending while it's open, e.g. hasEnded(event, useNow([event.endsAt])).
export function useNow(times) {
  const [now, setNow] = useState(() => new Date())
  const next = times.reduce((soonest, t) => {
    const ms = t instanceof Date ? t.getTime() : NaN
    return ms > now.getTime() ? Math.min(soonest, ms) : soonest
  }, Infinity)

  useEffect(() => {
    if (!Number.isFinite(next)) return
    const delay = Math.min(Math.max(0, next - Date.now()), MAX_DELAY)
    const timer = window.setTimeout(() => setNow(new Date()), delay)
    return () => window.clearTimeout(timer)
  }, [next, now])

  return now
}
