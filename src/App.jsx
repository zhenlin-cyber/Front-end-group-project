import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './context/authContext'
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
import MyEventsPage from './pages/MyEventsPage'

// "/" is the landing page for visitors and the board once you're signed in.
function Home() {
  const { user, loading } = useAuth()
  if (loading) return <p className="center muted">Loading…</p>
  return user ? <EventBoard /> : <Landing />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main className="container">
          <PageTransition>
            <Routes>
              {/* Public */}
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<Landing />} />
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
