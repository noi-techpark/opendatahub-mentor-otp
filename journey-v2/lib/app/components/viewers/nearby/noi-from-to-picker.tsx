// SPDX-FileCopyrightText: 2024 Conveyal <support@conveyal.com>
//
// SPDX-License-Identifier: MIT

import { connect } from 'react-redux'
import { Place } from '@opentripplanner/types'
import { Styled as FromToStyled } from '@opentripplanner/from-to-location-picker'
import { FormattedMessage } from 'react-intl'
import React, { useCallback, useMemo } from 'react'
import { usePlanning } from '../../../context/planning-context'
import { LocationFrom, LocationTo } from '../../../icons/nav'

import { setLocation } from '@otp-react-redux/lib/actions/map'
import { setMainPanelContent } from '@otp-react-redux/lib/actions/ui'
import {
  clearLocation
} from '@otp-react-redux/lib/actions/form'
import { SetLocationHandler } from '@otp-react-redux/lib/components/util/types'
import { MapboxGeoJSONFeature } from 'react-map-gl'
import { setQueryParam } from '@otp-react-redux/lib/actions/form'
import { routingQuery } from '@otp-react-redux/lib/actions/api'

interface Props {
  query: any
  className?: string
  fromLabel?: string
  toLabel?: string
  place: Place | MapboxGeoJSONFeature
  setLocation: SetLocationHandler
  handlePlanTripClick: () => void
  routingQuery: () => void
  clearLocation: (arg: { locationType: 'from' | 'to' }) => void
  setMainPanelContent: (payload: any) => void
}

const NoiFromToPicker = ({
  className,
  fromLabel,
  toLabel,
  place,
  setLocation,
  handlePlanTripClick,
  query,
  routingQuery,
  clearLocation,
  setMainPanelContent
}: Props) => {
  const { setIsPlanning } = usePlanning()
  const location = useMemo(() => {
    // gtfsId is only present on transit stops. Include it as id/type so OTP
    // can route directly to/from the stop's own graph vertex, which matters
    // for stops with no OSM street coverage nearby (e.g. flight-only
    // airports).
    const gtfsId = place.gtfsId ?? place.properties?.gtfsId
    return {
      lat: place.lat ?? place.geometry.coordinates[1],
      lon: place.lon ?? place.geometry.coordinates[0],
      name: place.name ?? place.properties.name,
      properties: place.properties,
      ...(gtfsId && { id: gtfsId, type: 'stop' })
    }
  },
    [place]
  )
  return (
    <span className={className} role="group">
      {/* Same markup as otp-ui FromToLocationPicker (its own styled spans and
          buttons, so the existing CSS still applies), rebuilt here because it
          has no prop for the icons: the design uses the origin/destination
          icons of the trip form fields instead of otp-ui DotCircle/MapMarkerAlt. */}
      <FromToStyled.FromToPickerSpan>
        <FromToStyled.LocationPickerSpan>
          <LocationFrom aria-hidden height="0.9em" width="0.9em" />
          <FromToStyled.Button type="button" onClick={useCallback(() => {
          handlePlanTripClick && handlePlanTripClick()
          clearLocation({ locationType: 'from' })
          setIsPlanning(true)
          // Ensure we leave Nearby view and show the main planning panel.
          setMainPanelContent(null)
          setLocation({ location, locationType: 'from', reverseGeocode: false })
        }, [location, setLocation, clearLocation, setIsPlanning, setMainPanelContent])}>
            {fromLabel || <FormattedMessage id="otpUi.FromToLocationPicker.from" />}
          </FromToStyled.Button>
        </FromToStyled.LocationPickerSpan>
        <FromToStyled.LocationPickerSpan>
          <LocationTo aria-hidden height="0.9em" width="0.9em" />
          <FromToStyled.Button type="button" onClick={useCallback(() => {
          handlePlanTripClick && handlePlanTripClick()
          clearLocation({ locationType: 'to' })
          setIsPlanning(true)
          // Ensure we leave Nearby view and show the main planning panel.
          setMainPanelContent(null)
          setLocation({ location, locationType: 'to', reverseGeocode: false })
        }, [location, setLocation, clearLocation, setIsPlanning, setMainPanelContent])}>
            {toLabel || <FormattedMessage id="otpUi.FromToLocationPicker.to" />}
          </FromToStyled.Button>
        </FromToStyled.LocationPickerSpan>
      </FromToStyled.FromToPickerSpan>
    </span>
  )
}

const mapDispatchToProps = {
  setLocation,
  clearLocation,
  routingQuery,
  setMainPanelContent
}

const mapStateToProps = (state) => {
  return {
    query: state.otp.currentQuery
  }
}

export default connect(mapStateToProps, mapDispatchToProps)(NoiFromToPicker)
