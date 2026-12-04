// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react'

// "Mezzi" > MONOPATTINO icon.
// Extracted from the vector paths of the design guidelines (_guidelines.pdf):
// white parts of the original are subtracted, so it is a single shape that
// takes the text colour (currentColor), e.g. green when the mode is selected.
const Scooter = ({ height = 24, width = 24, ...props }) => (
  <svg
    height={height}
    width={width}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
    viewBox="0 0 28 28"
  >
    <path d="M13.46 3.30L16.22 3.30C17.44 3.30 18.51 4.12 18.82 5.30L22.83 20.27C23.02 20.23 23.22 20.21 23.42 20.21C25.02 20.21 26.32 21.51 26.32 23.11C26.32 24.70 25.02 26 23.42 26C21.82 26 20.53 24.70 20.53 23.11C20.53 22.22 20.93 21.43 21.55 20.89L20.90 18.45L19.54 21.51C18.94 22.84 17.62 23.70 16.16 23.70L7.73 23.70C7.45 25.01 6.29 26 4.90 26C3.30 26 2 24.70 2 23.11C2 21.51 3.30 20.21 4.90 20.21C6.21 20.21 7.33 21.09 7.68 22.30L16.16 22.30C17.06 22.30 17.89 21.77 18.26 20.94L20.32 16.30L17.47 5.66C17.32 5.10 16.80 4.70 16.22 4.70L13.46 4.70C13.07 4.70 12.76 4.39 12.76 4C12.76 3.61 13.07 3.30 13.46 3.30ZM4.90 21.37C3.94 21.37 3.16 22.15 3.16 23.11C3.16 24.06 3.94 24.84 4.90 24.84C5.85 24.84 6.63 24.06 6.63 23.11C6.63 22.15 5.85 21.37 4.90 21.37ZM23.42 21.37C22.46 21.37 21.68 22.15 21.68 23.11C21.68 24.06 22.46 24.84 23.42 24.84C24.38 24.84 25.16 24.06 25.16 23.11C25.16 22.15 24.38 21.37 23.42 21.37Z" fill="currentColor" />
  </svg>
)

export default Scooter
