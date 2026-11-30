// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Mezzi" > METROPOLITANA icon.
// Extracted from the vector paths of the design guidelines (_guidelines.pdf):
// white parts of the original are subtracted, so it is a single shape that
// takes the text colour (currentColor), e.g. green when the mode is selected.
const Subway = ({ height = 24, width = 24, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 28 28"
  >
    <path d="M5.60 8.20C5.60 6.21 7.21 4.60 9.20 4.60L18.80 4.60C20.79 4.60 22.40 6.21 22.40 8.20L22.40 17.80C22.40 19.66 20.99 21.19 19.18 21.38L22.04 22.65C22.35 22.79 22.48 23.14 22.35 23.44C22.21 23.75 21.86 23.88 21.56 23.75L16.27 21.40L11.73 21.40L6.44 23.75C6.14 23.88 5.79 23.75 5.65 23.44C5.52 23.14 5.65 22.79 5.96 22.65L8.82 21.38C7.01 21.19 5.60 19.66 5.60 17.80ZM6.80 8.20L6.80 14.20L21.20 14.20L21.20 8.20C21.20 6.87 20.13 5.80 18.80 5.80L9.20 5.80C7.87 5.80 6.80 6.87 6.80 8.20ZM16.41 20.20L18.80 20.20C20.13 20.20 21.20 19.13 21.20 17.80L21.20 15.40L6.80 15.40L6.80 17.80C6.80 19.13 7.87 20.20 9.20 20.20L11.59 20.20C11.59 20.20 11.60 20.20 11.61 20.20L16.39 20.20C16.40 20.20 16.40 20.20 16.41 20.20ZM12.20 7L15.80 7C16.13 7 16.40 7.27 16.40 7.60C16.40 7.93 16.13 8.20 15.80 8.20L12.20 8.20C11.87 8.20 11.60 7.93 11.60 7.60C11.60 7.27 11.87 7 12.20 7ZM11.60 17.80C11.60 18.46 11.06 19 10.40 19C9.74 19 9.20 18.46 9.20 17.80C9.20 17.14 9.74 16.60 10.40 16.60C11.06 16.60 11.60 17.14 11.60 17.80ZM17.60 19C16.94 19 16.40 18.46 16.40 17.80C16.40 17.14 16.94 16.60 17.60 16.60C18.26 16.60 18.80 17.14 18.80 17.80C18.80 18.46 18.26 19 17.60 19Z" fill="currentColor" />
  </svg>
)

export default Subway
