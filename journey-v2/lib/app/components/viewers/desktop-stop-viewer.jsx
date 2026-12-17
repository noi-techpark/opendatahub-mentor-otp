// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import React, { useEffect, useState } from 'react'
import { useIntl } from 'react-intl'
import { useDispatch, useSelector } from 'react-redux'
import coreUtils from '@opentripplanner/core-utils'
import { findStopTimesForStop } from '@otp-react-redux/lib/actions/api'
import { setMainPanelContent } from '@otp-react-redux/lib/actions/ui'
import { mergeAndSortStopTimes } from '@otp-react-redux/lib/util/stop-times'
import { FETCH_STATUS } from '@otp-react-redux/lib/util/constants'
import DepartureTime from '@otp-react-redux/lib/components/viewers/departure-time'

import NoiFromToPicker from './nearby/noi-from-to-picker'
import { Edit } from '../../icons/nav'

export default function DesktopStopViewer() {
  const intl = useIntl()
  const dispatch = useDispatch()
  const stopId = useSelector((state) => state.otp.ui.viewedStop?.stopId)
  const stop = useSelector((state) => state.otp.transitIndex.stops[stopId])
  const timezone = useSelector((state) => state.otp.config.homeTimezone)
  const [date, setDate] = useState(() =>
    coreUtils.time.getCurrentDate(timezone)
  )
  const [expanded, setExpanded] = useState({})
  const [retry, setRetry] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const message = (key, defaultMessage, values) =>
    intl.formatMessage(
      { id: `components.DesktopStop.${key}`, defaultMessage },
      values
    )

  useEffect(() => {
    if (stopId && date) dispatch(findStopTimesForStop({ date, stopId }))
    setExpanded({})
  }, [date, dispatch, retry, stopId])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  const isToday = date === coreUtils.time.getCurrentDate(timezone)
  const dateLabel = isToday
    ? `${intl.formatMessage({ id: 'components.TripCalendar.today', defaultMessage: 'Today' })}, ${intl.formatTime(now, { timeZone: timezone })}`
    : date && intl.formatDate(new Date(`${date}T12:00:00Z`), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      })

  const groups = new Map()
  if (
    stop?.fetchStatus !== FETCH_STATUS.FETCHING &&
    stop?.stoptimesForPatterns
  ) {
    mergeAndSortStopTimes(stop).forEach((departure) => {
      const departureTime =
        (departure.serviceDay +
          (departure.realtimeDeparture ?? departure.scheduledDeparture)) *
        1000
      if (
        date === coreUtils.time.getCurrentDate(timezone) &&
        departureTime < Date.now()
      ) return
      const route = departure.route
      const id =
        route?.id || route?.gtfsId || departure.trip?.route?.gtfsId || ''
      const name = route?.shortName || route?.longName || id
      if (!groups.has(id)) groups.set(id, { name, departures: [] })
      groups.get(id).departures.push(departure)
    })
  }
  const ticketUrl =
    stop?.ticketUrl || stop?.routes?.find((route) => route.ticketUrl)?.ticketUrl
  let validTicketUrl
  try {
    const url = new URL(ticketUrl)
    if (url.protocol === 'https:' || url.protocol === 'http:')
      validTicketUrl = url.href
  } catch (error) {
    validTicketUrl = null
  }

  return (
    <section className="desktop-stop-viewer">
      <header className="desktop-stop-viewer__title">
        <h1>{message('title', 'Bus stop')}</h1>
        <button
          aria-label={message('close', 'Close')}
          onClick={() => dispatch(setMainPanelContent(null))}
          type="button"
        >
          ×
        </button>
      </header>
      <div className="desktop-stop-viewer__summary">
        <strong>{stop?.code || stop?.platformCode || stopId}</strong>
        <label className="desktop-stop-viewer__date">
          <span className="sr-only">{message('date', 'Schedule date')}</span>
          <span aria-hidden="true">{dateLabel}</span>
          <Edit aria-hidden="true" height={20} width={20} />
          <input
            onChange={(event) => setDate(event.target.value)}
            type="date"
            value={date}
          />
        </label>
        {stop && Number.isFinite(stop.lat) && Number.isFinite(stop.lon) && stop.name && (
          <NoiFromToPicker
            className="desktop-stop-viewer__directions"
            fromLabel={message('from', 'Start from here')}
            place={stop}
            toLabel={message('to', 'Arrive here')}
          />
        )}
      </div>
      <div className="desktop-stop-viewer__routes">
        {(!stop || stop.fetchStatus === FETCH_STATUS.FETCHING) && (
          <p role="status">{message('loading', 'Loading departures…')}</p>
        )}
        {stop?.fetchStatus === FETCH_STATUS.ERROR && (
          <div role="alert">
            <p>{message('error', 'Could not load departures.')}</p>
            <button type="button" onClick={() => setRetry((value) => value + 1)}>
              {message('retry', 'Try again')}
            </button>
          </div>
        )}
        {stop &&
          stop.fetchStatus !== FETCH_STATUS.FETCHING &&
          stop.fetchStatus !== FETCH_STATUS.ERROR &&
          groups.size === 0 && (
            <p role="status">{message('empty', 'No departures available.')}</p>
          )}
        {[...groups.entries()].map(([id, group]) => (
          <section className="desktop-stop-viewer__route" key={id}>
            <h2>{message('line', 'Line {name}', { name: group.name })}</h2>
            <ul>
              {group.departures
                .slice(0, expanded[id] || 3)
                .map((departure, index) => {
                  const delay = departure.departureDelay
                  const hasRealtime =
                    departure.realtime === true ||
                    departure.realtimeState === 'MODIFIED'
                  // Trains show category and number before the destination
                  // ("REG 17104 · Brennero", #328).
                  const trainNumber =
                    departure.route?.mode === 'RAIL' &&
                    departure.trip?.tripShortName
                  const train =
                    trainNumber &&
                    [departure.route.shortName, trainNumber]
                      .filter(Boolean)
                      .join(' ')
                  return (
                    <li
                      key={`${departure.trip?.id || id}-${
                        departure.serviceDay
                      }-${departure.scheduledDeparture}-${index}`}
                    >
                      <span>
                        {train && `${train} · `}
                        {departure.headsign}
                      </span>
                      <span className="desktop-stop-viewer__time">
                        <DepartureTime stopTime={departure} />
                      </span>
                      <span
                        className={
                          delay > 0
                            ? 'desktop-stop-viewer__delay'
                            : 'desktop-stop-viewer__on-time'
                        }
                      >
                        {hasRealtime &&
                          (delay > 0
                            ? message('delay', 'Delay + {minutes} min', {
                                minutes: Math.ceil(delay / 60)
                              })
                            : message('onTime', 'On time'))}
                      </span>
                      <span className="desktop-stop-viewer__time">
                        {hasRealtime && (
                          <DepartureTime realTime stopTime={departure} />
                        )}
                      </span>
                    </li>
                  )
                })}
            </ul>
            {(expanded[id] || 3) < group.departures.length && (
              <button
                className="desktop-stop-viewer__more"
                onClick={() =>
                  setExpanded((previous) => ({
                    ...previous,
                    [id]: (previous[id] || 3) + 3
                  }))
                }
                type="button"
              >
                {message('more', 'Load more')}
              </button>
            )}
          </section>
        ))}
        {validTicketUrl ? (
          <a
            className="desktop-stop-viewer__tickets"
            href={validTicketUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            {message('tickets', 'Buy tickets online')}
          </a>
        ) : (
          <button
            className="desktop-stop-viewer__tickets"
            disabled
            type="button"
          >
            {message('tickets', 'Buy tickets online')}
          </button>
        )}
      </div>
    </section>
  )
}
