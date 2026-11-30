// Entry point: Vite loads this file first (see index.html). It loads the global
// styles in order (design tokens, then component styles, then page layouts) and
// mounts <App /> into the #root div.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/ui.css'
import './index.css'
import App from './App.jsx'

// StrictMode runs extra checks in development only (for example, it mounts
// components twice to catch effects that don't clean up after themselves).
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
