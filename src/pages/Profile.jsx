import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getUserStats, TIERS } from '../lib/badges'
import { getUserProfile } from '../lib/users'
import { Avatar, Body, Button, Card, Label, Title } from '../components/ui'
import { useAuth } from '../context/authContext'
import TierBadge from '../components/TierBadge'

// Profile page (/profile/:uid): name, photo, join date, events attended and
// hosted, and the attendance tier (New / Regular / Local Fixture).
export default function Profile() {
  const { uid } = useParams() // whose profile, from the URL
  const { user, signOut } = useAuth()
  // `result.uid` records which profile was loaded, so switching between
  // profiles shows "Loading" without resetting state inside the effect.
  const [result, setResult] = useState({ uid: null, status: 'loading' })

  useEffect(() => {
    // `cancelled` stops a slow, outdated request from overwriting a newer one
    // if you jump to another profile before this one finishes loading.
    let cancelled = false
    // Load the profile doc and the attended/hosted counts at the same time.
    Promise.all([getUserProfile(uid), getUserStats(uid)])
      .then(([profile, stats]) => {
        if (cancelled) return
        setResult(profile ? { uid, status: 'ready', profile, stats } : { uid, status: 'not-found' })
      })
      .catch((err) => {
        console.error(err)
        if (!cancelled) setResult({ uid, status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [uid])

  const status = result.uid === uid ? result.status : 'loading' // loading | ready | not-found | error
  const { profile, stats } = result

  if (status === 'loading') return <p className="center muted">Loading profile…</p>
  if (status === 'not-found') return <p className="center">This user doesn't exist.</p>
  if (status === 'error') return <p className="center error">Couldn't load this profile.</p>

  const joined = profile.joinedAt?.toDate?.().toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
  // The next tier up, for the "N more to reach …" line (none once you're at the top).
  const nextTier = [...TIERS].reverse().find((t) => t.min > stats.attended)

  return (
    <Card as="section" className="page-card profile">
      <Avatar src={profile.photoURL} size={96} />
      <Title>{profile.displayName}</Title>
      {joined && <Body className="muted">Joined {joined}</Body>}

      <TierBadge tier={stats.tier} />

      <div className="stats">
        <div className="stat">
          <strong>{stats.attended}</strong>
          <Label as="span">events attended</Label>
        </div>
        <div className="stat">
          <strong>{stats.hosted}</strong>
          <Label as="span">events hosted</Label>
        </div>
      </div>

      {nextTier && (
        <Body className="muted">
          {nextTier.min - stats.attended} more to reach <strong>{nextTier.label}</strong>
        </Body>
      )}

      {/* Your own profile is where you sign out (the navbar only has your picture). */}
      {user?.uid === uid && (
        <Button onClick={signOut} className="profile-signout">Sign out</Button>
      )}
    </Card>
  )
}
