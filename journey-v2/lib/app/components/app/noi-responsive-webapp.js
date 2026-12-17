// SPDX-FileCopyrightText: 2024 Conveyal <support@conveyal.com>
//
// SPDX-License-Identifier: MIT

// TODO: Remove this eslint exception when implementing TypeScript.
/* eslint-disable react/prop-types */
import { Auth0Provider } from '@auth0/auth0-react'
import { connect } from 'react-redux'
import { ConnectedRouter } from 'connected-react-router'
import { createHashHistory } from 'history'
import { getFitBoundsPadding } from '@opentripplanner/base-map/lib/util'
import { injectIntl, IntlProvider } from 'react-intl'
import { MapProvider } from 'react-map-gl'
import { QueryParamProvider } from 'use-query-params'
import { ReactRouter5Adapter } from 'use-query-params/adapters/react-router-5'
import { Redirect, Route, Switch, withRouter } from 'react-router'
import { Toaster } from 'react-hot-toast'
import coreUtils from '@opentripplanner/core-utils'
import isEqual from 'lodash.isequal'
import PropTypes from 'prop-types'
import qs from 'qs'
import React, { Component } from 'react'
import { PlanningProvider } from '../../context/planning-context'

import * as authActions from '@otp-react-redux/lib/actions/auth'
import * as callTakerActions from '@otp-react-redux/lib/actions/call-taker'
import * as formActions from '@otp-react-redux/lib/actions/form'
import * as locationActions from '@otp-react-redux/lib/actions/location'
import * as mapActions from '@otp-react-redux/lib/actions/map'
import * as uiActions from '@otp-react-redux/lib/actions/ui'
import { AUTH0_AUDIENCE, AUTH0_SCOPE } from '@otp-react-redux/lib/util/constants'
import { ComponentContext } from '@otp-react-redux/lib/util/contexts'
import { getActiveItinerary } from '@otp-react-redux/lib/util/state'
import { getAuth0Config } from '@otp-react-redux/lib/util/auth'
import { getDefaultLocale } from '@otp-react-redux/lib/util/i18n'
import BeforeSignInScreen from '@otp-react-redux/lib/components/user/before-signin-screen'
import Map from '../map/map'
import MobileMain from '@otp-react-redux/lib/components/mobile/main'
import MobileContainer from '@otp-react-redux/lib/components/mobile/container'
import DesktopStopViewer from '../viewers/desktop-stop-viewer'
import printRoutes from '@otp-react-redux/lib/util/webapp-print-routes'
import webAppRoutes from '@otp-react-redux/lib/util/webapp-routes'
import withLoggedInUserSupport from '@otp-react-redux/lib/components/user/with-logged-in-user-support'
import withMap from '@otp-react-redux/lib/components/map/with-map'

import PopupWrapper from '@otp-react-redux/lib/components/app/popup'
import SessionTimeout from '@otp-react-redux/lib/components/app/session-timeout'

import PlanningObserver from './planning-observer'
import { MobileMapSettingsProvider } from '../map/mobile-map-settings'
import NearbyScreen from '../mobile/nearby-screen'
import { TripResultsMapSummary } from './trip-search-results'
import ViewSwitcher from './view-switcher'
import {
  MainPanelContent,
  MobileScreens
} from '@otp-react-redux/lib/actions/ui-constants'
import OnboardingFlow from '../onboarding/OnboardingFlow'
import AppMenu from './app-menu'
import logo from '../../../../branding/opendatahub/map-logo.svg'
import { technicalCookiesKey } from '../../context/journey-preferences-context'

const { isMobile } = coreUtils.ui

const routes = [...webAppRoutes, ...printRoutes]
const onboardingCompletedKey = 'onboardingCompleted'
const onboardingLocationAllowedKey = 'onboardingLocationAllowed'

class NoiResponsiveWebapp extends Component {
  static propTypes = {
    query: PropTypes.object
  }

  static contextType = ComponentContext

  /** Lifecycle methods **/

