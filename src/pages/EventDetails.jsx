import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../context/authContext'
import { getUserProfile } from '../lib/users'
import { hasEnded, readEvent } from '../lib/events'
import { confirmAttendance, unconfirmAttendance, watchAttendance } from '../lib/attendance'
import { EventEndedError, EventFullError, GOING, INTERESTED, removeRsvp, rsvpStatus, setRsvp } from '../lib/rsvps'
import {
  BackLink,
  Body,
  Button,
  ButtonGroup,
  Card,
  DateTile,
  InfoRow,
  Label,
  PeopleList,
  Person,
  Section,
  Stack,
  Title,
} from '../components/ui'
import LocationCard from '../components/LocationCard'

// "3-5 PM", "11 AM-1 PM", "6:30-8 PM"
function formatTimeRange(start, end) {
  const part = (d) => {
    const h = d.getHours() % 12 || 12
    const m = d.getMinutes()
    return m ? `${h}:${String(m).padStart(2, '0')}` : `${h}`
  }
  const meridiem = (d) => (d.getHours() < 12 ? 'AM' : 'PM')
  if (!end) return `${part(start)} ${meridiem(start)}`
  if (meridiem(start) === meridiem(end)) return `${part(start)}-${part(end)} ${meridiem(end)}`
  return `${part(start)} ${meridiem(start)}-${part(end)} ${meridiem(end)}`
}

// RSVP docs carry a copy of each person's name and photo for the lists below.
// Only signed-in members can read them (see firestore.rules); signed-out
// visitors see the going count from the event instead. Only strings are used,
// so a malformed RSVP can't break the page.
const text = (v) => (typeof v === 'string' ? v : '')
const toPerson = (r) => ({
  uid: text(r.userId) || undefined,
  name: text(r.displayName) || 'Link Up member',
  photoURL: text(r.photoURL) || null,
})

