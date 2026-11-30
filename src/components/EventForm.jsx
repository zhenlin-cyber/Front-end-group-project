import { useEffect, useRef, useState } from 'react'
import { ACTIVITY_TYPES, CapacityBelowGoingError, StaleEventError } from '../lib/events'
import { BackLink, Button, ButtonGroup, ChoiceChips, Field, Input, Stack, Textarea, Title } from './ui'
import LocationPicker from './LocationPicker'
import ErrorBoundary from './ErrorBoundary'

// yyyy-mm-dd and HH:mm in local time (what <input type="date|time"> expect).
const pad = (n) => String(n).padStart(2, '0')
const dateString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const timeString = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const todayString = () => dateString(new Date())

export const EMPTY_FORM = {
  title: '',
  activityType: '',
  description: '',
  date: todayString(),
  startTime: '',
  endTime: '',
  capacity: '',
  locationName: '',
  // The place name last filled in from the map. If locationName still equals
  // it, the host hasn't typed their own, so it's safe to replace.
  autoLocationName: '',
  address: '',
  lat: null,
  lng: null,
}

// The form's values for an existing event (from readEvent), for editing.
export function formFromEvent(event) {
  return {
    ...EMPTY_FORM,
    title: event.title,
    activityType: event.activityType || '',
    description: event.description,
    date: event.startsAt ? dateString(event.startsAt) : '',
    startTime: event.startsAt ? timeString(event.startsAt) : '',
    endTime: event.endsAt ? timeString(event.endsAt) : '',
    capacity: event.capacity != null ? String(event.capacity) : '',
    // The saved name counts as typed, so moving the pin doesn't replace it.
    locationName: event.locationName,
    address: event.address,
    lat: event.lat,
    lng: event.lng,
  }
}

// The most spots an event can have (firestore.rules validEvent allows up to 10,000).
const MAX_CAPACITY = 10000

const capacityError = (going) =>
  `${going} people are already going, so keep at least ${going} spots.`

// Returns { errors, event } — event is ready to save when errors is empty.
// `minCapacity` is the smallest allowed number of spots (people already going).
function validate(form, minCapacity) {
  const errors = {}
  if (!form.title.trim()) errors.title = 'Give your event a name.'
  if (!form.activityType) errors.activityType = 'Pick an activity type.'
  if (form.lat == null) errors.location = 'Choose a location on the map.'
  if (!form.locationName.trim()) errors.locationName = 'Name the place so people can find it.'
  if (!form.date) errors.date = 'Pick a date.'
  if (!form.startTime) errors.startTime = 'Add a start time.'
  if (!form.endTime) errors.endTime = 'Add an end time.'

  // End times earlier than the start are treated as past midnight (e.g. 10 PM-1 AM).
  // Equal times are an error, not a 24-hour event.
  let startsAt, endsAt
  if (form.date && form.startTime && form.endTime) {
    startsAt = new Date(`${form.date}T${form.startTime}`)
    endsAt = new Date(`${form.date}T${form.endTime}`)
    if (endsAt.getTime() === startsAt.getTime()) {
      errors.endTime = 'End time must be different from the start time.'
    } else {
      if (endsAt < startsAt) endsAt.setDate(endsAt.getDate() + 1)
      if (endsAt <= new Date()) errors.endTime = 'This event would already be over.'
    }
  }

  let capacity = null
  if (form.capacity !== '') {
    capacity = Number(form.capacity)
    if (!Number.isInteger(capacity) || capacity < 2) {
      errors.capacity = 'Use a whole number, 2 or more.'
    } else if (capacity > MAX_CAPACITY) {
      errors.capacity = `Events can have at most ${MAX_CAPACITY.toLocaleString()} spots. Leave it blank for no limit.`
    } else if (capacity < minCapacity) {
      errors.capacity = capacityError(minCapacity)
    }
  }

  return {
    errors,
    event: {
      title: form.title.trim(),
      activityType: form.activityType,
      description: form.description.trim(),
      lat: form.lat,
      lng: form.lng,
      locationName: form.locationName.trim(),
      address: form.address,
      capacity,
      startsAt,
      endsAt,
    },
  }
}

