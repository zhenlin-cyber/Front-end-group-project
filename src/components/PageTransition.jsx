import { useLocation } from 'react-router-dom'

// Eases each page in when the route changes. Keyed by path, so React mounts a
// fresh wrapper (and the CSS animation replays) on every navigation, but not
// when only a query string or hash changes.
export default function PageTransition({ children }) {
  const { pathname } = useLocation()
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  )
}
