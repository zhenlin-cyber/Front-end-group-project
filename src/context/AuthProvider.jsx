import { useEffect, useMemo, useState } from 'react'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { auth } from '../firebase'
import { ensureUserDoc } from '../lib/users'
import { AuthContext } from './authContext'

// Wraps the whole app (see App.jsx) and keeps track of who is signed in.
// Components read this with useAuth() instead of talking to Firebase directly.
export function AuthProvider({ children }) {
  // user: the Firebase user (uid, displayName, photoURL) or null when signed out.
  // loading: true until Firebase has checked for a saved session on page load,
  // so pages don't flash "signed out" for a moment before the session restores.
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Fires on page load (restoring a saved session) and on every sign-in/out.
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Creates users/{uid} in Firestore on first sign-in (name, photo, join date).
          await ensureUserDoc(firebaseUser)
        } catch (err) {
          console.error('Could not save user profile:', err)
        }
      }
      setUser(firebaseUser)
      setLoading(false)
    })
    return unsubscribe // clean up the listener
  }, [])

  // What useAuth() returns. useMemo keeps the same object between renders unless
  // user or loading changes, so components using it don't re-render needlessly.
  // signIn opens Google's sign-in popup; Firebase handles the OAuth flow.
  const value = useMemo(
    () => ({
      user,
      loading,
      signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
      signOut: () => firebaseSignOut(auth),
    }),
    [user, loading],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
