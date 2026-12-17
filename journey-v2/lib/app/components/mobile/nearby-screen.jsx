// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import React, { useContext, useEffect, useRef, useState } from 'react'
import getGeocoder from '@opentripplanner/geocoder'
import { useIntl } from 'react-intl'
import { useSelector } from 'react-redux'
import { Marker, Popup, useMap } from 'react-map-gl'
import { RulerVertical, Search } from '@styled-icons/fa-solid'
import MobileContainer from '@otp-react-redux/lib/components/mobile/container'

import { ChevronDoubleDown, ChevronDoubleUp, Edit } from '../../icons/nav'
import NearbyIcon from '../../icons/nav/NearbyIcon'
import { fetchNearbyPois, normalizePoiText } from '../../util/nearby-pois'
import { favoriteFromSearchFeature, SearchFavoritesContext } from '../../context/search-favorites-context'
import DefaultMap from '../map/default-map'
import OptionDropdown from '../app/option-dropdown'
import SearchFavoriteButton from '../app/search-favorite-button'
import { SearchSettings } from '../../icons/nav'
import MobileNavigationBar from './navigation-bar'
import NoiFromToPicker from '../viewers/nearby/noi-from-to-picker'

const categories = [
  'food',
  'wellness',
  'culture',
  'shops',
  'sport',
  'summer',
  'winter',
  'other'
]
const defaults = {
  radius: 800,
  sort: 'nearest',
  text: '',
  categories: ['food', 'wellness', 'shops']
}

function localizedField(value, locale) {
  return value?.[locale.split('-')[0]] || value?.it || value?.de || value?.en
}

function NearbyResultCard({
  place,
  selected,
  onSelect,
  message,
  distanceCopy,
  locale
}) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const contact = localizedField(place.contact, locale)
  const detail = localizedField(place.detail, locale)
  const category = place.categories.includes('shops')
    ? 'shops'
    : place.categories[0]
  const subtitle = detail?.SubHeader?.trim() || message(category)
  const address = [contact?.Address, contact?.City].filter(Boolean).join(', ')
  const description =
    detailsOpen && typeof detail?.BaseText === 'string'
      ? new DOMParser()
          .parseFromString(detail.BaseText, 'text/html')
          .body.textContent?.trim()
      : ''
  return (
    <li
      className={
        selected ? 'nearby-result-card is-selected' : 'nearby-result-card'
      }
    >
      <button
        aria-pressed={selected}
        className="nearby-result-select"
        onClick={onSelect}
        type="button"
      >
        <NearbyIcon
          name={category === 'shops' ? 'shopSuggestion' : category}
          size={24}
        />
        <strong>{place.name}</strong>
        <span className="nearby-result-subtitle">{subtitle}</span>
        <span className="nearby-result-address">
          <span>{address}</span>
          <span>{distanceCopy(place)}</span>
        </span>
      </button>
      <div className="nearby-result-actions">
        <button
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen(!detailsOpen)}
          type="button"
        >
          {message(detailsOpen ? 'lessInfo' : 'moreInfo')}
        </button>
        <NoiFromToPicker
          className="nearby-result-directions"
          fromLabel={message('startHere')}
          place={place}
          toLabel={message('arriveHere')}
        />
      </div>
      {detailsOpen && (
        <p className="nearby-result-description">
          {description || message('noDetails')}
        </p>
      )}
    </li>
  )
}

