import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Placeholder from './pages/Placeholder'
import EventBoard from './pages/EventBoard'
import EventDetails from './pages/EventDetails'
import DesignSystem from './pages/DesignSystem'
import CreateEvent from './pages/CreateEvent'
import MyEventsPage from './pages/MyEventsPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main className="container">
          <Routes>
            {/* Public */}
            <Route path="/" element={<EventBoard />} />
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
        </main>
      </BrowserRouter>
    </AuthProvider>
  )
}
