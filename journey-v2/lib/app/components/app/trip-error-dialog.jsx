// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import { createPortal } from 'react-dom'
import { Frown } from '@styled-icons/fa-regular'
import {
  resetForm,
  updateQueryTimeIfLeavingNow
} from '@otp-react-redux/lib/actions/form'
import { routingQuery } from '@otp-react-redux/lib/actions/api'
import { useDispatch } from 'react-redux'
import { useIntl } from 'react-intl'
import React, { useEffect, useRef, useState } from 'react'

export default function TripErrorDialog() {
  const [open, setOpen] = useState(true)
  const dialog = useRef(null)
  const dispatch = useDispatch()
  const intl = useIntl()
  const text = (key, defaultMessage) =>
    intl.formatMessage({ defaultMessage, id: `components.TripError.${key}` })

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement
    dialog.current?.querySelector('button')?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
      if (event.key !== 'Tab') return
      const buttons = dialog.current.querySelectorAll('button')
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className="trip-error-overlay">
      <div
        aria-describedby="trip-error-description"
        aria-labelledby="trip-error-title"
        aria-modal="true"
        className="trip-error-dialog"
        ref={dialog}
        role="dialog"
      >
        <button
          aria-label={text('close', 'Close')}
          className="trip-error-close"
          onClick={() => setOpen(false)}
          type="button"
        >
          ×
        </button>
        <Frown aria-hidden="true" className="trip-error-icon" size={38} />
        <h2 id="trip-error-title">{text('title', 'Something went wrong')}</h2>
        <p id="trip-error-description">
          {text(
            'description',
            "There may be an issue with a missed ride, or the option you selected is no longer available. We're sorry. Please go back and try again."
          )}
        </p>
        <div className="trip-error-actions">
          <button onClick={() => dispatch(resetForm(true))} type="button">
            {text('restart', 'Restart')}
          </button>
          <button
            onClick={() => {
              setOpen(false)
              dispatch(updateQueryTimeIfLeavingNow())
              dispatch(routingQuery())
            }}
            type="button"
          >
            {text('recalculate', 'Recalculate options')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
