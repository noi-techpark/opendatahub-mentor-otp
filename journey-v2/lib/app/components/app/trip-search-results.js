// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import coreUtils from '@opentripplanner/core-utils'
import { SortAmountDown, Taxi } from '@styled-icons/fa-solid'
import { useIntl } from 'react-intl'
import { useDispatch, useSelector } from 'react-redux'
import React, { useEffect, useState } from 'react'

import {
  clearActiveSearch,
  resetForm,
  updateQueryTimeIfLeavingNow
} from '@otp-react-redux/lib/actions/form'
import {
  setActiveItinerary,
  setActiveLeg
} from '@otp-react-redux/lib/actions/narrative'
import {
  setMobileScreen,
  showMobileSearchScreen
} from '@otp-react-redux/lib/actions/ui'
import { MobileScreens } from '@otp-react-redux/lib/actions/ui-constants'
import FormattedDuration from '@otp-react-redux/lib/components/util/formatted-duration'
import {
  getActiveItineraries,
  getActiveItinerary,
  getActiveSearch,
  sortItineraries
} from '@otp-react-redux/lib/util/state'

import { routingQuery } from '@otp-react-redux/lib/actions/api'
import { RoutingQueryCallResult } from '@otp-react-redux/lib/actions/api-constants'
import TripCalendar from './trip-calendar'
import OptionDropdown from './option-dropdown'
import TripModeControls from './trip-mode-controls'
import TransportModeIcon from '../../icons/transport-mode-icon'
import metricIcons from '../../icons/trip-metrics.json'
import NextFlightSuggestion from './next-flight-suggestion'
import TripDetail, { getTripOptionKey } from './trip-detail'

const messages = {
  arrival: 'Arrival {time}',
  back: 'Back to search',
  calories: '{count} kcal',
  carbon: 'CO₂ {count} kg',
  departure: 'Departure {time}',
  details: 'Detailed view',
  duration: 'Travel time',
  edit: 'Edit trip',
  leaveNow: 'Leave now',
  modeCar: 'Car',
  modeTaxi: 'Taxi',
  modes: 'Filter by transport',
  options: 'Trip options',
  sort: 'Sort routes',
  sortArrival: 'Arrival time',
  sortBest: 'Recommended',
  sortDeparture: 'Departure time',
  sortDuration: 'Travel time',
  stops: '{count, plural, one {# stop} other {# stops}}',
  verify: 'Verify this option'
}

const sortLabels = {
  BEST: 'sortBest',
  DEPARTURETIME: 'sortDeparture',
  ARRIVALTIME: 'sortArrival',
  DURATION: 'sortDuration'
}

// Leg modes whose mode-selector label would be wrong here: "car" there means
// car rental, while a car leg in a result is any car; "taxi" has no label there.
const modeLabels = {
  car: 'modeCar',
  taxi: 'modeTaxi'
}

function formatResult(intl, name, values) {
  return intl.formatMessage(
    {
      defaultMessage: messages[name],
      id: `components.TripSearchResults.${name}`
    },
    values
  )
}

function getMode(leg) {
  if (leg.rideHailing || leg.mode === 'TAXI' || leg.mode === 'CAR_HAIL')
    return 'taxi'
  return leg.mode?.toLowerCase()
}

function getMainMode(itinerary) {
  const mainLeg = itinerary.legs.reduce((longest, leg) => {
    if (!longest || (leg.duration || 0) > (longest.duration || 0)) return leg
    return longest
  }, null)
  return getMode(mainLeg || {})
}

function getModes(itinerary) {
  const modes = [...new Set(itinerary.legs.map(getMode).filter(Boolean))]
  return modes.length > 1 ? modes.filter((mode) => mode !== 'walk') : modes
}

function ModeIcon({ mode }) {
  return mode === 'taxi' ? (
    <Taxi aria-hidden="true" size={20} />
  ) : (
    <TransportModeIcon aria-hidden="true" height={20} mode={mode} width={20} />
  )
}

