// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import React from 'react'
import { useIntl } from 'react-intl'
import { useDispatch, useSelector } from 'react-redux'
import { DelimitedArrayParam } from 'use-query-params'

import { setQueryParam } from '@otp-react-redux/lib/actions/form'
import { generateModeSettingValues } from '@otp-react-redux/lib/util/api'
import TransportModeIcon from '../../icons/transport-mode-icon'

export default function TripModeControls({ showAccessibility = false }) {
  const intl = useIntl()
  const dispatch = useDispatch()
  const modes = useSelector((state) => state.otp.config.modes)
  const definitions = useSelector((state) => state.otp.modeSettingDefinitions)
  const search = useSelector((state) => state.router.location.search)
  const params = new URLSearchParams(search)
  const buttons = (modes.modeButtons || []).filter(
    (button) => button.key !== 'transit'
  )
  const transitModes = new Set(
    (modes.transitModes || []).map((item) => item.mode)
  )
  const transitKeys = buttons
    .filter((button) =>
      button.modes.some((mode) => transitModes.has(mode.mode))
    )
    .map((button) => button.key)
  const encoded = params.get('modeButtons')
  const keys =
    encoded === ''
      ? []
      : DelimitedArrayParam.decode(encoded) ||
        modes.initialState?.enabledModeButtons ||
        []
  const enabled = new Set(
    keys.flatMap((key) => (key === 'transit' ? transitKeys : [key]))
  )
  const settings = generateModeSettingValues(
    params,
    definitions || [],
    modes.initialState?.modeSettingValues
  )
  const update = (values) =>
    dispatch(setQueryParam({ queryParamData: values, ...values }))

  return (
    <>
      <fieldset className="metro-mode-selector">
        <legend>
          {intl.formatMessage({
            id: 'components.BatchSearchScreen.modeSelectorLabel'
          })}
        </legend>
        {buttons.map((button) => (
          <span key={button.key}>
            <label>
              <input
                checked={enabled.has(button.key)}
                onChange={(event) => {
                  if (event.target.checked) enabled.add(button.key)
                  else enabled.delete(button.key)
                  update({
                    modeButtons: DelimitedArrayParam.encode([...enabled]) || ''
                  })
                }}
                type="checkbox"
              />
              <TransportModeIcon
                aria-hidden="true"
                mode={button.iconName || button.key}
              />
              <span>
                {/* The translated labels live under otpUi.ModeSelector, the
                    namespace of the stock MetroModeSelector this replaces. */}
                {intl.formatMessage({
                  defaultMessage: button.label || button.key,
                  id: `otpUi.ModeSelector.labels.${button.key}`
                })}
              </span>
            </label>
          </span>
        ))}
      </fieldset>
      {showAccessibility &&
        definitions?.some((setting) => setting.key === 'wheelchair') && (
          <label className="trip-form-direct trip-form-accessible">
            {intl.formatMessage({
              id: 'otpUi.ModeSelector.settings.wheelchair-label',
              defaultMessage: 'Accessible routing'
            })}
            <input
              checked={settings.wheelchair === true}
              onChange={(event) => update({ wheelchair: event.target.checked })}
              role="switch"
              type="checkbox"
            />
          </label>
        )}
    </>
  )
}