  /* eslint-disable-next-line complexity */
  componentDidUpdate(prevProps) {
    const {
      activeSearchId,
      autoFly,
      currentPosition,
      formChanged,
      intl,
      location,
      mainPanelContent,
      map,
      matchContentToUrl,
      query,
      setLocationToCurrent,
      setMapCenter
    } = this.props
    const urlParams = coreUtils.query.getUrlParams()
    const newSearchId = urlParams.ui_activeSearch
    // Determine if trip is being replanned by checking the active search ID
    // against the ID found in the URL params. If they are different, a new one
    // has been routed to (see handleBackButtonPress) and there is no need to
    // trigger a form change because necessarily the query will be different
    // from the previous query.
    const replanningTrip =
      newSearchId && activeSearchId && newSearchId !== activeSearchId
    if (!isEqual(prevProps.query, query) && !replanningTrip) {
      // Trigger on form change action if previous query is different from
      // current one AND trip is not being replanned already. This will
      // determine whether a search needs to be made, the mobile view needs
      // updating, etc.
      console.debug('form changed', prevProps.query, query);
      formChanged(prevProps.query, query)
    }

    // check if device position changed (typically only set once, on initial page load)
    if (currentPosition !== prevProps.currentPosition) {
      if (currentPosition.error || !currentPosition.coords) return
      const pt = {
        lat: currentPosition.coords.latitude,
        lon: currentPosition.coords.longitude
      }

      // if in mobile mode and from field is not set, use current location as from and recenter map
      if (isMobile() && query.from === null) {
        setLocationToCurrent({ locationType: 'from' }, intl)
        setMapCenter(map, pt)
      }
    } else if (mainPanelContent === null && autoFly !== false) {
      if (query.from && query.to) {
        map?.fitBounds([query.from, query.to], {
          duration: 600,
          padding: getFitBoundsPadding(map, 0.2)
        })
      } else if (query.from && !query.to) {
        setMapCenter(map, query.from)
      } else if (query.to && !query.from) {
        setMapCenter(map, query.to)
      }
    }

    // If the path changes (e.g., via a back button press) check whether the
    // main content needs to switch between, for example, a viewer and a search.
    if (!isEqual(location.pathname, prevProps.location.pathname)) {
      matchContentToUrl(map, location)
    }

    // Check for change between ITINERARY and PROFILE routingTypes
    // TODO: restore this for profile mode
    /* if (query.routingType !== nextProps.query.routingType) {
      let queryModes = nextProps.query.mode.split(',')
      // If we are entering 'ITINERARY' mode, ensure that one and only one access mode is selected
      if (nextProps.query.routingType === 'ITINERARY') {
        queryModes = ensureSingleAccessMode(queryModes)
        this.props.setQueryParam({ mode: queryModes.join(',') })
      }
      // If we are entering 'PROFILE' mode, ensure that CAR_HAIL is not selected
      // TODO: make this more generic, i.e. introduce concept of mode->routingType permissions
      if (nextProps.query.routingType === 'ITINERARY') {
        queryModes = queryModes.filter(mode => mode !== 'CAR_HAIL')
        this.props.setQueryParam({ mode: queryModes.join(',') })
      }
    } */
  }

