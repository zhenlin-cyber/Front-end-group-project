# Link Up

A casual, community-driven event board for informal activities like pickup basketball or a pottery night. Post what you're doing, see who's in on a live map, and show up. Posts expire when the event ends, so the board stays about what's happening now.

Built with React (Vite), Firebase (Authentication + Firestore) and the Google Maps JavaScript API.

**Team:** Zhen Lin, Kamilah Idris, Ajia Grant, Philmon Abraha · [Proposal](PROPOSAL.md) · [Figma](https://www.figma.com/design/K6yUFWseQbNmYdYOMBtpdO/link-up?node-id=2-48&t=nfcxX2OstLiHkUgY-1)

## Contents

- [Features](#features)
- [Running locally](#running-locally)
- [Google Maps](#google-maps)
- [Project structure](#project-structure)
- [Design system](#design-system)
- [Using auth in your components](#using-auth-in-your-components)
- [Data model](#data-model)
- [Security rules](#security-rules)
- [Deploying the site](#deploying-the-site)
- [Team workflow](#team-workflow)
- [Known limitations](#known-limitations)

## Features

| Page | Route | What it does |
| --- | --- | --- |
| Landing | `/` | The first page: what Link Up is, how it works, and links to the board |
| Event board | `/board` | Map of upcoming events (hover a pin for a preview, click for details) and the list beside it |
| Event details | `/events/:id` | Time, place, host, Going / Interested RSVPs with live counts. Who's going is shown to signed-in members only. RSVPs close when the event ends |
| Post event | `/events/new` | Form with a map location picker; capacity and expiry are enforced by the rules |
| My events | `/my-events` | Two panels, Attended (events you RSVP'd to) and Hosted, each split into upcoming and past. Each attended card is labelled with your RSVP (Going or Interested); hosted cards show going and interested counts, and past ones how many attended |
| Profile | `/profile/:uid` | Events attended and hosted, with tier badges (New, Regular, Local Fixture) |
| Design system | `/design` | Every shared component, for reference |

Sign-in is **Firebase Authentication with Google** as the provider: Firebase runs Google's OAuth flow and gives the app a verified user ID that the Firestore rules check.

## Running locally

1. Install [Node.js](https://nodejs.org/) 20 or newer.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in the values (ask Zhen, or copy them from the Firebase console under **Project settings → Your apps**). **Never commit `.env`.** It's already in `.gitignore`.
4. Start the dev server:
   ```bash
   npm run dev
   ```
   Then open the `Local:` address it prints (usually http://localhost:5173).

| Variable | Where it comes from |
| --- | --- |
| `VITE_FIREBASE_*` | Firebase console → Project settings → Your apps → Config |
| `VITE_GOOGLE_MAPS_API_KEY` | See [Google Maps](#google-maps) |
| `VITE_GOOGLE_MAPS_MAP_ID` | Optional locally; needed for a deployed build |

Restart Vite after editing `.env`.

## Google Maps

`src/lib/googleMaps.js` is the app's **only** Maps loader. Both the board map and the Post event location picker go through it, so the Maps script is added once.

```js
import { importMapsLibrary, loadGoogleMaps, mapId } from '../lib/googleMaps'
const { Map } = await importMapsLibrary('maps')
```

- **Local testing:** get a [Google Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key) with a personal Google account and paste it into `VITE_GOOGLE_MAPS_API_KEY`. It has a daily quota, and the app uses Google's demo map ID by default.
- **Deployed build:** use a browser key from a billing-enabled Google Cloud project with **Maps JavaScript API** and **Places API (New)** enabled. Enable **Geocoding API** for automatic address lookup when a host drops a pin. Allow the deployed website origin in the key's website restrictions and set `VITE_GOOGLE_MAPS_MAP_ID` to a JavaScript map ID.
- **Seeing pins:** the board shows events that have numeric `lat` and `lng` and a future `expiresAt`. Post one from `/events/new`.

## Project structure

```
src/
  App.jsx                # routes
  firebase.js            # the one place Firebase is initialized; import { auth, db } from here
  context/
    AuthProvider.jsx     # wraps the app, tracks the signed-in user
    authContext.js       # useAuth() hook
  components/
    ui/                  # design system components (see below)
    EventMap.jsx         # board map: pins, hover preview, detail card
    LocationPicker.jsx   # map + search for choosing an event's place
    LocationCard.jsx     # map + place name on the event page
    Navbar.jsx
    PageTransition.jsx   # eases each page in on navigation
    ProtectedRoute.jsx   # wrap pages that need sign-in
    TierBadge.jsx, UserBadge.jsx   # attendance tiers
  lib/
    googleMaps.js        # the only Google Maps loader
    events.js            # event fields, validation, readEvent()
    rsvps.js             # Going / Interested writes (keeps goingCount in step)
    myEvents.js          # data for the My events page
    users.js, badges.js  # profiles and attendance counts
  pages/
    Landing.jsx, EventBoard.jsx, EventDetails.jsx, CreateEvent.jsx,
    MyEventsPage.jsx, Profile.jsx, Login.jsx, DesignSystem.jsx
  styles/
    tokens.css           # colors, type, spacing, motion
    ui.css               # component styles and shared interactions
  index.css              # page layouts, prefixed per page (.ed-*, .me-*, .landing-*)
firestore.rules          # security rules
```

## Design system

Shared styles and components come from the Figma event details frame. Use them on new pages, and avoid hardcoding colors or sizes.

- **Tokens:** `src/styles/tokens.css` holds the colors, type sizes, radii, spacing and motion (`var(--color-outline)`, `var(--space-3)`, `var(--motion-fast)`, ...). Spacing follows an 8px scale: 8, 16, 24, 32, 48, 64.
- **Components:** `src/components/ui` has `Button`/`ButtonGroup`, `Card`, `Title`/`Label`/`Body`, `Section`, `Stack`, `Field`, `Input`/`Textarea`, `ChoiceChips`, `Avatar`, `Person`, `PeopleList`, `Tile`/`DateTile`, `InfoRow`, `MediaFrame` and `BackLink`. Their styles are in `src/styles/ui.css`, along with the layout classes `ui-page-wide` and `ui-split`.
- **Interactions:** every `Button` lifts on hover, presses down on click, shows a focus ring for keyboard users and pops when `aria-pressed` turns on. Pass `loading` for a spinner while something saves. Link cards lift on hover, and pages ease in. All movement turns off when the system's "reduce motion" setting is on.
- **Reference page:** run the app and open `/design`.

```jsx
import { Button, Card, Label } from '../components/ui'

<Card as="section">
  <Label>RSVP</Label>
  <Button variant="primary" loading={saving} onClick={join}>Going</Button>
</Card>
```

## Using auth in your components

```jsx
import { useAuth } from '../context/authContext'

const { user, loading, signIn, signOut } = useAuth()
// user is null when signed out; otherwise user.uid, user.displayName, user.photoURL
```

To require sign-in for a page, wrap it in `App.jsx`:

```jsx
<Route path="/events/new" element={<ProtectedRoute><CreateEvent /></ProtectedRoute>} />
```

To show someone's name with their badge: `<UserBadge uid={rsvp.userId} />`. After you create an event, call `clearUserStats(uid)` from `lib/badges.js` so badges refresh.

## Data model

All data lives in Firestore. The security rules enforce these shapes, so writes that don't match fail with `permission-denied`.

**`users/{uid}`**: created automatically on first sign-in.
```js
{ displayName, photoURL, joinedAt }   // joinedAt can never change
```

**`events/{eventId}`**: ID picked by the client before saving (see `newEventId` in `src/lib/events.js`), so retries never post twice. Unknown fields are rejected.
```js
{ title, activityType,              // activityType: sports | experiences | nature | arts
  lat, lng, locationName,
  address, description, capacity,    // optional (null when not set)
  goingCount,                        // RSVPs with status 'going'; starts at 0
  version,                           // +1 on every host edit (stale-save check); starts at 0
  startsAt, endsAt, expiresAt,       // Firestore Timestamps; expiresAt = endsAt
  hostId,                            // must equal the creator's uid
  createdAt }
```

**`rsvps/{eventId}_{userId}`**: the doc ID **must** be `` `${eventId}_${userId}` `` (use `setDoc`, not `addDoc`), so each person RSVPs once per event.
```js
{ eventId, userId, status,          // status: 'going' | 'interested' (missing = going)
  displayName, photoURL,             // for the attendee lists (members only)
  checkedIn: false, createdAt }
```

RSVPs lock when the event ends: no new RSVPs, status changes or removals.

There's no separate attendance record. A person's "events attended" count (and tier badge) is the number of ended events, hosted by someone else, that they RSVP'd Going to (`lib/badges.js`).

## Security rules

`firestore.rules` is the source of truth. After changing it, publish it in the Firebase console (Firestore → Rules) or with the CLI, and test first in the **Rules Playground**.

| Collection | Read | Write |
| --- | --- | --- |
| users | signed-in users | only your own doc |
| events | anyone (the board is public) | host only; every field validated. Spots can't drop below `goingCount`, each edit bumps `version` by one, and an event can't be deleted once it has ended |
| rsvps | **signed-in users** (names and photos stay private) | only your own RSVP, moving `goingCount` in the same write, and only while the event is open. Hosts can't create or update an RSVP to their own event, but can delete one made before that rule. When an event is deleted, its host (in the same write) and then anyone signed in can delete its RSVPs |

```bash
npm install -g firebase-tools
firebase login
firebase use --add            # pick our project
firebase deploy --only firestore:rules
```

## Deploying the site

The site is hosted on **Firebase Hosting** at https://link-up-ed99b.web.app. Deploying uploads a build made on **your** computer, with **your** `.env` baked in.

First time on your computer (you need to be an Editor on the Firebase project):

```bash
npx firebase-tools login
```

Then, from the project folder on an up-to-date `main`:

```bash
git pull
npm run deploy
```

**Before deploying, check your `.env` has a real Maps key**, not a Demo Key. A Demo Key has a small daily quota shared by everyone who opens the site; once it runs out, the maps stop loading for every visitor. The key's website restrictions must include `https://link-up-ed99b.web.app` and `https://link-up-ed99b.firebaseapp.com`.

- The main page is never cached, so visitors get a new deploy on their next page load.
- Roll back a bad deploy in the Firebase console under Hosting → Release history.
- Security rules are deployed separately (see above).

## Team workflow

- Work on a branch, then open a pull request into `main`.
- `npm run lint` and `npm run build` should pass before merging.
- Keep secrets in `.env` only.

## Known limitations

- "Attended" means RSVP'd Going, so no-shows still count. Someone could also RSVP Going to events they never plan to attend just to raise their tier.
- Each badge loads that person's RSVPs and the events behind them, so badge reads grow with how many events someone has RSVP'd to.
- Photo uploads are skipped because Firebase Storage requires the paid Blaze plan.
