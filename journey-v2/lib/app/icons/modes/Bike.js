// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Mezzi" > BICI icon.
// Extracted from the vector paths of the design guidelines (_guidelines.pdf):
// white parts of the original are subtracted, so it is a single shape that
// takes the text colour (currentColor), e.g. green when the mode is selected.
const Bike = ({ height = 24, width = 24, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 28 28"
  >
    <path d="M14.70 4.80L17.50 4.80C17.83 4.80 18.12 5.04 18.19 5.36L20.04 14.61C20.12 14.60 20.21 14.60 20.30 14.60C23.01 14.60 25.20 16.79 25.20 19.50C25.20 22.21 23.01 24.40 20.30 24.40C17.59 24.40 15.40 22.21 15.40 19.50C15.40 17.37 16.76 15.55 18.66 14.88L18.15 12.33L12.59 19.74C12.47 22.34 10.33 24.40 7.70 24.40C4.99 24.40 2.80 22.21 2.80 19.50C2.80 16.79 4.99 14.60 7.70 14.60C7.74 14.60 7.77 14.60 7.81 14.60L8.40 11.04L8.40 9L6.30 9C5.91 9 5.60 8.69 5.60 8.30C5.60 7.91 5.91 7.60 6.30 7.60L9.10 7.60C9.49 7.60 9.80 7.91 9.80 8.30L9.80 10.40L17.77 10.40L16.93 6.20L14.70 6.20C14.31 6.20 14 5.89 14 5.50C14 5.11 14.31 4.80 14.70 4.80ZM18.94 16.27C17.68 16.80 16.80 18.05 16.80 19.50C16.80 21.43 18.37 23 20.30 23C22.23 23 23.80 21.43 23.80 19.50C23.80 17.57 22.24 16.01 20.31 16L20.99 19.36C21.06 19.74 20.82 20.11 20.44 20.19C20.06 20.26 19.69 20.02 19.61 19.64ZM9.19 14.83C10.63 15.29 11.78 16.39 12.30 17.80L16.80 11.80L9.69 11.80ZM4.20 19.50C4.20 21.43 5.77 23 7.70 23C9.39 23 10.81 21.80 11.13 20.20L7.70 20.20C7.49 20.20 7.30 20.11 7.17 19.95C7.03 19.80 6.98 19.59 7.01 19.38L7.57 16C5.70 16.07 4.20 17.61 4.20 19.50ZM8.53 18.80L11.13 18.80C10.89 17.62 10.06 16.65 8.95 16.23Z" fill="currentColor" />
  </svg>
)

export default Bike