  componentDidMount() {
    const {
      handleBackButtonPress,
      initializeModules,
      intl,
      location,
      map,
      matchContentToUrl,
      parseUrlQueryString,
      receivedPositionResponse
    } = this.props
    // Add on back button press behavior.
    window.addEventListener('popstate', handleBackButtonPress)

    // If a URL is detected without hash routing (e.g., http://localhost:9966?sessionId=test),
    // window.location.search will have a value. In this case, we need to redirect to the URL root with the
    // search reconstructed for use with the hash router.
    // Exception: Do not redirect after auth0 login, which sets the URL in the form
    // http://localhost:9966/?code=xxxxxxx&state=yyyyyyyyy that we want to preserve.
    const search = window.location.search
    if (search) {
      const searchParams = qs.parse(search, { ignoreQueryPrefix: true })
      if (!(searchParams.code && searchParams.state)) {
        window.location.href = `${window.location.origin}/#/${search}`
        return
      }
    }

    if (
      isMobile() &&
      navigator.geolocation &&
      window.localStorage.getItem(onboardingLocationAllowedKey) === 'true'
    ) {
      this.locationWatch = navigator.geolocation.watchPosition(
        // On success
        (position) => {
          // This object cloning is required to be allowed to read the position info twice
          // on webkit browsers.
          // See https://github.com/opentripplanner/otp-react-redux/pull/697 for details
          receivedPositionResponse({ position: { ...position } })
        },
        // On error
        (error) => {
          console.debug('error in watchPosition', error)
        },
        // Options
        { enableHighAccuracy: true }
      )
    }
    // Handle routing to a specific part of the app (e.g. stop viewer) on page
    // load. (This happens prior to routing request in case special routerId is
    // set from URL.)
    matchContentToUrl(map, location)
    if (location && location.search) {
      // Set search params and plan trip if routing enabled and a query exists
      // in the URL.
      parseUrlQueryString()
    }
    // Initialize call taker/field trip modules (check for valid auth session).
    initializeModules(intl)
  }

  componentWillUnmount() {
    // Remove on back button press listener.
    window.removeEventListener('popstate', this.props.handleBackButtonPress)
    if (this.locationWatch != null) navigator.geolocation.clearWatch(this.locationWatch)
  }

  _hidePopup = () => {
    const { setPopupContent } = this?.props
    if (setPopupContent) setPopupContent(null)
  }

  renderDesktopView = (nearbyPanel, nearbyMapContent) => {
    const { isViewingStop, mainPanelContent, popupContent, sessionTimeoutSeconds } = this.props
    const { MainControls, MainPanel, MapWindows } = this.context

    return (
      <PlanningProvider>
        <div className="otp desktop-planner">
          <PopupWrapper content={popupContent} hideModal={this._hidePopup} />
          <PlanningObserver />
          {/* The burger sits over the map's top right corner (see
              .desktop-app-menu), but stays first in the DOM so its "skip
              navigation" button is still the first thing keyboard users reach. */}
          <div className="desktop-app-menu">
            <AppMenu />
          </div>
          <div className="desktop-planner__sidebar">
            <header className="desktop-planner__header">
              <img src={logo} width="161" height="42" alt="Journey Planner - Open Data Hub" />
            </header>
            <ViewSwitcher />
            <main tabIndex={-1}>
              {nearbyPanel || <MainPanel />}
            </main>
          </div>
          <div className="desktop-planner__map">
            {MainControls && <MainControls />}
            {MapWindows && <MapWindows />}
            <MobileMapSettingsProvider desktop>
              <Map mapContent={nearbyMapContent} />
            </MobileMapSettingsProvider>
            {!mainPanelContent && !isViewingStop && <TripResultsMapSummary />}
          </div>
          {sessionTimeoutSeconds && <SessionTimeout />}
        </div>
      </PlanningProvider>
    )
  }

  renderMobileView = () => {
    const { isViewingStop, mainPanelContent, mobileScreen, popupContent } =
      this.props

    // The Figma shows the TRIP / NEARBY bar only on the screens that have the
    // bottom panel: welcome, search form and nearby view. It is rendered here,
    // once, because the nearby view comes from the vendor and can't hold it.
    const showViewSwitcher =
      mainPanelContent === MainPanelContent.NEARBY_VIEW ||
      (mainPanelContent === null &&
        !isViewingStop &&
        (mobileScreen === MobileScreens.WELCOME_SCREEN ||
          mobileScreen === MobileScreens.SEARCH_FORM))

    return (
      <PlanningProvider>
        <>
          <PopupWrapper content={popupContent} hideModal={this._hidePopup} />
          <PlanningObserver />
          <MobileMapSettingsProvider>
            {mainPanelContent === MainPanelContent.NEARBY_VIEW ? (
              <NearbyScreen />
            ) : isViewingStop &&
              (mainPanelContent == null ||
                mainPanelContent === MainPanelContent.STOP_VIEWER) ? (
              <MobileContainer>
                {/* No navigation bar on this screen, and the burger lives in
                    it elsewhere: render it here so the menu stays reachable. */}
                <AppMenu />
                <main className="mobile-stop-screen">
                  <DesktopStopViewer />
                </main>
              </MobileContainer>
            ) : (
              <MobileMain />
            )}
          </MobileMapSettingsProvider>
          {showViewSwitcher && (
            <div className="mobile-view-switcher">
              <ViewSwitcher />
            </div>
          )}
        </>
      </PlanningProvider>
    )
  }

