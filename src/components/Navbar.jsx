import { Link } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { Avatar, Button } from './ui'
import addIcon from '../assets/board/add.svg'
import calendarIcon from '../assets/board/calendar.svg'

// Top bar on every page (rendered once in App.jsx, outside the routes), from
// the Figma board frame: the logo goes to the event map; Create event,
// My events and your profile picture sit on the right. Signing out is on your
// own profile page.
export default function Navbar() {
  // useAuth() re-renders the navbar automatically when the user signs in or out.
  const { user } = useAuth()

  return (
    <nav className="navbar">
      <Link to="/board" className="brand">Link Up</Link>
      <div className="nav-user">
        {user ? (
          <>
            <Button to="/events/new" className="nav-button">
              <img src={addIcon} alt="" width="24" height="24" />
              Create event
            </Button>
            <Button to="/my-events" className="nav-button">
              <img src={calendarIcon} alt="" width="24" height="24" />
              My events
            </Button>
            <Link to={`/profile/${user.uid}`} className="nav-profile" aria-label="Your profile">
              <Avatar src={user.photoURL} size={53} />
            </Link>
          </>
        ) : (
          <Button to="/login" variant="primary">Sign in</Button>
        )}
      </div>
    </nav>
  )
}
