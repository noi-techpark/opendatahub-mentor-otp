// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Mezzi" > AEREO icon.
// Extracted from the vector paths of the design guidelines (_guidelines.pdf):
// white parts of the original are subtracted, so it is a single shape that
// takes the text colour (currentColor), e.g. green when the mode is selected.
const Airplane = ({ height = 24, width = 24, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 28 28"
  >
    <path d="M12.54 11.95L11.72 5.37C11.62 4.60 12.16 3.91 12.93 3.81L13.01 3.80L13.22 3.80C13.93 3.80 14.58 4.22 14.86 4.88L17.88 11.77L21.18 11.66C22.41 11.62 23.46 12.54 23.59 13.75L23.60 13.92L23.60 14C23.60 15.29 22.55 16.34 21.25 16.34L17.88 16.23L14.86 23.12C14.58 23.78 13.93 24.20 13.22 24.20L13.10 24.20C12.33 24.20 11.71 23.58 11.71 22.81C11.71 22.75 11.71 22.69 11.72 22.63L12.54 16.05L9.97 15.97L8.82 17.98C8.53 18.49 7.99 18.80 7.40 18.80C6.74 18.80 6.20 18.26 6.20 17.60L6.20 15.84L6.01 15.83C5.10 15.71 4.40 14.93 4.40 14C4.40 13.07 5.10 12.29 6.01 12.17L6.20 12.16L6.20 10.40C6.20 9.74 6.74 9.20 7.40 9.20C7.99 9.20 8.53 9.51 8.82 10.02L9.97 12.03ZM13.22 5L13.08 5C12.97 5.01 12.89 5.11 12.91 5.22L13.89 13.10L9.28 13.26L7.78 10.62C7.70 10.48 7.56 10.40 7.40 10.40L7.40 13.32L6.22 13.36C5.87 13.37 5.60 13.65 5.60 14C5.60 14.35 5.87 14.63 6.22 14.64L7.40 14.68L7.40 17.60L7.49 17.59C7.61 17.56 7.72 17.49 7.78 17.38L9.28 14.74L13.89 14.90L12.91 22.81C12.91 22.91 12.99 23 13.10 23L13.22 23C13.45 23 13.67 22.86 13.77 22.64L17.11 15L21.26 15.14C21.89 15.14 22.40 14.63 22.40 14L22.40 13.96C22.38 13.33 21.85 12.84 21.22 12.86L17.11 13L13.77 5.36C13.67 5.14 13.45 5 13.22 5Z" fill="currentColor" />
  </svg>
)

export default Airplane