  render() {
    if (isMobile()) return this.renderMobileView()
    if (this.props.mainPanelContent === MainPanelContent.NEARBY_VIEW) {
      return <NearbyScreen renderDesktop={this.renderDesktopView} />
    }
    return this.renderDesktopView()
  }
}

// connect to the redux store

const mapStateToProps = (state) => {
  return {
    activeItinerary: getActiveItinerary(state),
    activeSearchId: state.otp.activeSearchId,
    currentPosition: state.otp.location.currentPosition,
    locale: state.otp.ui.locale,
    mainPanelContent: state.otp.ui.mainPanelContent,
    isViewingStop: !!state.otp.ui.viewedStop,
    mobileScreen: state.otp.ui.mobileScreen,
    modeGroups: state.otp.config.modeGroups,
    popupContent: state.otp.ui.popup,
    query: state.otp.currentQuery,
    searches: state.otp.searches,
    sessionTimeoutSeconds: state.otp.config.sessionTimeoutSeconds
  }
}

const mapDispatchToProps = {
  formChanged: formActions.formChanged,
  handleBackButtonPress: uiActions.handleBackButtonPress,
  initializeModules: callTakerActions.initializeModules,
  matchContentToUrl: uiActions.matchContentToUrl,
  parseUrlQueryString: formActions.parseUrlQueryString,
  receivedPositionResponse: locationActions.receivedPositionResponse,
  setLocationToCurrent: mapActions.setLocationToCurrent,
  setMapCenter: mapActions.setMapCenter,
  setPopupContent: uiActions.setPopupContent
}

const history = createHashHistory()

const WebappWithRouter = withRouter(
  withLoggedInUserSupport(
    withMap(
      injectIntl(connect(mapStateToProps, mapDispatchToProps)(NoiResponsiveWebapp))
    )
  )
)

/**
 * The routing component for the application.
 * This is the top-most "standard" component,
 * and we initialize the Auth0Provider here
 * so that Auth0 services are available everywhere.
 */
class RouterWrapperWithAuth0 extends Component {
  constructor(props) {
    super(props)
    this._initializeOrUpdateLocale(props)
  }

  componentDidUpdate(prevProps) {
    this._initializeOrUpdateLocale(this.props, prevProps)
  }

  /**
   * On component initialization, or if the URL locale parameter
   * changes or is initially blank, (e.g., user modifies anything after ?, e.g. locale)
   * update the corresponding redux state.
   * @param {*} props The current props for the component
   * @param {*} prevProps Optional previous props, if available.
   */
  _initializeOrUpdateLocale(props, prevProps) {
    const urlParams = coreUtils.query.getUrlParams()
    const { locale: newLocale } = urlParams

    if (
      !prevProps ||
      (!newLocale && !prevProps.locale) ||
      (newLocale && newLocale !== prevProps.locale)
    ) {
      props.setLocale(newLocale)
    }
  }