// The create / edit event form (Figma "create event" and "edit event"): the
// location card on the left, details on the right, tinted by the chosen
// activity type.
//   initial      starting values (EMPTY_FORM, or formFromEvent(event))
//   heading      "Create an event" / "Edit event"
//   submitLabel  and savingLabel for the main button ("Post event" / "Posting…")
//   onSave(event)  saves; throw to show `saveError` and let the host retry
//   onCancel     the Cancel button
//   minCapacity  people already going (spots can't drop below it); keep it
//                live, since people can RSVP while the host is editing
//   busy         another action (like deleting) is running: lock the form
//   footer       extra content under the buttons (e.g. Delete event)
export default function EventForm({
  initial,
  heading,
  submitLabel,
  savingLabel,
  saveError,
  onSave,
  onCancel,
  backTo = '/board',
  backLabel = 'Back to event map',
  minCapacity = 0,
  busy = false,
  footer,
}) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  // The going count a rejected save reported, in case it's newer than the
  // `minCapacity` prop.
  const [savedGoing, setSavedGoing] = useState(0)
  const goingFloor = Math.max(minCapacity, savedGoing)
  // Set synchronously, so a double click can't start a second save before
  // `saving` re-renders the button as disabled.
  const savingRef = useRef(false)
  const locked = saving || busy

  // The form is locked while saving: the event is saved with what was on
  // screen at submit, so later edits would be silently lost.
  const set = (field) => (e) => {
    if (savingRef.current) return
    const value = e.target ? e.target.value : e
    setForm((f) => ({ ...f, [field]: value }))
  }

  // A save can't be called off once sent, so warn before closing or reloading
  // the tab while one is in flight. (In-page ways out are disabled below.)
  useEffect(() => {
    if (!saving) return
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving])

  const submit = async (e) => {
    e.preventDefault()
    const { errors: found, event } = validate(form, goingFloor)
    setErrors(found)
    if (Object.keys(found).length || savingRef.current || busy) return
    savingRef.current = true
    setSaving(true)
    setSubmitError('')
    try {
      await onSave(event)
      // The page navigates away on success.
    } catch (err) {
      if (err instanceof CapacityBelowGoingError) {
        // People RSVPed since the form's count; point at the Spots field.
        setSavedGoing(err.goingCount)
        setErrors((errs) => ({ ...errs, capacity: capacityError(err.goingCount) }))
      } else if (err instanceof StaleEventError) {
        setSubmitError(
          'This event was changed somewhere else (maybe another tab) since you opened it. ' +
          'Reload the page to see the latest version, then make your changes again.',
        )
      } else {
        console.error(err)
        setSubmitError(saveError)
      }
      savingRef.current = false
      setSaving(false)
    }
  }

  // Shared props for a text field: value, change handler, error state.
  const fieldProps = (name) => ({
    id: name,
    value: form[name],
    onChange: set(name),
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-message` : undefined,
  })

  // The chosen activity tints the page (see .tinted in index.css).
  const theme = form.activityType || 'none'

  return (
    <div className={`ui-page-wide ce-page tinted tinted--${theme}`}>
      <BackLink to={backTo} disabled={locked}>{backLabel}</BackLink>

      <form onSubmit={submit} noValidate>
        {/* Disabling the fieldset disables every input and button inside it. */}
        <fieldset className="ui-split ce-form" disabled={locked}>
          {/* If Google Maps fails, the form stays; picking a place needs the map, so say so. */}
          <ErrorBoundary
            fallback={
              <div className="ce-location">
                <p role="alert" className="error">
                  The map couldn't load, so a place can't be picked right now. Please try again later.
                </p>
              </div>
            }
          >
          <LocationPicker
            className="ce-location"
            value={form}
            error={errors.location}
            disabled={locked}
            onChange={({ lat, lng, address, placeName }) => {
              // A search started before submitting can finish after it.
              if (savingRef.current) return
              setForm((f) => {
                // A name the host typed stays put. An auto-filled (or empty) one
                // follows the pin: replaced by a new search result, or cleared when
                // the pin moves somewhere without a name.
                const typed = f.locationName.trim() !== '' && f.locationName !== f.autoLocationName
                return {
                  ...f,
                  lat,
                  lng,
                  address,
                  autoLocationName: placeName,
                  locationName: typed ? f.locationName : placeName,
                }
              })
            }}
          >
            <Field
              label="Place name"
              htmlFor="locationName"
              hint="Override the Google Maps name and make your own."
              hintAbove
              error={errors.locationName}
            >
              <Input {...fieldProps('locationName')} placeholder="Type a name" maxLength={80} />
            </Field>
          </LocationPicker>
          </ErrorBoundary>

          <Stack>
            <Title>{heading}</Title>

            <Field label="Event name" htmlFor="title" error={errors.title}>
              <Input {...fieldProps('title')} placeholder="Type a name" maxLength={80} />
            </Field>

            <div className="ce-when">
              <Field label="Date" htmlFor="date" error={errors.date}>
                <Input {...fieldProps('date')} type="date" min={todayString()} />
              </Field>
              <Field label="Start time" htmlFor="startTime" error={errors.startTime}>
                <Input {...fieldProps('startTime')} type="time" />
              </Field>
              <Field label="End time" htmlFor="endTime" error={errors.endTime}>
                <Input {...fieldProps('endTime')} type="time" />
              </Field>
            </div>

            <ChoiceChips
              label="Activity type"
              className="ce-chips"
              options={ACTIVITY_TYPES}
              value={form.activityType}
              onChange={set('activityType')}
              error={errors.activityType}
            />

            <Field
              label="Spots (optional)"
              htmlFor="capacity"
              hint="Leave blank for no limit on attendees."
              hintAbove
              error={errors.capacity}
            >
              <Input {...fieldProps('capacity')} type="number" inputMode="numeric" min={Math.max(2, minCapacity)} max={MAX_CAPACITY} step={1} />
            </Field>

            <Field label="Description (optional)" htmlFor="description">
              <Textarea {...fieldProps('description')} maxLength={500} placeholder="Add a description" />
            </Field>

            <div className="ce-footer">
              <ButtonGroup fill className="ce-actions">
                <Button type="submit" className="ce-post" loading={saving}>
                  {saving ? savingLabel : submitLabel}
                </Button>
                <Button className="ce-cancel" onClick={onCancel}>Cancel</Button>
              </ButtonGroup>
              {submitError && <p className="error" role="alert">{submitError}</p>}
              {footer}
            </div>
          </Stack>
        </fieldset>
      </form>
    </div>
  )
}
