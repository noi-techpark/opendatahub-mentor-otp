// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import OptionDropdown from './option-dropdown'
// "Fastest route" icon of the Figma design, replacing fa-solid Award.
import { SearchSettings } from '../../icons/nav'
import React from 'react'
import { useIntl } from 'react-intl'
import { useDispatch, useSelector } from 'react-redux'

import { updateItineraryFilter } from '@otp-react-redux/lib/actions/narrative'
import type { AppReduxState } from '@otp-react-redux/lib/util/state-types'

import { tripSortOptions } from '../../util/itinerary-sort'

export default function TripSortMenu() {
  const intl = useIntl()
  const dispatch = useDispatch()
  const filter = useSelector((state: AppReduxState) => state.otp.filter)
  return (
    <OptionDropdown
      className="trip-form-sort"
      icon={<SearchSettings aria-hidden="true" />}
      label={intl.formatMessage({ id: 'components.DesktopTrip.routeOrder' })}
      onChange={(value) =>
        dispatch(
          updateItineraryFilter({
            ...filter,
            sort: { type: value, direction: 'ASC' }
          })
        )
      }
      options={tripSortOptions.map(({ value, messageId }) => ({
        value,
        label: intl.formatMessage({ id: messageId })
      }))}
      triggerClassName="trip-form-optimization"
      value={filter.sort.type}
    />
  )
}
