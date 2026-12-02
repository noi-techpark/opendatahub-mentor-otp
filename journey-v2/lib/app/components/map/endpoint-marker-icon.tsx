// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Styled } from '@opentripplanner/endpoints-overlay'
import React from 'react'

// MapMarkerIcon for the trip endpoints on the map. The destination uses the
// design's black pin with a white outline (UI_desktop.pdf, results screen),
// traced from the PDF vectors, instead of otp-ui's red location-dot.
// otp-ui doesn't export its default icon, so the other endpoints (origin and
// intermediate stops) are rebuilt here with its own Styled parts, exactly as
// its DefaultMapMarkerIcon draws them.
export default function EndpointMarkerIcon({
  location,
  type
}: {
  location: { name?: string }
  type: string
}) {
  if (type === 'to') {
    return (
      <Styled.StackedIconContainer title={location.name}>
        {/* The marker is anchored at its centre: move it up by half its
            height so the pin's tip, not its middle, is on the destination. */}
        <svg
          aria-hidden
          height="26.44"
          style={{ display: 'block', transform: 'translateY(-50%)' }}
          viewBox="0 0 24.15 26.44"
          width="24.15"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M19.14 19.27L19.85 19.98L18.24 21.58L18.23 21.58L17.53 20.87L18.23 21.58L14.75 24.99L14.75 24.99C13.34 26.36 11.15 26.44 9.65 25.22L9.63 25.20L9.62 25.19L9.43 25.02L9.41 25.01L9.39 24.99L6.48 22.14L6.47 22.13L6.47 22.13L4.30 19.98L4.29 19.97L5.00 19.27L4.29 19.97C0.00 15.65 0.00 8.65 4.29 4.33C8.59 0.00 15.56 0.00 19.85 4.33C24.15 8.65 24.15 15.65 19.85 19.97L19.85 19.98ZM18.43 18.56L18.44 18.56C21.95 15.02 21.95 9.27 18.43 5.73C14.92 2.20 9.23 2.20 5.71 5.73C2.20 9.27 2.19 15.01 5.71 18.56L5.71 18.56L7.87 20.71L7.88 20.71L10.78 23.54L10.93 23.68C11.65 24.25 12.68 24.21 13.36 23.56L16.83 20.16L16.83 20.15L18.43 18.56ZM8.57 12.14C8.57 10.21 10.13 8.63 12.07 8.63C14.01 8.63 15.57 10.21 15.57 12.14C15.57 14.08 14.01 15.66 12.07 15.66C10.13 15.66 8.57 14.08 8.57 12.14ZM12.07 10.63C11.25 10.63 10.57 11.30 10.57 12.14C10.57 12.99 11.25 13.66 12.07 13.66C12.90 13.66 13.57 12.99 13.57 12.14C13.57 11.30 12.90 10.63 12.07 10.63Z"
            fill="#fff"
          />
          <path
            d="M19.14 19.27L17.53 20.87L14.05 24.27C13.01 25.29 11.39 25.35 10.28 24.44L10.09 24.27L7.18 21.42L5.00 19.27C1.10 15.34 1.10 8.96 5.00 5.03C8.91 1.10 15.24 1.10 19.14 5.03C23.05 8.96 23.05 15.34 19.14 19.27ZM14.57 12.14C14.57 10.75 13.45 9.63 12.07 9.63C10.69 9.63 9.57 10.75 9.57 12.14C9.57 13.53 10.69 14.66 12.07 14.66C13.45 14.66 14.57 13.53 14.57 12.14Z"
            fill="#000"
          />
        </svg>
      </Styled.StackedIconContainer>
    )
  }

  return (
    <Styled.StackedIconContainer title={location.name}>
      <Styled.StackedCircle size={20} />
      <Styled.StackedLocationIcon size={20} type={type} />
    </Styled.StackedIconContainer>
  )
}
