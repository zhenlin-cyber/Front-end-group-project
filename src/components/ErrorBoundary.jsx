import { Component } from 'react'

// Catches errors thrown while rendering (or in effects) anywhere inside it and
// shows `fallback` instead. Without one, React unmounts the whole app on an
// uncaught error and the page goes blank.
//
// We wrap each Google Map in one: when Maps fails (a daily quota is used up,
// a key isn't allowed on this site), Google's own code can throw inside our
// effects, and only the map should disappear, not the page around it. App.jsx
// also wraps every page in one as a last resort.
//
// Error boundaries have to be class components: React has no hook for this.
//   <ErrorBoundary fallback={<p>The map couldn't load.</p>}>
//     <EventMap … />
//   </ErrorBoundary>
// `resetKey`: when it changes (e.g. the page's path), the boundary tries again.
export default class ErrorBoundary extends Component {
  state = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error) {
    return { error }
  }

  // A new resetKey clears the error, so moving to another page recovers.
  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey }
    return null
  }

  componentDidCatch(error, info) {
    console.error('Caught by ErrorBoundary:', error, info?.componentStack)
  }

  render() {
    if (this.state.error) return this.props.fallback ?? null
    return this.props.children
  }
}
