import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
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
import MyEventsPage from './pages/MyEventsPage'
import ConfirmAttendance from './pages/ConfirmAttendance'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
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
                path="/events/:eventId/attendance"
                element={<ProtectedRoute><ConfirmAttendance /></ProtectedRoute>}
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
