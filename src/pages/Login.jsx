import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/authContext'
import { Body, Button, Title } from '../components/ui'
import mapArt from '../assets/signin/map-art.png'

// Sign-in page (/login), from the Figma "sign in page" frame: the drawn map on
// the left, the welcome and one button on the right, over the soft yellow fade.
// The button opens Google's sign-in popup through Firebase.
// ProtectedRoute sends people here with `state.from` set to the page they wanted.
export default function Login() {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')  // message shown under the button
  const [busy, setBusy] = useState(false) // true while the popup is open: disables the button

  // After signing in, go back where you were headed, else to the board.
  const from = location.state?.from?.pathname || '/board'

  // Already signed in (or the popup just finished): leave this page.
  // `replace` keeps /login out of the back-button history.
  if (user) return <Navigate to={from} replace />

  async function handleSignIn() {
    setError('')
    setBusy(true)
    try {
      await signIn()
      navigate(from, { replace: true })
    } catch (err) {
      // Closing the popup isn't really an error.
      if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
        setError('Sign-in failed. Please try again.')
        console.error(err)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="login">
      <img
        className="login-art"
        src={mapArt}
        alt="A hand-drawn map with pins for theater, arts and baseball"
        width="1200"
        height="1011"
      />
      <div className="login-text">
        <Title>Welcome to Link Up</Title>
        <Body>Find pickup games, pottery nights, and whatever else is happening nearby.</Body>
        <Button className="login-button" onClick={handleSignIn} loading={busy}>
          {busy ? 'Signing in…' : 'Sign in with Google'}
        </Button>
        {error && <Body className="error" role="alert">{error}</Body>}
      </div>
    </section>
  )
}
