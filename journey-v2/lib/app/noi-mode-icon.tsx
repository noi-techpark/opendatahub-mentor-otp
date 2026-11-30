// SPDX-FileCopyrightText: 2025 NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import React from 'react'
// Mode icons of the design guidelines (_guidelines.pdf, "Mezzi"), used
// everywhere the app shows a mode: mode selector, results, itinerary, map.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
import TransportModeIcon from './icons/transport-mode-icon'

export default function NoiModeIcon({ mode, ...props }: { mode: string }) {
  if (!mode) return null
  return <TransportModeIcon mode={mode} {...props} />
}
