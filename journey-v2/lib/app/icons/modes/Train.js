// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Mezzi" > TRENO icon.
// Extracted from the vector paths of the design guidelines (_guidelines.pdf):
// white parts of the original are subtracted, so it is a single shape that
// takes the text colour (currentColor), e.g. green when the mode is selected.
const Train = ({ height = 24, width = 24, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 28 28"
  >
    <path d="M8.65 4.46L19.42 4.46C21.21 4.46 22.65 5.91 22.65 7.69L22.65 18.46C22.65 20.25 21.21 21.69 19.42 21.69L19.25 21.69L22.05 26.82L21.58 27.08L21.10 27.33L20.08 25.46L7.87 25.46L6.78 27.35L5.84 26.81L8.80 21.69L8.65 21.69C6.87 21.69 5.42 20.25 5.42 18.46L5.42 7.69C5.42 5.91 6.87 4.46 8.65 4.46ZM8.65 5.54C7.46 5.54 6.50 6.50 6.50 7.69L6.50 13.62L21.58 13.62L21.58 7.69C21.58 6.50 20.61 5.54 19.42 5.54ZM6.50 14.69L6.50 18.46C6.50 19.65 7.46 20.62 8.65 20.62L19.42 20.62C20.61 20.62 21.58 19.65 21.58 18.46L21.58 14.69L6.50 14.69ZM18.91 23.31L9.11 23.31L8.49 24.38L19.50 24.38ZM18.03 21.69L10.04 21.69L9.73 22.23L18.32 22.23L18.03 21.69ZM10.81 17.38C10.81 17.98 10.33 18.46 9.73 18.46C9.14 18.46 8.65 17.98 8.65 17.38C8.65 16.79 9.14 16.31 9.73 16.31C10.33 16.31 10.81 16.79 10.81 17.38ZM19.42 17.38C19.42 17.98 18.94 18.46 18.35 18.46C17.75 18.46 17.27 17.98 17.27 17.38C17.27 16.79 17.75 16.31 18.35 16.31C18.94 16.31 19.42 16.79 19.42 17.38Z" fill="currentColor" />
  </svg>
)

export default Train
