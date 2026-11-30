// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Mezzi" > FUNIVIA/FUNICOLARE icon (one icon for both).
// Extracted from the vector paths of the design guidelines (_guidelines.pdf):
// white parts of the original are subtracted, so it is a single shape that
// takes the text colour (currentColor), e.g. green when the mode is selected.
const Funicular = ({ height = 24, width = 24, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 28 28"
  >
    <path d="M23.66 4.91C24.02 4.86 24.35 5.11 24.39 5.46C24.44 5.82 24.19 6.15 23.84 6.19L16.60 7.16L16.60 8.80C16.60 9.80 16.22 10.71 15.61 11.40L17.90 11.40C20.05 11.40 21.80 13.15 21.80 15.30L21.80 20.50C21.80 21.94 20.64 23.10 19.20 23.10L8.80 23.10C7.36 23.10 6.20 21.94 6.20 20.50L6.20 15.30C6.20 13.15 7.95 11.40 10.10 11.40L12.70 11.40C14.14 11.40 15.30 10.24 15.30 8.80L15.30 7.33L4.34 8.79C3.98 8.84 3.65 8.59 3.61 8.24C3.56 7.88 3.81 7.55 4.16 7.51L15.30 6.02L15.30 5.55C15.30 5.19 15.59 4.90 15.95 4.90C16.31 4.90 16.60 5.19 16.60 5.55L16.60 5.85ZM20.50 15.30C20.50 13.86 19.34 12.70 17.90 12.70L10.10 12.70C8.66 12.70 7.50 13.86 7.50 15.30L7.50 17.90L20.50 17.90ZM7.50 19.20L7.50 20.50C7.50 21.22 8.08 21.80 8.80 21.80L19.20 21.80C19.92 21.80 20.50 21.22 20.50 20.50L20.50 19.20Z" fill="currentColor" />
  </svg>
)

export default Funicular
