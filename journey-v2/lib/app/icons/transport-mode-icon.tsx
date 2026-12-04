// SPDX-FileCopyrightText: NOI Techpark <digital@noi.bz.it>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import React from "react";
import { Wheelchair } from '@styled-icons/fa-solid/Wheelchair'

// Icons of the design guidelines (_guidelines.pdf, "Mezzi"). The design has a
// single icon per mode, so the "_ride" variants use the same icon as the base
// mode, transit uses the bus and gondola/cable car share the funicular icon
// (FUNIVIA/FUNICOLARE in the guidelines).
import {
  Airplane,
  Bike,
  BikeSharing,
  Bus,
  Car,
  CarRental,
  Ferry,
  Funicular,
  ParkRide,
  Scooter,
  Subway,
  Train,
  Tram,
  Walk
} from './modes'

function TransportModeIcon({ mode, ...props }) {
  if (!mode) return null;
  switch (mode.toLowerCase()) {
    case "bicycle":
      return <Bike {...props} />
    case "bicycle_ride":
      return <Bike {...props} />
    case "bicycle_rent":
      return <BikeSharing {...props} />;
    case "bicycle_rent_ride":
      return <BikeSharing {...props} />;
    case "car_rent":
      return <CarRental {...props} />;
    case "car_rent_ride":
      return <CarRental {...props} />;
    case "car_park_ride":
      return <ParkRide {...props} />;
    case "micromobility":
      return <Scooter {...props} />;
    case "micromobility_ride":
      return <Scooter {...props} />;
    case "transit":
      return <Bus {...props} />;
    case "bus":
      return <Bus {...props} />;
    case "tram":
    case "streetcar":
      return <Tram {...props} />;
    case "walk":
      return <Walk {...props} />;
    case "gondola":
    case "cable_car":
      return <Funicular {...props} />;
    case "funicular":
      return <Funicular {...props} />;
    case "rail":
      return <Train {...props} />;
    case "subway":
      return <Subway {...props} />;
    case "ferry":
      return <Ferry {...props} />;
    case "airplane":
      return <Airplane {...props} />;
    case "wheelchair":
      return <Wheelchair {...props} />;
    case "car":
      return <Car {...props} />;
    case "car_rental":
      return <CarRental {...props} />;
    case "park_ride":
      return <ParkRide {...props} />;
    default:
      return null;
  }
}

export default TransportModeIcon;
