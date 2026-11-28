import { APIProvider } from '@vis.gl/react-google-maps'
import { hasMapsKey } from '../lib/maps'
import EventMap from '../components/EventMap'
import { Body, Title } from '../components/ui'

// Event board. Step 1: just the map. Later steps add markers, the
// visible-area filter (bounds state lives here, next to P2's activity filter)
// and the event list.
export default function BoardPage() {
  return (
    <section>
      <Title>Event board</Title>
      {hasMapsKey() ? (
        // The key comes from .env.local (VITE_GOOGLE_MAPS_API_KEY), never hardcoded.
        <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
          <EventMap />
        </APIProvider>
      ) : (
        <Body className="muted">
          The map needs a Google Maps key. Add VITE_GOOGLE_MAPS_API_KEY to .env.local and restart the dev server.
        </Body>
      )}
    </section>
  )
}
