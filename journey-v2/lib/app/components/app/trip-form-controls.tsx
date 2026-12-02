// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Plus } from '@styled-icons/fa-solid'
import { FormattedMessage, useIntl } from 'react-intl'
import React from 'react'
import { useDispatch } from 'react-redux'

import * as formActions from '@otp-react-redux/lib/actions/form'
import BatchSettings from '@otp-react-redux/lib/components/form/batch-settings'
import { ArrowSort } from '../../icons/nav'
import SingleVehicleToggle from './single-vehicle-toggle'
import TripCalendar from './trip-calendar'
import TripSortMenu from './trip-sort-menu'

export default function TripFormControls({ onPlanTripClick }: { onPlanTripClick: () => void }) {
  const intl = useIntl()
  const dispatch = useDispatch()

  return (
    <div className="trip-form-controls">
      <div className="trip-form-actions">
        {/* Own button instead of otp-react-redux SwitchButton: that one has a
            fixed icon (ExchangeAlt) and the vendor code must not be changed,
            while the design uses the Fluent arrow_sort icon. Same action and
            same translation keys. */}
        <button
          type="button"
          className="switch-button"
          onClick={() => dispatch(formActions.switchLocations())}
          title={intl.formatMessage({ id: 'components.SwitchButton.switchLocations' })}
        >
          <ArrowSort aria-hidden />
          <FormattedMessage id="components.SwitchButton.defaultContent" />
        </button>
        <button type="button" className="trip-form-control" disabled>
          <Plus size={12} aria-hidden />
          <FormattedMessage id="components.DesktopTrip.addStop" />
        </button>
      </div>
      <div
        className="trip-form-settings"
        style={{
          '--trip-form-search-label': JSON.stringify(
            intl.formatMessage({ id: 'components.DesktopTrip.search' })
          )
        } as React.CSSProperties}
      >
        <TripCalendar />
        <div className="trip-form-batch">
          <BatchSettings onPlanTripClick={onPlanTripClick} />
        </div>
        <TripSortMenu />
        <SingleVehicleToggle />
      </div>
    </div>
  )
}