  render() {
    const {
      auth0Config,
      components,
      defaultLocale,
      homeTimezone,
      locale,
      localizedMessages,
      popupContent,
      processSignIn,
      routerConfig,
      setPopupContent,
      showAccessTokenError,
      showLoginError
    } = this.props

    // Don't render anything until the locale/localized messages have been initialized.
    const router = localizedMessages && (
      <ComponentContext.Provider value={components}>
        <Toaster />
        <MapProvider>
          <IntlProvider
            defaultLocale={defaultLocale}
            locale={locale || defaultLocale}
            messages={localizedMessages}
            timeZone={homeTimezone}
          >
            <ConnectedRouter
              basename={routerConfig && routerConfig.basename}
              history={history}
            >
              <QueryParamProvider adapter={ReactRouter5Adapter}>
                <Switch>
                  {/* Route viewer is disabled */}
                  <Redirect from="/route" to="/" />
                  <Route
                    exact
                    path="/"
                    render={({ location }) =>
                      window.localStorage.getItem(onboardingCompletedKey) === 'true'
                        ? <WebappWithRouter {...this.props} />
                        : <Redirect to={{ pathname: '/onboarding', search: location.search }} />
                    }
                  />
                  {routes.map((props, index) => {
                    const {
                      getContextComponent,
                      shouldRenderWebApp,
                      ...routerProps
                    } = props

                    return (
                      <Route
                        component={
                          getContextComponent
                            ? getContextComponent(components)
                            : undefined
                        }
                        key={index}
                        render={
                          shouldRenderWebApp
                            ? () => <WebappWithRouter {...this.props} />
                            : undefined
                        }
                        {...routerProps}
                      />
                    )
                  })}
                  <Route
                    exact
                    path="/onboarding"
                    render={({ history, location }) => (
                      <OnboardingFlow
                        onLanguageConfirm={this.props.setLocale}
                        onPosition={(position) => this.props.receivedPositionResponse({ position })}
                        onComplete={(locationAllowed, technicalCookiesAllowed) => {
                          window.localStorage.setItem(technicalCookiesKey, String(technicalCookiesAllowed))
                          window.localStorage.setItem(onboardingLocationAllowedKey, String(locationAllowed))
                          window.localStorage.setItem(onboardingCompletedKey, 'true')
                          history.replace({ pathname: '/', search: location.search })
                        }}
                        renderMap={() => (
                          <>
                            <PopupWrapper
                              content={popupContent}
                              hideModal={() => setPopupContent(null)}
                            />
                            <AppMenu stayOnCurrentMap />
                            <components.Map />
                          </>
                        )}
                      />
                    )}
                  />
                  {/* For any other route, simply return the web app. */}
                  <Route render={() => <WebappWithRouter {...this.props} />} />
                </Switch>
              </QueryParamProvider>
            </ConnectedRouter>
          </IntlProvider>
        </MapProvider>
      </ComponentContext.Provider>
    )

    return auth0Config ? (
      <Auth0Provider
        audience={AUTH0_AUDIENCE}
        // Prevents having to log-in again on page reload
        cacheLocation="localstorage"
        clientId={auth0Config.clientId}
        domain={auth0Config.domain}
        onAccessTokenError={showAccessTokenError}
        onLoginError={showLoginError}
        onRedirectCallback={processSignIn}
        onRedirecting={BeforeSignInScreen}
        redirectUri={window.location.origin}
        scope={AUTH0_SCOPE}
      >
        {router}
      </Auth0Provider>
    ) : (
      router
    )
  }
}

const mapStateToWrapperProps = (state) => {
  const { homeTimezone, map, persistence, reactRouter } = state.otp.config
  return {
    auth0Config: getAuth0Config(persistence),
    autoFly: map.autoFlyOnTripFormUpdate,
    defaultLocale: getDefaultLocale(state.otp.config, state.user.loggedInUser),
    homeTimezone,
    locale: state.otp.ui.locale,
    localizedMessages: state.otp.ui.localizedMessages,
    popupContent: state.otp.ui.popup,
    routerConfig: reactRouter
  }
}

const mapWrapperDispatchToProps = {
  processSignIn: authActions.processSignIn,
  receivedPositionResponse: locationActions.receivedPositionResponse,
  setLocale: uiActions.setLocale,
  setPopupContent: uiActions.setPopupContent,
  showAccessTokenError: authActions.showAccessTokenError,
  showLoginError: authActions.showLoginError
}

export default connect(
  mapStateToWrapperProps,
  mapWrapperDispatchToProps
)(RouterWrapperWithAuth0)
