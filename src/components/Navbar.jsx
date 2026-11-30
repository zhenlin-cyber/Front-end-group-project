import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { Button } from './ui'
import ProfileMenu from './ProfileMenu'
import addIcon from '../assets/board/add.svg'
import calendarIcon from '../assets/board/calendar.svg'

// Top bar on every page (rendered once in App.jsx, outside the routes), from
// the Figma board frame: the logo goes to the event map (or the landing page
// when signed out); Create event,
// My events and your profile picture (which opens the profile menu, with
// Sign out) sit on the right.
export default function Navbar() {
  // useAuth() re-renders the navbar automatically when the user signs in or out.
  const { user } = useAuth()
  const { pathname } = useLocation()

  return (
    <nav className="navbar">
      {/* Signed in, the logo goes to the map; signed out, to the landing page. */}
      <Link to={user ? '/board' : '/'} className="brand">Link Up</Link>
      <div className="nav-user">
        {user ? (
          <>
            <Button to="/events/new" className="nav-button">
              <img src={addIcon} alt="" width="20" height="20" />
              Create event
            </Button>
            <Button to="/my-events" className="nav-button">
              <img src={calendarIcon} alt="" width="20" height="20" />
              My events
            </Button>
            <ProfileMenu />
          </>
        ) : pathname === '/login' ? (
          // Already on sign in (Figma "sign in page"): offer the board instead.
          <Button to="/board" className="nav-button">Browse events</Button>
        ) : (
          <Button to="/login" variant="primary">Sign in</Button>
        )}
      </div>
    </nav>
  )
}
