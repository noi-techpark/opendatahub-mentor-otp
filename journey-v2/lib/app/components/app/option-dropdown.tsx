// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  autoUpdate,
  FloatingFocusManager,
  FloatingPortal,
  offset,
  shift,
  size,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole
} from '@floating-ui/react'
import { ChevronDown, ChevronUp } from '@styled-icons/fa-solid'
import React, { ReactNode, useState } from 'react'

type Option<T> = { value: T; label: string }

export default function OptionDropdown<T extends string | number>({
  label,
  value,
  valueLabel,
  options,
  icon,
  iconOnly = false,
  onChange,
  className,
  triggerClassName
}: {
  label: string
  value?: T
  valueLabel?: string
  options: Option<T>[]
  icon: ReactNode
  iconOnly?: boolean
  onChange: (value: T) => void
  className?: string
  triggerClassName: string
}) {
  const [open, setOpen] = useState(false)
  const { context, refs, strategy, x, y } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: iconOnly ? 'bottom-end' : 'bottom-start',
    strategy: 'fixed',
    whileElementsMounted: (reference, floating, update) =>
      autoUpdate(reference, floating, update, {
        elementResize: typeof ResizeObserver !== 'undefined'
      }),
    middleware: [
      offset(2),
      shift({ padding: 8, crossAxis: true }),
      size({
        padding: 8,
        apply({ elements, rects, availableWidth }) {
          const width = iconOnly
            ? Math.max(160, rects.reference.width)
            : rects.reference.width
          elements.floating.style.width = `${Math.min(width, availableWidth)}px`
        }
      })
    ]
  })
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context),
    useRole(context, { role: 'dialog' })
  ])
  const Chevron = open ? ChevronUp : ChevronDown
  const selectedLabel =
    valueLabel ??
    options.find((option) => option.value === value)?.label ??
    label

  return (
    <div className={className}>
      <button
        type="button"
        className={triggerClassName}
        aria-label={`${label}: ${selectedLabel}`}
        ref={refs.setReference}
        {...getReferenceProps()}
      >
        {icon}
        {!iconOnly && (
          <>
            <span>{selectedLabel}</span>
            <Chevron size={16} aria-hidden="true" />
          </>
        )}
      </button>
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} initialFocus={0}>
            <div
              ref={refs.setFloating}
              className="trip-sort-options"
              style={{ position: strategy, left: x ?? 0, top: y ?? 0 }}
              aria-label={label}
              {...getFloatingProps()}
            >
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={option.value === value}
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </div>
  )
}
