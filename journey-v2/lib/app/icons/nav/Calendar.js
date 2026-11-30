// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Icon/Calendar" of "Journey Planner - Open Data Hub.fig". It is a custom
// component there, not a Fluent icon, so it is redrawn here from the design
// (two rings, header line, 3x2 dots) on the same 20x20 grid and 1px stroke of
// the Fluent icons next to it. It takes the text colour (currentColor).
const Calendar = ({ height = 22, width = 22, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 20 20"
  >
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      <rect x="2.5" y="4.5" width="15" height="13" rx="1.5" />
      <path d="M2.5 8.5H17.5M6.5 2.5V6.5M13.5 2.5V6.5" />
    </g>
    <g fill="currentColor">
      <circle cx="6" cy="11.5" r="0.75" />
      <circle cx="10" cy="11.5" r="0.75" />
      <circle cx="14" cy="11.5" r="0.75" />
      <circle cx="6" cy="14.5" r="0.75" />
      <circle cx="10" cy="14.5" r="0.75" />
      <circle cx="14" cy="14.5" r="0.75" />
    </g>
  </svg>
)

export default Calendar
