// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'
import { useIntl } from 'react-intl'
import {
  Landmark,
  Running,
  ShoppingBag,
  Snowflake,
  Spa,
  Sun,
  Times,
  Utensils
} from '@styled-icons/fa-solid'

import TransportModeIcon from '../../icons/transport-mode-icon'
import { JourneyPreferencesContext } from '../../context/journey-preferences-context'

const modes = [
  'bus',
  'tram',
  'rail',
  'ferry',
  'funicular',
  'subway',
  'airplane'
]
const poiIcons = {
  food: Utensils,
  wellness: Spa,
  culture: Landmark,
  shops: ShoppingBag,
  sport: Running,
  summer: Sun,
  winter: Snowflake
}
export const MobileMapSettingsContext = createContext(null)

export function MobileMapSettingsProvider({ children, desktop = false }) {
  const [settings, setSettings] = useState({
    stops: true,
    parking: true,
    sharing: true,
    charging: true,
    realtime: false,
    modes,
    nearbyPoi: false,
    poiCategories: Object.keys(poiIcons),
    baseLayer: 0
  })
  const update = (key, value) =>
    setSettings((current) => ({ ...current, [key]: value }))
  return (
    <MobileMapSettingsContext.Provider value={{ ...settings, desktop, update }}>
      {children}
    </MobileMapSettingsContext.Provider>
  )
}

export default function MobileMapSettings({
  settings,
  baseLayerCount,
  changeBaseLayer,
  available
}) {
  const intl = useIntl()
  const dialog = useRef(null)
  const touchTimer = useRef(null)
  const [touchedButton, setTouchedButton] = useState(null)
  const [open, setOpen] = useState(false)
  useEffect(() => () => clearTimeout(touchTimer.current), [])
  const highlightTouch = (event, button) => {
    if (event.pointerType === 'mouse') return
    clearTimeout(touchTimer.current)
    setTouchedButton(button)
    touchTimer.current = setTimeout(() => setTouchedButton(null), 420)
  }
  const togglePanel = () => {
    if (dialog.current.open) {
      dialog.current.close()
    } else {
      if (settings.desktop) dialog.current.show()
      else dialog.current.showModal()
      setOpen(true)
    }
  }
  const { onDemandServices, setOnDemandServices } = useContext(
    JourneyPreferencesContext
  )
  const message = (key) =>
    intl.formatMessage({ id: `components.MobileMapSettings.${key}` })
  const toggle = (id, checked, onChange, disabled = false) => (
    <label className="mobile-map-settings-row" key={id}>
      <span>{message(id)}</span>
      <input
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        role="switch"
        type="checkbox"
      />
    </label>
  )
  const changeMode = (mode) =>
    settings.update(
      'modes',
      settings.modes.includes(mode)
        ? settings.modes.filter((value) => value !== mode)
        : [...settings.modes, mode]
    )

  return (
    <>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={message('title')}
        className="mobile-map-settings-trigger"
        data-touch-highlight={touchedButton === 'map'}
        onClick={togglePanel}
        onPointerDown={(event) => highlightTouch(event, 'map')}
        type="button"
      >
        <svg
          aria-hidden="true"
          fill="none"
          height="22"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          width="22"
        >
          <path d="M3 5.5 9 2l6 3.5L21 2v16.5L15 22l-6-3.5L3 22zM9 2v16.5M15 5.5V22" />
        </svg>
      </button>
      <dialog
        aria-labelledby="mobile-map-settings-title"
        className={`mobile-map-settings-dialog${
          settings.desktop ? ' desktop-map-settings-dialog' : ''
        }`}
        onClose={() => setOpen(false)}
        onKeyDown={(event) => {
          if (settings.desktop && event.key === 'Escape') dialog.current.close()
        }}
        ref={dialog}
      >
        <header>
          <h2 id="mobile-map-settings-title">{message('title')}</h2>
          <button
            aria-label={message('close')}
            onClick={() => dialog.current.close()}
            type="button"
          >
            <Times aria-hidden="true" size={20} />
          </button>
        </header>
        <div className="mobile-map-settings-content">
          {['stops', 'parking', 'sharing', 'charging'].map((key) =>
            toggle(
              key,
              available[key] && settings[key],
              (value) => settings.update(key, value),
              !available[key]
            )
          )}
          {toggle('privateHire', false, undefined, true)}
          {toggle(
            'onDemand',
            available.onDemand && onDemandServices,
            setOnDemandServices,
            !available.onDemand
          )}
          {toggle('disruptions', false, undefined, true)}
          {/* Switched off for now, like private hire and disruptions above:
              realtime and nearby POI stay visible but greyed out, and so do
              their chips, which follow settings.realtime / settings.nearbyPoi
              (both false by default). The map layers are left in place. */}
          {toggle('realtime', false, undefined, true)}
          <div className="mobile-map-settings-chips">
            {modes.map((mode) => (
              <button
                aria-pressed={settings.modes.includes(mode)}
                data-touch-highlight={touchedButton === mode}
                disabled={!settings.realtime}
                key={mode}
                onClick={() => changeMode(mode)}
                onPointerDown={(event) => highlightTouch(event, mode)}
                type="button"
              >
                <TransportModeIcon height={20} mode={mode} width={20} />
                {/* Same labels as the mode selector, kept under otpUi.ModeSelector. */}
                {intl.formatMessage({
                  id: `otpUi.ModeSelector.labels.${mode}`,
                  defaultMessage: mode
                })}
              </button>
            ))}
          </div>
          {toggle('nearbyPoi', false, undefined, true)}
          <div className="mobile-map-settings-chips">
            {Object.entries(poiIcons).map(([category, Icon]) => (
              <button
                aria-pressed={settings.poiCategories.includes(category)}
                disabled={!available.nearbyPoi || !settings.nearbyPoi}
                key={category}
                onClick={() => settings.update(
                  'poiCategories',
                  settings.poiCategories.includes(category)
                    ? settings.poiCategories.filter((value) => value !== category)
                    : [...settings.poiCategories, category]
                )}
                type="button"
              >
                <Icon aria-hidden="true" size={18} />
                {message(category)}
              </button>
            ))}
          </div>
          <section
            aria-label={message('mapType')}
            className="mobile-map-style-group"
          >
            <h3>{message('mapType')}</h3>
            {(baseLayerCount > 1 ? [1, 0] : baseLayerCount ? [0] : []).map(
              (index, option) => (
                <label className="mobile-map-settings-style" key={index}>
                  <input
                    checked={settings.baseLayer === index}
                    name="mobile-map-style"
                    onChange={() => changeBaseLayer(index)}
                    type="radio"
                  />
                  {intl.formatMessage(
                    { id: 'components.MobileMapSettings.viewType' },
                    { type: option === 0 ? 'A' : 'B' }
                  )}
                </label>
              )
            )}
          </section>
        </div>
      </dialog>
    </>
  )
}
