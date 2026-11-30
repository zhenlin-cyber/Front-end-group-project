// The app's one Google Maps loader (Philmon's). Every map in the app goes
// through here, so the Maps script is only ever added to the page once.
//   const maps = await loadGoogleMaps()            // google.maps
//   const { Map } = await importMapsLibrary('maps') // one library
// Needs VITE_GOOGLE_MAPS_API_KEY in .env (see README, "Google Maps").
let mapsPromise

export const googleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
export const hasMapsKey = () => Boolean(googleMapsKey)

// Advanced markers need a map ID. Google's demo ID works for local testing;
// set VITE_GOOGLE_MAPS_MAP_ID for a deployed build.
export const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() || 'DEMO_MAP_ID'

// Default map center when there's nothing to show yet (Berkeley).
export const DEFAULT_CENTER = { lat: 37.8715, lng: -122.273 }

// A stalled request becomes an error (with a retry) instead of loading forever.
const LOAD_TIMEOUT_MS = 15000

export function loadGoogleMaps() {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps)
  if (!googleMapsKey) return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not set'))
  if (!mapsPromise) {
    mapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const callback = 'linkUpMapsReady'
      const params = new URLSearchParams({
        key: googleMapsKey,
        loading: 'async',
        callback,
        v: 'weekly',
      })

      // Clear the shared promise so the next call starts a fresh request.
      const fail = (message) => {
        clearTimeout(timer)
        delete window[callback]
        script.remove()
        mapsPromise = undefined
        reject(new Error(message))
      }
      const timer = setTimeout(() => fail('Google Maps took too long to load'), LOAD_TIMEOUT_MS)

      window[callback] = () => {
        clearTimeout(timer)
        delete window[callback]
        resolve(window.google.maps)
      }
      script.onerror = () => fail('Google Maps failed to load')
      script.async = true
      script.src = `https://maps.googleapis.com/maps/api/js?${params}`
      document.head.append(script)
    })
  }
  return mapsPromise
}

export async function importMapsLibrary(name) {
  const maps = await loadGoogleMaps()
  return maps.importLibrary(name)
}
