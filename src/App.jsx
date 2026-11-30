import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import Navbar from './components/Navbar'
import PageTransition from './components/PageTransition'
import ProtectedRoute from './components/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Profile from './pages/Profile'
import EventBoard from './pages/EventBoard'
import EventDetails from './pages/EventDetails'
import DesignSystem from './pages/DesignSystem'
import CreateEvent from './pages/CreateEvent'
import EditEvent from './pages/EditEvent'
import MyEventsPage from './pages/MyEventsPage'

// Live cursors (playhtml) load as their own chunk the first time someone opens
// an event page, then stay mounted: playhtml can only start once per page load.
const LiveCursors = lazy(() => import('./components/LiveCursors'))
const isEventPage = (path) => /^\/events\/[^/]+$/.test(path) && path !== '/events/new'

function LiveCursorsOnEventPages() {
  const { pathname } = useLocation()
  const [started, setStarted] = useState(false)
  if (!started && isEventPage(pathname)) setStarted(true)
  if (!started) return null
  return <Suspense fallback={null}><LiveCursors /></Suspense>
}

// The app's root component. Order matters:
//   AuthProvider  - shares the signed-in user with everything inside it
//   BrowserRouter - lets pages use links and URL parameters
//   Navbar        - drawn once, above every page
//   Routes        - picks the one page that matches the current URL
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <LiveCursorsOnEventPages />
        <main className="container">
          <PageTransition>
            <Routes>
              {/* Public */}
              {/* The landing page is the first page for everyone; the board is at /board. */}
              <Route path="/" element={<Landing />} />
              <Route path="/about" element={<Navigate to="/" replace />} />
              <Route path="/board" element={<EventBoard />} />
              <Route path="/login" element={<Login />} />
              <Route path="/design" element={<DesignSystem />} />
              <Route path="/events/:eventId" element={<EventDetails />} />

              {/* Signed-in only */}
              <Route
                path="/profile/:uid"
                element={<ProtectedRoute><Profile /></ProtectedRoute>}
              />
              <Route
                path="/events/new"
                element={<ProtectedRoute><CreateEvent /></ProtectedRoute>}
              />
              <Route
                path="/events/:eventId/edit"
                element={<ProtectedRoute><EditEvent /></ProtectedRoute>}
              />
              <Route
                path="/my-events"
                element={<ProtectedRoute><MyEventsPage /></ProtectedRoute>}
              />

              <Route path="*" element={<p className="center">Page not found.</p>} />
            </Routes>
          </PageTransition>
        </main>
      </BrowserRouter>
    </AuthProvider>
  )
}
