import React from 'react'

import { LocationFrom, LocationTo } from '../../icons/nav'

// Passed as LocationIconComponent to the origin/destination fields of the trip
// form (desktop and mobile), to show the icons of the Figma design instead of
// the otp-ui defaults (grey DotCircle, red MapMarkerAlt). Only those two fields
// use it: map markers and itinerary keep the otp-ui icons.
export default function LocationFieldIcon({ locationType }: { locationType: string }) {
  return locationType === 'from' ? <LocationFrom /> : <LocationTo />
}
