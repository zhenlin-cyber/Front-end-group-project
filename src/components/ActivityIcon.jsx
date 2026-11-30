import sportsPin from '../assets/board/pin-sports.svg'
import experiencesPin from '../assets/board/pin-experiences.svg'
import naturePin from '../assets/board/pin-nature.svg'
import artsPin from '../assets/board/pin-arts.svg'

// Emoji for each activity type (values from ACTIVITY_TYPES in lib/events.js),
// plus the person shown next to RSVP counts.
export const EMOJI = {
  sports: '🏀',
  experiences: '🎬',
  nature: '🌿',
  arts: '🎨',
  person: '👤',
}

// Map pin for each activity type. Colors are the --color-<type> tokens.
// Events without a type get the Experiences pin and no emoji, like the Figma
// marker's default.
const PINS = { sports: sportsPin, experiences: experiencesPin, nature: naturePin, arts: artsPin }
export const activityPin = (type) => PINS[type] || PINS.experiences

// Decorative: the label next to it says the same thing.
//   <Icon name="sports" size={16} />
export default function Icon({ name, size = 16, className = '' }) {
  const emoji = EMOJI[name]
  if (!emoji) return null
  return (
    <span className={`icon ${className}`.trim()} style={{ '--icon-size': `${size}px` }} aria-hidden="true">
      {emoji}
    </span>
  )
}