export default function EventDetails() {
  const { eventId } = useParams()
  const { user } = useAuth()
  const [eventResult, setEventResult] = useState({ eventId: null, status: 'loading' })
  const [rsvpResult, setRsvps] = useState({ eventId: null, list: [] })
  const [host, setHost] = useState(null)
  const [saving, setSaving] = useState(null) // the status being saved, for the button's spinner
  const [rsvpError, setRsvpError] = useState('')
  const [attendedResult, setAttended] = useState({ eventId: null, ids: null })
  const [savingAttendance, setSavingAttendance] = useState(() => new Set()) // user IDs being saved
  const [attendanceError, setAttendanceError] = useState('')

  useEffect(() => {
    const unsubEvent = onSnapshot(
      doc(db, 'events', eventId),
      (snap) =>
        setEventResult(
          snap.exists()
            ? { eventId, status: 'ready', event: readEvent(snap) }
            : { eventId, status: 'not-found' },
        ),
      (err) => {
        console.error(err)
        setEventResult({ eventId, status: 'error' })
      },
    )
    return unsubEvent
  }, [eventId])

  // Who's going is for members only: the rules refuse RSVP reads when signed
  // out, so don't even ask until someone is signed in.
  const uid = user?.uid
  useEffect(() => {
    if (!uid) return
    return onSnapshot(
      query(collection(db, 'rsvps'), where('eventId', '==', eventId)),
      (snap) => setRsvps({ eventId, list: snap.docs.map((d) => d.data()) }),
      (err) => console.error('RSVP listener failed:', err),
    )
  }, [eventId, uid])

  const status = eventResult.eventId === eventId ? eventResult.status : 'loading'
  const event = eventResult.event
  const hostId = status === 'ready' ? event.hostId : null
  const ended = status === 'ready' && hasEnded(event)
  const isHost = Boolean(uid) && uid === hostId

  // After the event, the host ticks off who actually came (see lib/attendance.js).
  const canConfirm = isHost && ended
  useEffect(() => {
    if (!canConfirm) return
    return watchAttendance(
      eventId,
      (ids) => setAttended({ eventId, ids }),
      (err) => console.error('Attendance listener failed:', err),
    )
  }, [eventId, canConfirm])

  // My Events links here with #attendance; scroll there once the list renders.
  const attendanceReady = canConfirm && attendedResult.eventId === eventId
  useEffect(() => {
    if (attendanceReady && window.location.hash === '#attendance') {
      document.getElementById('attendance')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [attendanceReady])

  // users/{uid} is only readable when signed in, so signed-out visitors see "Host".
  useEffect(() => {
    if (!hostId || !user) return
    let cancelled = false
    getUserProfile(hostId)
      .then((p) => !cancelled && setHost(p))
      .catch((err) => console.error('Host lookup failed:', err))
    return () => {
      cancelled = true
    }
  }, [hostId, user])

  if (status === 'loading') return <p className="center muted">Loading event…</p>
  if (status === 'not-found') return <p className="center">This event doesn't exist.</p>
  if (status === 'error') return <p className="center error">Couldn't load this event.</p>

  const { startsAt, endsAt } = event
  // Nothing from a previous event or a previous sign-in leaks into this view.
  const rsvps = user && rsvpResult.eventId === eventId ? rsvpResult.list : []
  const going = rsvps.filter((r) => rsvpStatus(r) === GOING)
  const interested = rsvps.filter((r) => rsvpStatus(r) === INTERESTED)
  const mine = user && rsvps.find((r) => r.userId === user.uid)
  const myStatus = mine ? rsvpStatus(mine) : null
  const capacity = event.capacity
  // goingCount is the server's count (what the rules enforce); fall back to the
  // list for events created before it existed.
  const goingCount = event.goingCount ?? going.length
  const isFull = capacity != null && goingCount >= capacity && myStatus !== GOING
  const hostProfile = host?.uid === hostId ? host : null
  // Past events are locked: no new RSVPs or changes (the rules enforce this too).
  const attended = canConfirm && attendedResult.eventId === eventId ? attendedResult.ids : null
  // The rules don't let hosts confirm themselves.
  const guests = rsvps.filter((r) => typeof r.userId === 'string' && r.userId !== hostId)
  const confirmedCount = attended ? guests.filter((r) => attended.has(r.userId)).length : 0

  const toggleAttended = async (person) => {
    setAttendanceError('')
    setSavingAttendance((s) => new Set(s).add(person.uid))
    try {
      if (attended.has(person.uid)) await unconfirmAttendance(eventId, person.uid)
      else await confirmAttendance(eventId, user.uid, person.uid)
    } catch (err) {
      console.error(err)
      setAttendanceError(`Couldn't update ${person.name}. Try again.`)
    } finally {
      setSavingAttendance((s) => {
        const next = new Set(s)
        next.delete(person.uid)
        return next
      })
    }
  }

  const attendCheckbox = (person) =>
    person.uid && person.uid !== hostId ? (
      <input
        type="checkbox"
        className="ed-check"
        checked={attended.has(person.uid)}
        disabled={savingAttendance.has(person.uid)}
        onChange={() => toggleAttended(person)}
        aria-label={`${person.name} attended`}
      />
    ) : null

  const choose = async (next) => {
    setSaving(next)
    setRsvpError('')
    try {
      if (myStatus === next) await removeRsvp(eventId, user.uid)
      else await setRsvp(eventId, user, next)
    } catch (err) {
      if (err instanceof EventEndedError) {
        setRsvpError('This event has ended, so RSVPs are closed.')
      } else if (err instanceof EventFullError) {
        setRsvpError('Sorry, the last spot was just taken.')
      } else {
        console.error(err)
        setRsvpError("Couldn't save your RSVP. Try again.")
      }
    } finally {
      setSaving(null)
    }
  }

  const mapSrc =
    event.lat != null && event.lng != null
      ? `https://maps.google.com/maps?q=${event.lat},${event.lng}&z=15&output=embed`
      : null

  return (
    <div className="ui-page-wide">
      {/* Past events are reached from My Events; the board only shows current ones. */}
      {ended && user ? (
        <BackLink to="/my-events">Back to my events</BackLink>
      ) : (
        <BackLink to="/board">Back to event map</BackLink>
      )}

      <div className="ui-split">
        <LocationCard
          map={
            mapSrc ? (
              <iframe title={`Map of ${event.locationName || 'event location'}`} src={mapSrc} loading="lazy" />
            ) : (
              <span className="muted">No location set</span>
            )
          }
          title={event.locationName || 'Location TBD'}
          subtitle={event.address}
        />

        <Stack>
          <Title>{event.title}</Title>

          {startsAt && (
            <InfoRow
              leading={<DateTile date={startsAt} />}
              title={startsAt.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              subtitle={formatTimeRange(startsAt, endsAt)}
            />
          )}

          {/* Past events: RSVPs are closed, so the host gets no RSVP card and
              everyone else just sees what they'd said. */}
          {!(ended && isHost) && (
            <Card as="section">
              <Label>RSVP</Label>
              {ended ? (
                <Body className="ed-ended">
                  {myStatus === GOING
                    ? 'You marked yourself as going.'
                    : myStatus === INTERESTED
                      ? 'You marked yourself as interested.'
                      : user
                        ? "You didn't RSVP to this event."
                        : 'This event has ended.'}
                </Body>
              ) : user ? (
                <>
                  <Person
                    name={user.email ? `${user.displayName}, ${user.email}` : user.displayName}
                    photoURL={user.photoURL}
                  />
                  <ButtonGroup fill>
                    <Button
                      variant={myStatus !== INTERESTED ? 'primary' : 'secondary'}
                      className="ed-btn-going"
                      aria-pressed={myStatus === GOING}
                      disabled={Boolean(saving) || isFull}
                      loading={saving === GOING}
                      onClick={() => choose(GOING)}
                    >
                      {myStatus === GOING ? "You're going ✓" : isFull ? 'Full' : 'Going'}
                    </Button>
                    <Button
                      variant={myStatus === INTERESTED ? 'primary' : 'secondary'}
                      aria-pressed={myStatus === INTERESTED}
                      disabled={Boolean(saving)}
                      loading={saving === INTERESTED}
                      onClick={() => choose(INTERESTED)}
                    >
                      {myStatus === INTERESTED ? 'Interested ✓' : 'Interested'}
                    </Button>
                  </ButtonGroup>
                  {rsvpError && <p className="error">{rsvpError}</p>}
                </>
              ) : (
                <ButtonGroup fill>
                  <Button to="/login" state={{ from: { pathname: `/events/${eventId}` } }} variant="primary">
                    Sign in to RSVP
                  </Button>
                </ButtonGroup>
              )}
            </Card>
          )}

          {event.description && (
            <Section title="Description">
              <Body>{event.description}</Body>
            </Section>
          )}

          <Section title="Host(s)">
            <Person
              uid={event.hostId}
              name={hostProfile?.displayName || 'Host'}
              photoURL={hostProfile?.photoURL}
            />
          </Section>

          {user ? (
            <div id="attendance" className={canConfirm ? 'ed-attendance' : undefined}>
              {canConfirm && (
                <>
                  <Label>
                    Confirm attendance{attended ? ` · ${confirmedCount} of ${guests.length} confirmed` : ''}
                  </Label>
                  <Body className="muted">
                    Check everyone who showed up. It counts toward their badge. No-shows are never recorded.
                  </Body>
                </>
              )}
              <div className="ed-people-columns">
                <PeopleList
                  title={capacity != null ? `Going (${going.length}/${capacity})` : `Going (${going.length})`}
                  people={going.map(toPerson)}
                  renderLeading={attended ? attendCheckbox : undefined}
                />
                <PeopleList
                  title={`Interested (${interested.length})`}
                  people={interested.map(toPerson)}
                  renderLeading={attended ? attendCheckbox : undefined}
                />
              </div>
              {attendanceError && <p className="error">{attendanceError}</p>}
            </div>
          ) : (
            <Section title={capacity != null ? `Going (${goingCount}/${capacity})` : `Going (${goingCount})`}>
              <Body className="muted">
                <Link to="/login" state={{ from: { pathname: `/events/${eventId}` } }} className="ed-signin-link">
                  Sign in
                </Link>{' '}
                to see who's going.
              </Body>
            </Section>
          )}
        </Stack>
      </div>
    </div>
  )
}
