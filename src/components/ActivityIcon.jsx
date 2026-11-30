import sportsPin from '../assets/board/pin-sports.svg'
import experiencesPin from '../assets/board/pin-experiences.svg'
import naturePin from '../assets/board/pin-nature.svg'
import artsPin from '../assets/board/pin-arts.svg'
import sportsIcon from '../assets/board/icon-sports.png'
import experiencesIcon from '../assets/board/icon-experiences.png'
import natureIcon from '../assets/board/icon-nature.png'
import artsIcon from '../assets/board/icon-arts.png'

// Icon for each activity type (values from ACTIVITY_TYPES in lib/events.js),
// from the Figma board. 64px PNGs, shown at 16–28px.
export const ICONS = {
  sports: sportsIcon,
  experiences: experiencesIcon,
  nature: natureIcon,
  arts: artsIcon,
}

// Map pin for each activity type, from the Figma event marker. Events without a
// type get the Experiences pin and no icon, like the marker's default.
const PINS = { sports: sportsPin, experiences: experiencesPin, nature: naturePin, arts: artsPin }
export const activityPin = (type) => PINS[type] || PINS.experiences

// Decorative: the label next to it says the same thing.
//   <Icon name="sports" size={16} />
export default function Icon({ name, size = 16, className = '' }) {
  if (!ICONS[name]) return null
  return (
    <img src={ICONS[name]} alt="" width={size} height={size} className={`icon ${className}`.trim()}
      style={{ '--icon-size': `${size}px` }} />
  )
}
