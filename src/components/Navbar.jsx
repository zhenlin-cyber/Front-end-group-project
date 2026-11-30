import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { Button, Person } from './ui'

// Top bar on every page (rendered once in App.jsx, outside the routes).
// What it shows depends on whether someone is signed in.
export default function Navbar() {
  // useAuth() re-renders the navbar automatically when the user signs in or out.
  const { user, signOut } = useAuth()

  return (
    <nav className="navbar">
      <Link to="/" className="brand">Link Up</Link>
      <div className="nav-links">
        {/* NavLink adds an "active" class on the current page (styled as an underline). */}
        <NavLink to="/board">Board</NavLink>
        {/* Posting and My events need an account, so they only show when signed in. */}
        {user && <NavLink to="/events/new">Post event</NavLink>}
        {user && <NavLink to="/my-events">My events</NavLink>}
      </div>
      <div className="nav-user">
        {user ? (
          <>
            {/* Your avatar and name, linking to your profile. */}
            <Person
              uid={user.uid}
              name={user.displayName}
              photoURL={user.photoURL}
              size={28}
              className="nav-profile"
            />
            <Button onClick={signOut}>Sign out</Button>
          </>
        ) : (
          <Button to="/login" variant="primary">Sign in</Button>
        )}
      </div>
    </nav>
  )
}
