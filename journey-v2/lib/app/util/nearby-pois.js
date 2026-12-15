// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: MIT

import haversine from 'haversine'

const categoryTags = {
  food: /gastronom|essen trinken|restaurant|pizzeria|caf[eé]|bistro|gasthaus|gaststätte|^(bar|bars)$/,
  wellness: /wellness|thermalbad|therme|sauna|^spa$/,
  culture: /kultur|museum|museen|architektur|sehenswürdig|historische gebäude/,
  shops: /geschäfte|einkaufen|einzelhandel|shopping|^shop$/,
  sport: /sport|klettern|radfahren|schwimmen|tennis|fitness/,
  summer: /sommer|wandern|radfahren|mountainbike/,
  winter: /winter|skifahren|langlauf|rodeln|eislauf/
}

export function normalizePoiText(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export async function fetchNearbyPois(endpoint, origin, radius, signal) {
  const places = new Map()
  const url = new URL(endpoint)
  url.search = new URLSearchParams({
    fields:
      'Id,Shortname,GpsPoints,GpsInfo,Type,SubType,ODHTags,ContactInfos,Detail',
    latitude: String(origin.lat),
    longitude: String(origin.lon),
    pagesize: '100',
    radius: String(radius)
  }).toString()

  let totalPages = 1
  for (let page = 1; page <= totalPages; page++) {
    url.searchParams.set('pagenumber', String(page))
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error(`POI API HTTP ${response.status}`)
    const data = await response.json()
    if (!Array.isArray(data.Items)) throw new Error('Invalid POI response')
    totalPages = data.TotalPages
    for (const item of data.Items) {
      const position =
        item.GpsPoints?.position ||
        item.GpsInfo?.find((point) => point.Gpstype === 'position')
      const lat = position?.Latitude
      const lon = position?.Longitude
      const name = item.Shortname?.trim()
      if (!item.Id || !name || !Number.isFinite(lat) || !Number.isFinite(lon))
        continue
      const distance = haversine([origin.lat, origin.lon], [lat, lon], {
        format: '[lat,lon]',
        unit: 'meter'
      })
      if (distance > radius) continue

      const tags = [
        item.Type,
        item.SubType,
        ...(item.ODHTags || []).map((tag) => tag.Id)
      ]
        .filter(Boolean)
        .map((tag) => tag.toLowerCase().trim())
      const categories = Object.keys(categoryTags).filter((category) =>
        tags.some((tag) => categoryTags[category].test(tag))
      )
      const key = `${normalizePoiText(name)}:${lat.toFixed(4)}:${lon.toFixed(
        4
      )}`
      const existing = places.get(key)
      if (existing)
        existing.categories = [
          ...new Set([...existing.categories, ...categories])
        ]
      else
        places.set(key, {
          id: item.Id,
          name,
          lat,
          lon,
          distance,
          categories,
          contact: item.ContactInfos,
          detail: item.Detail
        })
    }
  }
  return [...places.values()].map((place) =>
    place.categories.length ? place : { ...place, categories: ['other'] }
  )
}
