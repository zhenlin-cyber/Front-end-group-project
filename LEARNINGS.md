# Learnings

## Team

**Team name:** Link Up

**Members:** Zhen Lin, Kamilah Idris, Ajia Grant, Philmon Abraha

**Live site:** https://link-up-ed99b.web.app

## Our original goal, and how much of it we achieved

Our [proposal](PROPOSAL.md) described Link Up as a casual, community-driven event board for informal activities like pickup basketball or a pottery night: something like Luma, but for non-professional, last-minute plans. Users would post events by location, browse them on a map, RSVP and check in with live counts, and posts would expire so the board stays focused on what is happening now. We planned to use the Google Maps API as our main external API and Firebase for accounts and data, with the Google Calendar API as a "maybe" and gym or venue scheduling APIs as a stretch goal.

We achieved the core of that goal and added a few things we didn't originally plan.

| Proposal item | Status | Notes |
| --- | --- | --- |
| Post events by location | ✅ Done | Post event form with a Google Maps location picker (search or drop a pin) |
| Browse nearby activities on a map | ✅ Done | Board map with a pin per event, hover previews and a detail card |
| Activity types | ✅ Partly | Every event has a type (Sports, Experiences, Nature, Arts) chosen when posting; the board doesn't filter by type yet |
| RSVPs with a live count | ✅ Done | Going / Interested, live for everyone. Capacity is enforced so a full event stops taking spots, and RSVPs lock when the event ends |
| Check-ins ("who's already there") | ❌ Not done | The data model has a `checkedIn` field, but there's no check-in button yet |
| Posts expire | ✅ Done | Events drop off the board automatically when they end |
| Firebase for accounts and data | ✅ Done | Google sign-in with Firebase Authentication; Firestore for events, RSVPs, profiles and attendance |
| Google Calendar API | ❌ Not done | It was a "maybe"; we prioritized the core flow |
| Gym / venue APIs | ❌ Not done | Stretch goal; most venues don't offer public scheduling APIs |

**Added along the way:** a landing page explaining the app, a My events page (events you're attending and hosting, upcoming and past), profiles with attendance badges (New, Regular, Local Fixture), a shared design system based on our Figma, and deployment to Firebase Hosting.

## What Link Up does

Link Up helps people find something to do today, and people to do it with.

- **Landing page (`/`):** explains what Link Up is and how it works, with links to the board.
- **Event board (`/board`):** a Google Map of upcoming events next to a list. Hovering a pin shows the title and time; clicking it opens a card with the date, place, activity, spots left and a link to the event. Hovering a row in the list highlights its pin.
- **Sign in with Google:** Firebase Authentication runs Google's OAuth flow, so we never handle passwords. Pages that need an account (posting, My events, profiles) send you to sign in and then back.
- **Post an event (`/events/new`):** title, activity type, place (picked on a map), date, start and end time, optional spot limit and description. The form validates the times and can't accidentally post twice.
- **Event page (`/events/:id`):** map and address, time, description, host, and Going / Interested buttons. Who's going is visible to signed-in members only; signed-out visitors see just the count.
- **My events (`/my-events`):** events you RSVP'd to (upcoming split into Going and Interested) and events you're hosting.
- **Profile (`/profile/:uid`):** events attended and hosted, and your attendance tier. "Attended" counts ended events, hosted by someone else, that you RSVP'd Going to. RSVPs lock when an event ends, so the count can't be changed afterwards, and nothing negative (like a no-show list) is ever shown.
- **Security rules:** Firestore rules check every write, for example: only the host can edit an event, you can only RSVP as yourself and only before the event ends, the going count can't pass capacity, and event fields must have valid types.

**Built with:** React 19, Vite, React Router, Firebase (Authentication, Firestore, Hosting) and the Google Maps JavaScript API.

## What we learned

### Tools we learned

- **React beyond the basics.** We used Context for sign-in state (`AuthProvider` and `useAuth()`), `useEffect` with cleanup for live Firestore listeners and maps, `useMemo` and `useRef`, controlled forms, and React Router for real URLs like `/events/:id`.
- **Firebase.** Authentication with Google as the provider, Firestore's live `onSnapshot` listeners, transactions (so an RSVP and the event's going count always change together), security rules, and Firebase Hosting to deploy.
- **Google Maps JavaScript API.** Loading the script once, advanced markers, info windows, geocoding for the location picker, and API key restrictions.
- **Design systems.** We turned our Figma design into about 20 shared React components with CSS variables for colors, spacing and motion, which kept every page consistent and made later pages faster to build.
- **Git as a team.** Branches, pull requests, merge conflicts and reverting a commit safely.

### Challenges we overcame

- **Keeping data correct with several users at once.** Two people could both take the last spot at a full event. We fixed this with a Firestore transaction plus a security rule that only lets the going count change by exactly the user's own RSVP.
- **Security rules that match the app.** Rules and code have to agree on the data shape. Several times a write failed with "permission denied" because a field or document ID didn't match what the rules expected, so we documented the data model in the README and used fixed IDs like `eventId_userId` so each person can only RSVP once per event.
- **Privacy.** We first let anyone see who was going to an event. We changed both the page and the security rules so attendee names are visible to signed-in members only, because hiding them on the page alone would still let the data be read directly.
- **Google Maps API keys.** Maps needs a billing account even on the free tier, and a restricted key failed with `RefererNotAllowedMapError` until we added each localhost port and the live domain to its allowed websites. We also kept the Maps billing in a separate Google Cloud project so our Firebase project stayed on the free plan.
- **Live updates without leaks.** Every live listener and map has to be cleaned up when a page closes, or listeners pile up and old data shows on the wrong page.

### Mistakes we made

- **Building the same feature twice.** Without a clear owner for the board map, three of us built separate maps and map loaders on different branches. Merging them caused file conflicts, so we picked one implementation (Philmon's) and made it the only Maps loader in the app. Next time we'd agree on ownership before starting a feature.
- **Pushing straight to `main`.** Some changes went directly to `main` instead of through a branch and review, and one had to be reverted when we realized it duplicated a teammate's work. We learned to use branches and pull requests, and to revert rather than rewrite shared history.
- **An accidental package downgrade.** A stale `package-lock.json` moved Firebase from version 13 back to 9.14, which brought in old, flagged dependencies. It still built, so it was easy to miss, and we're still on 9.14; checking the lock file in reviews would have caught it.
- **Almost reusing the wrong Firebase project.** We nearly set Link Up up inside an existing Firebase project from another app, where publishing our security rules would have replaced that app's rules and broken it. We created a dedicated project instead.
- **Updating code but not Firebase.** A security rules change was merged on GitHub but never published to Firebase, so the live database still ran the old rules. Rules and the website both need their own deploy step.
- **Promising more than we scoped.** Check-ins and the Calendar integration didn't make it in. We also built a host "confirm attendance" step late in the project, then replaced it with a simpler rule (badges count Going RSVPs to ended events). Settling designs like this earlier would have saved rework.

### What we'd do next

Add the activity filter to the board and check-ins (which would also let badges count people who actually showed up, not just RSVP'd Going); add an "Add to Google Calendar" link for events you're going to; and upgrade Firebase back to a current version.
