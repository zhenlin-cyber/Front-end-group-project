import { PlayProvider } from '@playhtml/react'
import { useLocation } from 'react-router-dom'
// The cursor drawn in Figma (blue). Imported as text so each person's copy can be recolored.
import cursorSvg from '../assets/cursor/cursor.svg?raw'

// /events/<id>, but not /events/new or /events/<id>/edit.
const isEventPage = (path) => /^\/events\/[^/]+$/.test(path) && path !== '/events/new'

// Cursor colors: the four activity pin colors plus four more in the same
// style, all distinct from each other and readable on every page tint.
const CURSOR_COLORS = [
  '#3c55c4', // sports blue (the Figma cursor's own color)
  '#9951f7', // experiences purple
  '#2e7d1f', // nature green
  '#ce6241', // arts orange
  '#16897f', // teal
  '#d2427e', // pink
  '#d4a017', // gold
  '#2b9bd6', // sky blue
]

// Each person gets a random color from the list, picked from their playhtml
// ID, so it stays the same for everyone watching and doesn't change as they
// move around.
function cursorColor(id) {
  let hash = 0
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length]
}

// Swaps playhtml's default arrow for the Figma cursor in this person's color.
function renderCursor(id, element) {
  element.classList.add('live-cursor')
  element.innerHTML = cursorSvg.replace('#3C55C4', cursorColor(id))
  return element
}

// Defined once, outside the component: playhtml keeps the first options it's given.
const OPTIONS = {
  cursors: {
    enabled: true,
    // Cursors are placed relative to the event column instead of the window,
    // so they line up for everyone whatever their screen width.
    container: () => document.querySelector('.ed-page'),
    // Each page is its own room, so you only see people on the same event.
    // playhtml keeps running after you leave an event page (it can't be
    // stopped), so this also keeps cursors off every other page.
    shouldRenderCursor: (presence) =>
      isEventPage(window.location.pathname) && presence.page === window.location.pathname,
    onCustomCursorRender: renderCursor,
  },
}

// Shows other people's cursors live on event pages (playhtml,
// https://playhtml.fun/docs/). It draws the cursors itself and has no children.
// It connects to playhtml's hosted server, sharing a random ID, a color and
// the cursor position with people on the same page. No name or account details are sent.
export default function LiveCursors() {
  // Tells playhtml about route changes so it moves to the new page's room.
  const { pathname } = useLocation()
  return <PlayProvider initOptions={OPTIONS} pathname={pathname}>{null}</PlayProvider>
}
