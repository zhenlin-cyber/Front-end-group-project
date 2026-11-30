import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { getUserStats } from '../lib/badges'
import { Avatar, Button } from './ui'

// Your profile picture in the navbar, and the menu it opens (Figma "user
// profile menu"): a large photo, your name and email, how many events you've
// hosted and attended, and Sign out. Works on every page because the navbar
// does. Closes on Escape, a click outside, or moving to another page.
export default function ProfileMenu() {
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [stats, setStats] = useState({ uid: null, value: null, failed: false })
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const menuId = useId()
  const { pathname } = useLocation()

  // A new page closes the menu.
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }

  // Counts load when the menu first opens (cached in lib/badges.js after that).
  const uid = user?.uid
  useEffect(() => {
    if (!open || !uid) return
    let cancelled = false
    getUserStats(uid)
      .then((value) => !cancelled && setStats({ uid, value, failed: false }))
      .catch((err) => {
        console.error('Profile stats failed:', err)
        if (!cancelled) setStats({ uid, value: null, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [open, uid])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  if (!user) return null
  const mine = stats.uid === uid ? stats : { value: null, failed: false }
  const count = (key) => (mine.value ? mine.value[key] : mine.failed ? '–' : '…')

  return (
    <div className="profile-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="nav-profile"
        aria-label="Your profile"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar src={user.photoURL} size={40} />
      </button>

      {open && (
        <section id={menuId} className="profile-menu__panel" aria-label="Your profile">
          <Avatar src={user.photoURL} size={80} />
          <div className="profile-menu__who">
            <p className="profile-menu__name">{user.displayName || 'Link Up member'}</p>
            {user.email && <p className="profile-menu__email">{user.email}</p>}
          </div>
          <div className="profile-menu__stats">
            <div className="profile-menu__stat">
              <strong>{count('hosted')}</strong>
              <span>Hosted</span>
            </div>
            <div className="profile-menu__stat">
              <strong>{count('attended')}</strong>
              <span>Attended</span>
            </div>
          </div>
          <Button onClick={signOut} className="profile-menu__signout">Sign out</Button>
        </section>
      )}
    </div>
  )
}