export default function NearbyScreen({ renderDesktop }) {
  const intl = useIntl()
  const { default: map } = useMap()
  const config = useSelector((state) => state.otp.config)
  const favoritesContext = useContext(SearchFavoritesContext)
  const currentCoords = useSelector(
    (state) => state.otp.location.currentPosition?.coords
  )
  const nearbyCoords = useSelector((state) => state.otp.ui.nearbyViewCoords)
  const [expanded, setExpanded] = useState(Boolean(renderDesktop))
  const [draft, setDraft] = useState(defaults)
  const [applied, setApplied] = useState(defaults)
  const [draftOrigin, setDraftOrigin] = useState(null)
  const [originSearchOpen, setOriginSearchOpen] = useState(false)
  const [originText, setOriginText] = useState('')
  const [originDirty, setOriginDirty] = useState(false)
  const [originResults, setOriginResults] = useState([])
  const [originSearchError, setOriginSearchError] = useState(false)
  const [appliedOrigin, setAppliedOrigin] = useState(null)
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)
  const [popupDismissed, setPopupDismissed] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const [showResults, setShowResults] = useState(false)
  // Unlike showResults, stays true while editing a search, so the map keeps
  // the last results until the next search.
  const [searched, setSearched] = useState(false)
  const [locationError, setLocationError] = useState(false)
  const [retry, setRetry] = useState(0)
  const locationRequest = useRef(0)
  const update = (changes) =>
    setDraft((previous) => ({ ...previous, ...changes }))
  const message = (key, values) =>
    intl.formatMessage({ id: `components.NearbyPoi.${key}` }, values)

  const home = currentCoords && {
    lat: currentCoords.latitude,
    lon: currentCoords.longitude
  }
  const origin = appliedOrigin ||
    nearbyCoords ||
    home || { lat: config.map?.initLat, lon: config.map?.initLon }
  const { lat, lon } = origin
  const endpoint = config.nearbyPoi?.url
  const requestKey = `${lat}:${lon}:${applied.radius}:${retry}`
  const current = result?.key === requestKey ? result : null
  const searching =
    showResults &&
    endpoint &&
    !current &&
    Number.isFinite(lat) &&
    Number.isFinite(lon)
  const query = normalizePoiText(applied.text)
  const places = (current?.places || [])
    .filter(
      (place) =>
        (!query || normalizePoiText(place.name).includes(query)) &&
        (!applied.categories.length ||
          place.categories.some((category) =>
            applied.categories.includes(category)
          ))
    )
    .sort((a, b) =>
      applied.sort === 'name'
        ? a.name.localeCompare(b.name, intl.locale)
        : a.distance - b.distance
    )
  const activePlace =
    showResults && current?.places ? selected || places[0]?.id : selected
  const selectedPlace = current?.places?.find(
    (place) => place.id === activePlace
  )
  // The places are fetched on open only to feed the suggestions: before the
  // first search the map shows none, apart from a suggestion picked from the
  // list. After a search the last results stay, even while editing it.
  const mapPlaces = searching
    ? result?.places || []
    : searched
    ? places
    : selectedPlace
    ? [selectedPlace]
    : []
  const draftQuery = normalizePoiText(draft.text)
  const suggestions =
    suggesting && draftQuery
      ? (current?.places || [])
          .filter((place) => normalizePoiText(place.name).includes(draftQuery))
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 6)
      : []

  useEffect(() => {
    map?.resize()
  }, [expanded, map])
  useEffect(() => {
    const text = originText.trim()
    if (!originSearchOpen || !originDirty || text.length < 2 || !config.geocoder) return undefined
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const { features = [] } = await getGeocoder(config.geocoder).autocomplete({
          text,
          options: { signal: controller.signal }
        })
        if (!controller.signal.aborted) {
          setOriginResults(features.flatMap((feature) => {
            const title = feature.properties?.name || feature.properties?.label
            const place = title && favoriteFromSearchFeature(feature, title)
            return place?.coordinates?.length === 2 && place.coordinates.every(Number.isFinite)
              ? [place] : []
          }))
        }
      } catch {
        if (!controller.signal.aborted) setOriginSearchError(true)
      }
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [originSearchOpen, originDirty, originText, config.geocoder])
  useEffect(
    () => () => {
      locationRequest.current++
    },
    []
  )
  useEffect(() => {
    if (!endpoint || !Number.isFinite(lat) || !Number.isFinite(lon)) return
    const controller = new AbortController()
    fetchNearbyPois(endpoint, { lat, lon }, applied.radius, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted)
          setResult({ key: requestKey, places: items })
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResult({ key: requestKey, error: true })
      })
    return () => controller.abort()
  }, [applied.radius, endpoint, lat, lon, requestKey])

  const chooseOrigin = (value) => {
    const request = ++locationRequest.current
    setLocationError(false)
    setExpanded(true)
    setOriginSearchOpen(false)
    setOriginResults([])
    setOriginSearchError(false)
    if (value === 'map') {
      const center = map?.getCenter()
      if (center) {
        setDraftOrigin({ lat: center.lat, lon: center.lng, type: 'map' })
        setOriginText(message('mapCenter'))
        setOriginDirty(false)
      }
      return
    }
    if (!navigator.geolocation) {
      setLocationError(true)
      return
    }
    setOriginDirty(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request === locationRequest.current) {
          setDraftOrigin({
            lat: coords.latitude,
            lon: coords.longitude,
            type: 'position'
          })
          setOriginText(message('position'))
          setOriginDirty(false)
        }
      },
      () => {
        if (request === locationRequest.current) setLocationError(true)
      },
      { timeout: 10000 }
    )
  }
  const apply = (event) => {
    event.preventDefault()
    if (originDirty) return
    setSelected(null)
    setPopupDismissed(false)
    setSuggesting(false)
    setApplied(draft)
    setShowResults(true)
    setSearched(true)
    setRetry((value) => value + 1)
    if (draftOrigin) {
      setAppliedOrigin(draftOrigin)
      map?.flyTo({ center: [draftOrigin.lon, draftOrigin.lat] })
    }
  }
  const select = (place) => {
    setSelected(place.id)
    setPopupDismissed(false)
    map?.flyTo({ center: [place.lon, place.lat] })
  }
  const pickSuggestion = (place) => {
    update({ text: place.name })
    setSuggesting(false)
    setHighlighted(-1)
    select(place)
  }
  const handleSearchKeys = (event) => {
    if (event.key === 'Escape' && suggestions.length) {
      event.preventDefault()
      setSuggesting(false)
    } else if (
      suggestions.length &&
      ['ArrowDown', 'ArrowUp'].includes(event.key)
    ) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setHighlighted((index) =>
        index < 0 && step < 0
          ? suggestions.length - 1
          : (index + step + suggestions.length) % suggestions.length
      )
    } else if (event.key === 'Enter' && suggestions[highlighted]) {
      event.preventDefault()
      pickSuggestion(suggestions[highlighted])
    }
  }
  const distance = (place, unitDisplay = 'short') =>
    intl.formatNumber(Math.round(place.distance), {
      style: 'unit',
      unit: 'meter',
      unitDisplay
    })
  const distanceCopy = (place) =>
    message(
      appliedOrigin?.type === 'place' ? 'distanceFromOrigin' :
        appliedOrigin?.type === 'map' || (!appliedOrigin && !home)
          ? 'distanceFromCenter'
          : 'distanceFromYou',
      { distance: distance(place, 'long') }
    )
  const editSearch = () => {
    setShowResults(false)
    setExpanded(true)
  }
  const toggleCategory = (category, filters) =>
    filters.categories.includes(category)
      ? filters.categories.filter((value) => value !== category)
      : [...filters.categories, category]
  const Chevron = expanded ? ChevronDoubleDown : ChevronDoubleUp

  const categoryButtons = (filters, onChange) => (
    <div className="nearby-poi-categories">
      {categories.map((category) => (
        <button
          aria-pressed={filters.categories.includes(category)}
          key={category}
          onClick={() => onChange(toggleCategory(category, filters))}
          type="button"
        >
          <NearbyIcon name={category} size={22} />
          {message(category)}
        </button>
      ))}
    </div>
  )
  const chevron = !renderDesktop && (
    <button
      aria-controls="nearby-poi-panel-content"
      aria-expanded={expanded}
      aria-label={message('title')}
      className="panel-chevron"
      onClick={() => setExpanded(!expanded)}
      type="button"
    >
      <Chevron aria-hidden />
    </button>
  )

  const mapContent = (
    <>
      {mapPlaces.map((place) => {
        return (
          <Marker key={place.id} latitude={place.lat} longitude={place.lon}>
            <button
              aria-label={place.name}
              className="nearby-poi-marker"
              onClick={(event) => {
                event.stopPropagation()
                select(place)
              }}
              type="button"
            >
              <NearbyIcon name={place.categories[0]} size={18} />
            </button>
          </Marker>
        )
      })}
      {selectedPlace && !popupDismissed && (
        <Popup
          anchor="bottom"
          className="nearby-poi-map-popup"
          closeButton={false}
          closeOnClick
          offset={12}
          latitude={selectedPlace.lat}
          longitude={selectedPlace.lon}
          onClose={() => setPopupDismissed(true)}
        >
          <div className="nearby-map-card">
            <NearbyIcon
              name={
                selectedPlace.categories.includes('shops')
                  ? 'shopSuggestion'
                  : selectedPlace.categories[0]
              }
              size={18}
            />
            <strong>{selectedPlace.name}</strong>
            <span>{distanceCopy(selectedPlace)}</span>
          </div>
        </Popup>
      )}
    </>
  )
  const panel = (
    <form className="mobile-nearby-panel" onSubmit={apply}>
      {chevron}
      <div
        className="nearby-panel-content"
        hidden={!expanded && showResults}
        id="nearby-poi-panel-content"
      >
        {showResults ? (
          searching ? (
            <div
              className="trip-search-loading nearby-search-loading"
              role="status"
            >
              <div className="trip-search-loading-icon" aria-hidden="true">
                <NearbyIcon name="culture" size={36} />
              </div>
              <span>{message('loadingResults')}</span>
            </div>
          ) : (
            <section
              aria-label={message('title')}
              className="nearby-results-view"
            >
              <header className="nearby-results-header">
                <button
                  aria-label={message('editSearch')}
                  className="nearby-results-back"
                  onClick={editSearch}
                  type="button"
                >
                  ‹
                </button>
                <div className="nearby-results-query">
                  <strong>
                    {appliedOrigin?.name || message(
                      appliedOrigin?.type === 'map' ? 'mapCenter' : 'position'
                    )}
                  </strong>
                  <button
                    aria-label={message('editSearch')}
                    onClick={editSearch}
                    type="button"
                  >
                    {message('radius', { distance: applied.radius })}{' '}
                    <Edit aria-hidden="true" />
                  </button>
                </div>
                <OptionDropdown
                  icon={<NearbyIcon name="sort" size={24} />}
                  iconOnly
                  label={message('sort')}
                  onChange={(sort) => {
                    update({ sort })
                    setApplied((previous) => ({ ...previous, sort }))
                  }}
                  options={['nearest', 'name'].map((sort) => ({
                    value: sort,
                    label: message(sort)
                  }))}
                  triggerClassName="nearby-results-sort"
                  value={applied.sort}
                />
              </header>
              {categoryButtons(applied, (categories) => {
                setSelected(null)
                update({ categories })
                setApplied((previous) => ({ ...previous, categories }))
              })}
              {(!endpoint || current?.error) && (
                <p role="status">{message('error')}</p>
              )}
              {current?.error && (
                <button className="nearby-results-retry" type="submit">
                  {message('apply')}
                </button>
              )}
              {current?.places && !places.length && (
                <p role="status">{message('noPlaces')}</p>
              )}
              <ul className="nearby-result-cards">
                {places.map((place) => (
                  <NearbyResultCard
                    distanceCopy={distanceCopy}
                    key={place.id}
                    locale={intl.locale}
                    message={message}
                    onSelect={() => select(place)}
                    place={place}
                    selected={place.id === activePlace}
                  />
                ))}
              </ul>
            </section>
          )
        ) : (
          <>
            <div className="nearby-poi-search" onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setOriginSearchOpen(false)
            }}>
              <label className="nearby-poi-field">
                <NearbyIcon name="position" size={24} />
                <input
                  aria-label={message('origin')}
                  autoComplete="off"
                  // A key of its own: "position" is also the text written in
                  // the field once the current location is picked.
                  placeholder={message('originPlaceholder')}
                  value={originText}
                  onFocus={() => setOriginSearchOpen(true)}
                  onChange={(event) => {
                    locationRequest.current++
                    setOriginText(event.target.value)
                    setOriginDirty(Boolean(event.target.value.trim()))
                    if (!event.target.value.trim()) setDraftOrigin(null)
                    setOriginResults([])
                    setOriginSearchError(false)
                  }}
                />
              </label>
              {originSearchOpen && (
                <ul className="nearby-poi-suggestions nearby-origin-suggestions">
                  {!originDirty && (
                    <>
                      <li><button type="button" onClick={() => chooseOrigin('position')}>{message('usePosition')}</button></li>
                      <li><button type="button" onClick={() => chooseOrigin('map')}>{message('mapCenter')}</button></li>
                    </>
                  )}
                  {(favoritesContext?.favorites || [])
                    .filter((place) => Array.isArray(place.coordinates) && place.coordinates.length === 2 && place.coordinates.every(Number.isFinite))
                    .filter((place) => !originDirty || normalizePoiText(`${place.name} ${place.address || ''}`).includes(normalizePoiText(originText)))
                    .concat(originResults)
                    .map((place, index) => (
                      <li key={`${place.key}-${index}`}>
                        <button type="button" onClick={() => {
                          locationRequest.current++
                          setDraftOrigin({ lat: place.coordinates[1], lon: place.coordinates[0], type: 'place', name: place.name })
                          setOriginText(place.address && place.address !== place.name ? `${place.address} (${place.name})` : place.name)
                          setOriginDirty(false)
                          setOriginResults([])
                          setOriginSearchOpen(false)
                        }}>
                          {place.address && place.address !== place.name ? `${place.address} (${place.name})` : place.name}
                        </button>
                      </li>
                    ))}
                </ul>
              )}
              {originSearchError && <p role="alert">{message('addressSearchError')}</p>}
            </div>
            {locationError && <p role="alert">{message('locationError')}</p>}
            <div
              className="nearby-poi-search"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  setSuggesting(false)
              }}
            >
              <label className="nearby-poi-field">
                <Search aria-hidden="true" size={20} />
                <input
                  aria-activedescendant={
                    suggestions[highlighted]
                      ? `nearby-suggestion-${highlighted}`
                      : undefined
                  }
                  aria-autocomplete="list"
                  aria-controls={
                    suggestions.length ? 'nearby-poi-suggestions' : undefined
                  }
                  aria-expanded={suggestions.length > 0}
                  aria-label={message('search')}
                  autoComplete="off"
                  onChange={(event) => {
                    update({ text: event.target.value })
                    setHighlighted(-1)
                    setSuggesting(true)
                  }}
                  onFocus={() => {
                    setExpanded(true)
                    setSuggesting(true)
                  }}
                  onKeyDown={handleSearchKeys}
                  placeholder={message('search')}
                  role="combobox"
                  type="search"
                  value={draft.text}
                />
              </label>
              {suggestions.length > 0 && (
                <ul
                  id="nearby-poi-suggestions"
                  role="listbox"
                  aria-label={message('search')}
                >
                  {suggestions.map((place, index) => {
                    const contact = localizedField(place.contact, intl.locale)
                    const address = [contact?.Address, contact?.City]
                      .filter(Boolean)
                      .join(', ')
                    return (
                      <li key={place.id} role="presentation">
                        <div
                          aria-selected={highlighted === index}
                          className="nearby-suggestion-option"
                          id={`nearby-suggestion-${index}`}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => pickSuggestion(place)}
                          role="option"
                        >
                          <NearbyIcon
                            name={
                              place.categories.includes('shops')
                                ? 'shopSuggestion'
                                : place.categories[0]
                            }
                            size={24}
                          />
                          <span>{place.name}</span>
                        </div>
                        <span className="nearby-suggestion-star">
                          <SearchFavoriteButton
                            place={{
                              key: JSON.stringify(['odh-poi', place.id]),
                              name: place.name,
                              address: address || undefined,
                              coordinates: [place.lon, place.lat]
                            }}
                            renderEmptyIcon={() => (
                              <NearbyIcon name="favorite" size={24} />
                            )}
                          />
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div hidden={!expanded} id="nearby-poi-filters">
              <OptionDropdown
                icon={<RulerVertical aria-hidden="true" size={20} />}
                label={message('radiusLabel')}
                onChange={(radius) => update({ radius })}
                options={[400, 800, 1500, 3000].map((radius) => ({
                  value: radius,
                  label: message('radius', { distance: radius })
                }))}
                triggerClassName="nearby-poi-field nearby-poi-dropdown"
                value={draft.radius}
              />
              <OptionDropdown
                icon={
                  <SearchSettings aria-hidden="true" width={20} height={20} />
                }
                label={message('sort')}
                onChange={(sort) => update({ sort })}
                options={['nearest', 'name'].map((sort) => ({
                  value: sort,
                  label: message(sort)
                }))}
                triggerClassName="nearby-poi-field nearby-poi-dropdown"
                value={draft.sort}
              />
              <p className="nearby-poi-category-title">
                {message('categories', { count: draft.categories.length })}
              </p>
              {categoryButtons(draft, (categories) => update({ categories }))}
            </div>
            {expanded && (
              <div className="nearby-poi-footer">
                <button disabled={originDirty} type="submit">{message('apply')}</button>
              </div>
            )}
          </>
        )}
      </div>
    </form>
  )

  if (renderDesktop) return renderDesktop(panel, mapContent)

  return (
    <MobileContainer
      className={
        expanded ? 'mobile-nearby mobile-nearby--expanded' : 'mobile-nearby'
      }
    >
      <MobileNavigationBar headerText={message('title')} />
      <main className="mobile-nearby-layout">
        <div className="batch-search-map">
          <DefaultMap mapContent={mapContent} />
          {/* Open Data Hub logo over the map's top left corner, as on the
              search and results screens. index.scss hides it while the panel
              is expanded (.mobile-nearby--expanded). */}
          <div aria-hidden className="map-logo" />
        </div>
        {panel}
      </main>
    </MobileContainer>
  )
}
