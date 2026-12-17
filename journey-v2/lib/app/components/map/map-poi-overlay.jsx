// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import React, { useEffect, useState } from 'react'
import { Marker, Popup, useMap } from 'react-map-gl'
import { useIntl } from 'react-intl'

import NearbyIcon from '../../icons/nav/NearbyIcon'
import { fetchNearbyPois } from '../../util/nearby-pois'

export default function MapPoiOverlay({ endpoint, categories }) {
  const intl = useIntl()
  const { default: map } = useMap()
  const [places, setPlaces] = useState([])
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    if (!map) return undefined

    let controller
    const loadPlaces = () => {
      if (controller) controller.abort()
      controller = new AbortController()
      const center = map.getCenter()
      fetchNearbyPois(endpoint, { lat: center.lat, lon: center.lng }, 800, controller.signal)
        .then(setPlaces)
        .catch((error) => {
          if (error.name !== 'AbortError') setPlaces([])
        })
    }

    loadPlaces()
    map.on('moveend', loadPlaces)
    return () => {
      map.off('moveend', loadPlaces)
      if (controller) controller.abort()
    }
  }, [endpoint, map])

  const visiblePlaces = places.filter((place) =>
    place.categories.some((category) => categories.includes(category))
  )
  const selectedPlace = visiblePlaces.find((place) => place.id === selected)

  return (
    <>
      {visiblePlaces.map((place) => (
        <Marker key={place.id} latitude={place.lat} longitude={place.lon}>
          <button
            aria-label={place.name}
            className="nearby-poi-marker"
            onClick={(event) => {
              event.stopPropagation()
              setSelected(place.id)
            }}
            type="button"
          >
            <NearbyIcon name={place.categories.find((category) => categories.includes(category))} size={18} />
          </button>
        </Marker>
      ))}
      {selectedPlace && (
        <Popup
          anchor="bottom"
          className="nearby-poi-map-popup"
          closeButton={false}
          closeOnClick
          offset={12}
          latitude={selectedPlace.lat}
          longitude={selectedPlace.lon}
          onClose={() => setSelected(null)}
        >
          <div className="nearby-map-card">
            <NearbyIcon
              name={selectedPlace.categories.includes('shops')
                ? 'shopSuggestion'
                : selectedPlace.categories.find((category) => categories.includes(category))}
              size={18}
            />
            <strong>{selectedPlace.name}</strong>
            <span>
              {intl.formatMessage(
                { id: 'components.NearbyPoi.distanceFromCenter' },
                { distance: intl.formatNumber(Math.round(selectedPlace.distance), {
                  style: 'unit',
                  unit: 'meter',
                  unitDisplay: 'long'
                }) }
              )}
            </span>
          </div>
        </Popup>
      )}
    </>
  )
}
