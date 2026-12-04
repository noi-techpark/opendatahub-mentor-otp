// SPDX-FileCopyrightText: 2024 Conveyal <support@conveyal.com>
//
// SPDX-License-Identifier: MIT

// Copy of otp-react-redux's mobile location search screen ("Imposta
// destinazione" / "Imposta partenza"), swapped in for the vendor one in
// craco.config.js. The only change is LocationIconComponent, so its field
// shows the trip form's origin/destination icons, not the otp-ui red pin.

import { connect } from 'react-redux'
import { injectIntl } from 'react-intl'
import {
  MenuItemLi,
  MenuItemList
} from '@opentripplanner/location-field/lib/styled'
import PropTypes from 'prop-types'
import React, { Component } from 'react'
import styled from 'styled-components'

import * as uiActions from '@otp-react-redux/lib/actions/ui'
import { MobileScreens } from '@otp-react-redux/lib/actions/ui-constants'
import LocationField from '@otp-react-redux/lib/components/form/connected-location-field'

import MobileContainer from '@otp-react-redux/lib/components/mobile/container'
import LocationFieldIcon from '../app/location-field-icon'
import MobileNavigationBar from './navigation-bar'

const MobileLocationField = styled(LocationField)`
  ${MenuItemList} {
    width: 100%;
  }
  ${MenuItemLi} {
    overflow: hidden;
    padding-left: 5px;
    padding-right: 5px;
    width: 100%;
  }
`

class MobileLocationSearch extends Component {
  static propTypes = {
    backScreen: PropTypes.number,
    intl: PropTypes.object,
    location: PropTypes.object,
    locationType: PropTypes.string,
    otherLocation: PropTypes.object,
    setMobileScreen: PropTypes.func
  }

  _locationSelected = () => {
    this.props.setMobileScreen(MobileScreens.SEARCH_FORM)
  }

  render() {
    const { backScreen, intl, location, locationType, otherLocation } =
      this.props
    const suppressNearby =
      otherLocation && otherLocation.category === 'CURRENT_LOCATION'

    return (
      <MobileContainer>
        <MobileNavigationBar
          backScreen={backScreen}
          headerText={
            locationType === 'to'
              ? intl.formatMessage({
                  id: 'components.LocationSearch.setDestination'
                })
              : intl.formatMessage({
                  id: 'components.LocationSearch.setOrigin'
                })
          }
          showBackButton
        />
        <main tabIndex={-1}>
          <div className="location-search mobile-padding">
            <MobileLocationField
              hideExistingValue
              inputPlaceholder={
                location
                  ? location.name
                  : intl.formatMessage({
                      id: 'components.LocationSearch.enterLocation'
                    })
              }
              isStatic
              LocationIconComponent={LocationFieldIcon}
              locationType={locationType}
              onLocationSelected={this._locationSelected}
              suppressNearby={suppressNearby}
            />
          </div>
        </main>
      </MobileContainer>
    )
  }
}

// connect to the redux store

const mapStateToProps = (state, ownProps) => {
  return {
    location: state.otp.currentQuery[ownProps.locationType],
    otherLocation:
      ownProps.type === 'from'
        ? state.otp.currentQuery.to
        : state.otp.currentQuery.from
  }
}

const mapDispatchToProps = {
  setMobileScreen: uiActions.setMobileScreen
}

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(injectIntl(MobileLocationSearch))
