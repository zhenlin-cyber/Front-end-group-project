import { Card, InfoRow, MediaFrame, Tile } from './ui'

// Map + place name/address in one card. Used on event details and create event.
//   <LocationCard map={<iframe … />} title="Berkeley Bowl" subtitle="1234 Market St" />
// `children` render below the place info (e.g. a search field on the create page).
// `icon` fills the tile next to the place name (empty grey tile by default);
// `tileSize` sets that tile's size.
export default function LocationCard({ map, title, subtitle, icon, tileSize = 36, className = '', children }) {
  return (
    <Card className={`location-card ${className}`.trim()}>
      <MediaFrame className="location-card__map">{map}</MediaFrame>
      <InfoRow
        className="location-card__place"
        leading={<Tile size={tileSize} aria-hidden="true">{icon}</Tile>}
        title={title}
        subtitle={subtitle}
      />
      {children}
    </Card>
  )
}
