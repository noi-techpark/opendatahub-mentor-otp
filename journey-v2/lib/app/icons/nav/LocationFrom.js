// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// Origin icon of the trip form in "Journey Planner - Open Data Hub.fig": the
// ring of Fluent "radio_button_20_regular" (microsoft/fluentui-system-icons,
// MIT) with a small filled dot in the middle, sized to match the design (the
// Fluent "record" icon has a much bigger dot). It takes the text colour
// (currentColor).
const LocationFrom = ({ height = 22, width = 22, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 20 20"
  >
    <path d="M10 3C6.13401 3 3 6.13401 3 10C3 13.866 6.13401 17 10 17C13.866 17 17 13.866 17 10C17 6.13401 13.866 3 10 3ZM2 10C2 5.58172 5.58172 2 10 2C14.4183 2 18 5.58172 18 10C18 14.4183 14.4183 18 10 18C5.58172 18 2 14.4183 2 10Z" fill="currentColor" />
    <circle cx="10" cy="10" r="2" fill="currentColor" />
  </svg>
)

export default LocationFrom
