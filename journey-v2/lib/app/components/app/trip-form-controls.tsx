// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Plus } from '@styled-icons/fa-solid'
import { FormattedMessage, useIntl } from 'react-intl'
import React from 'react'
import { useDispatch, useSelector } from 'react-redux'

import * as formActions from '@otp-react-redux/lib/actions/form'
import { routingQuery } from '@otp-react-redux/lib/actions/api'
import { RoutingQueryCallResult } from '@otp-react-redux/lib/actions/api-constants'
import { hasValidLocation } from '@otp-react-redux/lib/util/state'
import TripModeControls from './trip-mode-controls'
import { ArrowSort } from '../../icons/nav'
import SingleVehicleToggle from './single-vehicle-toggle'
import TripCalendar from './trip-calendar'
import TripSortMenu from './trip-sort-menu'

export default function TripFormControls({ onPlanTripClick }: { onPlanTripClick: () => void }) {
  const intl = useIntl()
  const dispatch = useDispatch()

  const query = useSelector((state: any) => state.otp.currentQuery)
  const plan = () => {
    onPlanTripClick()
    const issues = ['from', 'to'].filter(key => !hasValidLocation(query, key))
      .map(key => intl.formatMessage({ id: key === 'from' ? 'components.BatchSettings.origin' : 'components.BatchSettings.destination' }))
    if (issues.length) {
      window.alert(intl.formatMessage({ id: 'components.BatchSettings.validationMessage' }, {
        issues: intl.formatList(issues, { type: 'conjunction' })
      }))
      return
    }
    dispatch(formActions.updateQueryTimeIfLeavingNow())
    if (dispatch(routingQuery()) === RoutingQueryCallResult.INVALID_MODE_SELECTION) {
      window.alert(intl.formatMessage({ id: 'components.BatchSettings.invalidModeSelection' }))
    }
  }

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
      <div className="trip-form-settings">
        <TripCalendar />
        <TripModeControls showAccessibility />
        <TripSortMenu />
        <SingleVehicleToggle />
      </div>
      <div className="trip-search-submit">
        <button id="plan-trip" onClick={plan} type="button">
          <FormattedMessage id="components.DesktopTrip.search" />
        </button>
      </div>
    </div>
  )
}
