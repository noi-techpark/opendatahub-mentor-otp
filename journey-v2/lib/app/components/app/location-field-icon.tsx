// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import React from 'react'

import { LocationFrom, LocationTo } from '../../icons/nav'

// Passed as LocationIconComponent to the origin/destination fields of the trip
// form (desktop and mobile), to show the icons of the Figma design instead of
// the otp-ui defaults (grey DotCircle, red MapMarkerAlt). Also used by the
// mobile welcome screen's destination field. Map markers and itinerary keep
// the otp-ui icons.
export default function LocationFieldIcon({ locationType }: { locationType: string }) {
  return locationType === 'from' ? <LocationFrom /> : <LocationTo />
}