function MetricIcon({ name }) {
  return (
    <svg aria-hidden="true" height="13" viewBox="0 0 13 13" width="13">
      <path d={metricIcons[name]} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

function formatCarbon(intl, itinerary, config) {
  const emissions = coreUtils.itinerary.calculateEmissions(
    itinerary,
    config?.carbonIntensity,
    'kilogram'
  )
  return formatResult(intl, 'carbon', {
    count: intl.formatNumber(emissions, { maximumFractionDigits: 1 })
  })
}

export function TripResultsMapSummary() {
  const intl = useIntl()
  const search = useSelector(getActiveSearch)
  const itinerary = useSelector(getActiveItinerary)
  const config = useSelector((state) => state.otp.config.co2)
  if (!itinerary || search?.pending > 0) return null

  return (
    <div className="trip-results-map-summary">
      <ModeIcon mode={getMainMode(itinerary)} />
      <span>
        {formatResult(intl, 'duration')}{' '}
        <FormattedDuration
          duration={itinerary.duration}
          includeSeconds={false}
        />
      </span>
      <span className="trip-results-metric">
        <MetricIcon name="carbon" />
        {formatCarbon(intl, itinerary, config)}
      </span>
    </div>
  )
}

export default function TripSearchResults({ mobile = false }) {
  const dispatch = useDispatch()
  const intl = useIntl()
  const search = useSelector(getActiveSearch)
  const itineraries = useSelector(getActiveItineraries)
  const config = useSelector((state) => state.otp.config)
  const [filters, setFilters] = useState([])
  const [editing, setEditing] = useState(false)
  const [sort, setSort] = useState('BEST')
  const searchId = useSelector((state) => state.otp.activeSearchId)
  const [detailedIndex, setDetailedIndex] = useState(() => {
    const option = coreUtils.query.getUrlParams().ui_tripOption
    const prefix = `${searchId}:`
    if (typeof option !== 'string' || !option.startsWith(prefix)) return null
    return (
      itineraries.find(
        (itinerary) =>
          getTripOptionKey(itinerary) === option.slice(prefix.length)
      )?.index ?? null
    )
  })
  const { from, to, date, time, departArrive } = search.query || {}
  const timeZone = config.homeTimezone
  const modes = [...new Set(itineraries.flatMap(getModes))]
  const visible = itineraries.filter(
    (itinerary) =>
      !filters.length ||
      getModes(itinerary).some((mode) => filters.includes(mode))
  )
  visible.sort((a, b) => sortItineraries(sort, 'ASC', a, b, config))
  const selected = visible.find(
    (itinerary) => itinerary.index === search.activeItinerary
  )
  const selectedIndex = detailedIndex ?? selected?.index ?? visible[0]?.index
  const detailed = visible.find(
    (itinerary) => itinerary.index === detailedIndex
  )

  useEffect(() => {
    if (
      selectedIndex !== undefined &&
      selectedIndex !== search.activeItinerary
    ) {
      dispatch(setActiveItinerary({ index: selectedIndex }))
    }
  }, [dispatch, search.activeItinerary, selectedIndex])

  const select = (index) => {
    if (index !== search.activeItinerary) {
      dispatch(setActiveLeg({ index: null, leg: null }))
      dispatch(setActiveItinerary({ index }))
    }
  }
  const closeDetails = () => {
    dispatch(setActiveLeg({ index: null, leg: null }))
    setDetailedIndex(null)
  }
  const edit = () =>
    dispatch(mobile ? showMobileSearchScreen() : clearActiveSearch())
  const restart = () => {
    dispatch(resetForm(true))
    if (mobile) dispatch(setMobileScreen(MobileScreens.WELCOME_SCREEN))
  }
  const text = (id, values) => formatResult(intl, id, values)
  const queryTime = date && time && Date.parse(`${date}T${time}Z`)
  const schedule =
    departArrive !== 'NOW' && Number.isFinite(queryTime)
      ? intl.formatDate(queryTime, {
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC'
        }) +
        ', ' +
        intl.formatTime(queryTime, { timeZone: 'UTC' })
      : text('leaveNow')

  const route = [from?.name, to?.name].filter(Boolean).join(' → ')
  if (detailed) {
    return (
      <TripDetail
        carbon={formatCarbon(intl, detailed, config.co2)}
        formatResult={text}
        itinerary={detailed}
        mobile={mobile}
        onClose={closeDetails}
        onRestart={restart}
        route={route}
        schedule={schedule}
        timeZone={timeZone}
      />
    )
  }

  return (
    <section aria-label={text('options')} className="trip-search-results">
      <div className="trip-results-heading">
        <button aria-label={text('back')} onClick={edit} type="button">
          <span aria-hidden="true">‹</span>
        </button>
        <div>
          <div className="trip-results-route">{route}</div>
          <TripCalendar
            onOpen={() => setEditing(true)}
            triggerLabel={schedule}
          />
        </div>
        <OptionDropdown
          icon={<SortAmountDown aria-hidden="true" size={18} />}
          iconOnly
          label={text('sort')}
          onChange={setSort}
          options={Object.entries(sortLabels).map(([value, label]) => ({
            value,
            label: text(label)
          }))}
          triggerClassName="trip-results-sort"
          value={sort}
        />
      </div>
      {editing && (
        <div className="trip-form-controls trip-results-editor">
          <TripModeControls showAccessibility />
          <button
            className="trip-results-run-search"
            onClick={() => {
              dispatch(updateQueryTimeIfLeavingNow())
              if (
                dispatch(routingQuery()) ===
                RoutingQueryCallResult.INVALID_MODE_SELECTION
              ) {
                window.alert(
                  intl.formatMessage({
                    id: 'components.BatchSettings.invalidModeSelection'
                  })
                )
              }
            }}
            type="button"
          >
            {intl.formatMessage({ id: 'components.DesktopTrip.search' })}
          </button>
        </div>
      )}
      <div
        aria-label={text('modes')}
        className="trip-results-modes"
        role="group"
      >
        {modes.map((mode) => {
          const label =
            config.modes?.modeButtons?.find((button) => button.key === mode)
              ?.label || mode
          return (
            <button
              aria-pressed={filters.includes(mode)}
              key={mode}
              onClick={() =>
                setFilters((current) =>
                  current.includes(mode)
                    ? current.filter((value) => value !== mode)
                    : [...current, mode]
                )
              }
              type="button"
            >
              <ModeIcon mode={mode} />
              {modeLabels[mode]
                ? text(modeLabels[mode])
                : intl.formatMessage({
                    defaultMessage: label,
                    id: `otpUi.ModeSelector.labels.${mode}`
                  })}
            </button>
          )
        })}
      </div>
      <NextFlightSuggestion />
      <ul className="trip-results-list">
        {visible.map((itinerary) => {
          const { index, legs, duration, startTime, endTime } = itinerary
          const stops = legs.reduce(
            (sum, leg) => sum + (leg.intermediateStops?.length || 0),
            0
          )
          const transitLegs = legs.filter((leg) => leg.transitLeg)
          const hasStopCount =
            transitLegs.length > 0 &&
            transitLegs.every((leg) => Array.isArray(leg.intermediateStops))
          const { caloriesBurned } =
            coreUtils.itinerary.calculatePhysicalActivity(itinerary)
          // Category and number of the trains taken ("REG 17104", #328),
          // as in the trip detail.
          const trains = legs
            .filter((leg) => leg.mode === 'RAIL' && leg.trip?.tripShortName)
            .map((leg) =>
              [leg.routeShortName, leg.trip.tripShortName]
                .filter(Boolean)
                .join(' ')
            )
          return (
            <li
              className={index === selectedIndex ? 'is-selected' : undefined}
              key={index}
            >
              <button
                aria-pressed={index === selectedIndex}
                className="trip-results-option"
                onClick={() => select(index)}
                type="button"
              >
                <ModeIcon mode={getMainMode(itinerary)} />
                <span className="trip-results-option-body">
                  <span className="trip-results-option-column">
                    <strong>
                      {text('departure', {
                        time: intl.formatTime(startTime, { timeZone })
                      })}
                    </strong>
                    <strong>
                      {text('arrival', {
                        time: intl.formatTime(endTime, { timeZone })
                      })}
                    </strong>
                    <span>
                      {text('duration')}{' '}
                      <FormattedDuration
                        duration={duration}
                        includeSeconds={false}
                      />
                    </span>
                  </span>
                  <span className="trip-results-option-column">
                    {trains.length > 0 && (
                      <span className="trip-results-metric">
                        <TransportModeIcon
                          aria-hidden="true"
                          height={13}
                          mode="rail"
                          width={13}
                        />
                        {trains.join(' · ')}
                      </span>
                    )}
                    {hasStopCount && (
                      <span className="trip-results-metric">
                        <MetricIcon name="stops" />
                        {text('stops', { count: stops })}
                      </span>
                    )}
                    {caloriesBurned > 0 && (
                      <span className="trip-results-metric">
                        <MetricIcon name="calories" />
                        {text('calories', {
                          count: Math.round(caloriesBurned)
                        })}
                      </span>
                    )}
                    <span className="trip-results-metric">
                      <MetricIcon name="carbon" />
                      {formatCarbon(intl, itinerary, config.co2)}
                    </span>
                  </span>
                </span>
              </button>
              <button
                className="trip-results-details"
                onClick={() => {
                  select(index)
                  setDetailedIndex(index)
                }}
                type="button"
              >
                {text('details')}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="trip-results-footer">
        {/* Opens the detail of the highlighted option, as its "Detailed view"
            link does. Disabled only when no option is shown (e.g. every
            option filtered out). */}
        <button
          disabled={selectedIndex === undefined}
          onClick={() => {
            select(selectedIndex)
            setDetailedIndex(selectedIndex)
          }}
          type="button"
        >
          {text('verify')}
        </button>
      </div>
    </section>
  )
}
