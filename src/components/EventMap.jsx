import { Map } from '@vis.gl/react-google-maps'
import { DEFAULT_CENTER } from '../lib/maps'
import './EventMap.css'

// Board map. Must be rendered inside an <APIProvider> (see BoardPage).
//
// defaultCenter / defaultZoom (not center / zoom) make the map UNCONTROLLED:
// it starts here, then the user pans and zooms freely. Passing center/zoom
// would make React fight the user on every re-render and can cause remount
// loops, and every map load counts against our free Maps quota.
//
// mapId is required for <AdvancedMarker> (step 2). DEMO_MAP_ID is Google's
// built-in id for development.
export default function EventMap() {
  return (
    <div className="event-map">
      <Map
        defaultCenter={DEFAULT_CENTER}
        defaultZoom={13}
        mapId="DEMO_MAP_ID"
        gestureHandling="greedy"
        disableDefaultUI={false}
      />
    </div>
  )
}
