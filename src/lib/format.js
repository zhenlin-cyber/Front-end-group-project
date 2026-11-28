// Shared date/time formatting for event pages.

// "3-5 PM", "11 AM-1 PM", "7:30-9 PM"
export function formatTimeRange(start, end) {
  if (!start || !end) return ''
  const part = (d, withPeriod) => {
    const h = d.getHours() % 12 || 12
    const m = d.getMinutes() ? `:${String(d.getMinutes()).padStart(2, '0')}` : ''
    return `${h}${m}${withPeriod ? (d.getHours() < 12 ? ' AM' : ' PM') : ''}`
  }
  const samePeriod = (start.getHours() < 12) === (end.getHours() < 12)
  return `${part(start, !samePeriod)}-${part(end, true)}`
}

// "Today", "Tomorrow", or "Saturday, November 28"
export function formatDay(date, now = new Date()) {
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}
