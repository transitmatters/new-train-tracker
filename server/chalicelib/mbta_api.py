"""
mbta_api.py provides functions dealing with interactions with the MBTA V3 API

"""

from urllib.parse import urlencode
import datetime
import time
import pytz
import json_api_doc
import json
import os
import aiohttp
import tempfile
import traceback

import chalicelib.secrets as secrets
import chalicelib.fleet as fleet
from chalicelib.routes import (
    derive_commuter_rail_route_name,
    derive_custom_direction_destinations,
    derive_custom_route_name,
    normalize_custom_route_ids,
    normalize_custom_route_name,
    stop_belongs_to_custom_route,
)

BASE_URL_V3 = "https://api-v3.mbta.com/{command}?{parameters}"
CARRIAGE_AGES = {
    "Blue": {"0700-0793": "2007-09"},
    "Orange": {"1400-1551": "2018-25"},
    "Red": {"1500-1651": "1969-70", "1700-1757": "1987-89", "1800-1885": "1993-94", "1900-2151": "2019-27"},
    "Green": {
        "3600-3649": "1986-87",
        "3650-3699": "1987-88",
        "3700-3719": "1997",
        "3800-3894": "1999-07",
        "3900-3923": "2018-20",
        "4001-4102": "2026-31",
    },
    # 3268 is in service alongside the rest of the PCC block, per the roster PDF
    "Mattapan": {"3072-3268": "1945-46"},
}

# Simple in-memory cache: {key: (data, expiry_time)}
_cache = {}
# Stale cache for stable data (stations/routes) - never expires, used as fallback
_stale_cache = {}


# Bound each MBTA call well under the Lambda timeout so a hung request fails fast
# and the next frontend poll can recover
MBTA_REQUEST_TIMEOUT = aiohttp.ClientTimeout(total=8)


# wrapper around MBTA V3 API
# used to simplify API calls
# returns JSON of requested data
async def getV3(command, params={}, session=None, cache_ttl=None):
    """Make a GET request against the MBTA v3 API"""
    result, _ = await getV3_with_expiry(command, params, session, cache_ttl)
    return result


# same as getV3, but also returns the epoch time at which the cached result expires
# (None when cache_ttl is unset), so responses can be shared-cached for no longer than this
async def getV3_with_expiry(command, params={}, session=None, cache_ttl=None):
    url = BASE_URL_V3.format(command=command, parameters=urlencode(params))
    api_key = os.environ.get("MBTA_V3_API_KEY", "") or secrets.MBTA_V3_API_KEY
    headers = {"x-api-key": api_key} if api_key else {}

    # Check cache
    if cache_ttl:
        cache_key = url
        if cache_key in _cache:
            data, expiry = _cache[cache_key]
            if time.time() < expiry:
                return data, expiry

    async def inner(some_session):
        async with some_session.get(url, headers=headers) as response:
            response_json = await response.json()
            eastern = pytz.timezone("US/Eastern")
            now_eastern = datetime.datetime.now(eastern)
            if response.status >= 400:
                raise Exception(f"[{now_eastern}] API returned {response.status} for {url} -- it says {response_json}")
            try:
                return json_api_doc.parse(response_json)
            except Exception as e:
                _, log_path = tempfile.mkstemp(suffix=".log")
                print(f"[{now_eastern}] Writing problematic API response to {log_path}")
                with open(log_path, "w") as file:
                    file.write(json.dumps(response_json))
                raise e

    if session is None:
        async with aiohttp.ClientSession(timeout=MBTA_REQUEST_TIMEOUT) as local_session:
            result = await inner(local_session)
    else:
        result = await inner(session)

    # Store in cache
    expiry = None
    if cache_ttl:
        expiry = time.time() + cache_ttl
        _cache[cache_key] = (result, expiry)

    return result, expiry


# ensures stops are in expected order specified in maybe_reverse()
def reverse_if_stops_out_of_order(stops, first_expected_stop_name, second_expected_stop_name):
    try:
        (index_of_first, index_of_second) = (
            next(index for index, stop in enumerate(stops) if stop["name"] == stop_name)
            for stop_name in (first_expected_stop_name, second_expected_stop_name)
        )
        if index_of_first > index_of_second:
            return list(reversed(stops))
        return stops
    except (StopIteration, RuntimeError):
        # This shouldn't happen if we specified our stops right
        return stops


# reverse stops if MBTA API returns them in unexpected order
def maybe_reverse(stops, route):
    if route.startswith("Green-"):
        return reverse_if_stops_out_of_order(stops, "Park Street", "Boylston")
    if route.startswith("Red-"):
        return reverse_if_stops_out_of_order(stops, "Park Street", "Downtown Crossing")
    if route == "Orange":
        return reverse_if_stops_out_of_order(stops, "Oak Grove", "Wellington")
    if route == "Blue":
        return reverse_if_stops_out_of_order(stops, "Wonderland", "Bowdoin")
    return stops


# returns (prediction, expiry); expiry is None when the MBTA request failed
async def trip_departure_predictions(trip_id: str, stop_id: str):
    try:
        prediction, expiry = await getV3_with_expiry(
            "predictions",
            {"filter[trip]": trip_id, "filter[stop]": stop_id},
            cache_ttl=10,
        )

        return {"departure_time": prediction[0]["departure_time"]}, expiry
    except Exception as e:
        print(f"Error getting predictions for trip: {e}")
        return {"departure_time": "null"}, None


# takes a carriage label and line (as a string)
# calculates age based on data from http://roster.transithistory.org/
# returns year vehicle was built or "N/A" if it cannot be found
def determineVehicleYearBuilt(vehicleId: str, line: str) -> str:
    vehicleYearBuilt = "N/A"

    for k in CARRIAGE_AGES.get(line, {}):
        first_car = k.split("-")[0]
        last_car = k.split("-")[1]
        if int(first_car) <= int(vehicleId) <= int(last_car):
            vehicleYearBuilt = CARRIAGE_AGES[line][k]
            break

    return vehicleYearBuilt


# takes a list of route ids
# uses getV3 to request real-time vehicle data for a given route id
# returns list of all vehicles
async def vehicle_data_for_routes(route_ids: list[str]):
    vehicles_to_display, _ = await vehicle_data_with_expiry_for_routes(route_ids)
    return vehicles_to_display


# same as vehicle_data_for_routes, but returns (vehicles, expiry) where expiry is when the
# underlying MBTA data leaves the in-memory cache, or None when the MBTA request failed
async def vehicle_data_with_expiry_for_routes(route_ids: list[str]):
    route_ids = normalize_custom_route_ids(route_ids)

    try:
        vehicles, expiry = await getV3_with_expiry(
            "vehicles",
            {
                "filter[route]": ",".join(sorted(route_ids)),
                "include": "stop,trip.route_pattern.name",
            },
            cache_ttl=10,
        )
    except Exception as e:
        print(f"[vehicle_data_for_routes] API error, returning empty list: {e}")
        return [], None

    # intialize empty list of vehicles to display
    vehicles_to_display = []

    holiday_train_cars = [car for car in os.environ.get("HOLIDAY_TRAIN_CARS", "").split(",") if car]
    pride_train_cars = [car for car in os.environ.get("PRIDE_TRAIN_CARS", "").split(",") if car]

    # iterate over all vehicles fetched from V3 API
    for vehicle in vehicles:
        # Skip vehicles that don't have a stop
        if vehicle["stop"] is None:
            continue

        try:
            # derive Red Line vehicle branch if needed
            custom_route = derive_custom_route_name(vehicle)

            # determine if vehicle is new
            is_new = fleet.vehicle_array_is_new(custom_route, vehicle["label"].split("-"))

            is_pride_car = any(carriage.get("label") in pride_train_cars for carriage in vehicle["carriages"])
            is_holiday_car = any(carriage.get("label") in holiday_train_cars for carriage in vehicle["carriages"])

            # get oldest car in the set and define set age as age of the oldest car
            # Skip labels that aren't numeric: the whole vehicle is dropped by the
            # except below if this raises, so a single odd label would blank a train.
            carriage_numbers = [
                int(carriage["label"]) for carriage in vehicle["carriages"] if str(carriage.get("label", "")).isdigit()
            ]
            oldestCarriageLabel = min(carriage_numbers) if carriage_numbers else None
            yearBuilt = (
                determineVehicleYearBuilt(oldestCarriageLabel, custom_route.split("-")[0])
                if oldestCarriageLabel is not None
                else "N/A"
            )

            vehicles_to_display.append(
                {
                    "vehicleId": vehicle["id"],
                    "label": vehicle["label"],
                    "route": custom_route,
                    "direction": vehicle["direction_id"],
                    "latitude": vehicle["latitude"],
                    "longitude": vehicle["longitude"],
                    "currentStatus": vehicle["current_status"],
                    "stationId": vehicle["stop"]["parent_station"]["id"],
                    "tripId": vehicle["trip"]["id"],
                    "isNewTrain": is_new,
                    "isFourCar": len(vehicle["carriages"]) == 4,
                    "carriages": vehicle["carriages"],
                    "updatedAt": vehicle["updated_at"],
                    "isPrideCar": is_pride_car,
                    "isHolidayCar": is_holiday_car,
                    "speed": vehicle["speed"],
                    "yearBuilt": yearBuilt,
                }
            )

        except Exception as e:
            eastern = pytz.timezone("US/Eastern")
            now_eastern = datetime.datetime.now(eastern)
            print(f"[{now_eastern}] Error processing vehicle {vehicle}: {e}")
            traceback.print_exc()
            continue

    return vehicles_to_display, expiry


# Trains can use a different platform than scheduled, so stops are identified by station
def parent_station_id(stop):
    return (stop.get("parent_station") or stop)["id"]


# returns (trains, expiry) for every Commuter Rail train on a trip
# These are fetched separately from the subway because Commuter Rail vehicles have no carriages, only one number
# (normally the cab car's, sometimes the locomotive's). Raises if the MBTA request fails, so that an outage isn't
# mistaken for no trains running.
async def commuter_rail_with_expiry():
    vehicles, expiry = await getV3_with_expiry(
        "vehicles",
        {"filter[route_type]": "2", "include": "stop,trip.stops"},
        cache_ttl=10,
    )

    # e.g. "1060-1800,1029-1801" -> [["1060", "1800"], ["1029", "1801"]]
    holiday_sets = [cars.split("-") for cars in os.environ.get("HOLIDAY_COMMUTER_RAIL_SETS", "").split(",") if cars]

    trains = []
    for vehicle in vehicles:
        trip = vehicle.get("trip")
        stop = vehicle.get("stop")
        if not trip or not stop or not vehicle.get("route"):
            continue
        # Without these there's nowhere to draw the train, and the app would reject it
        if (
            vehicle.get("latitude") is None
            or vehicle.get("longitude") is None
            or vehicle.get("direction_id") not in (0, 1)
            or vehicle.get("current_status") not in ("IN_TRANSIT_TO", "INCOMING_AT", "STOPPED_AT")
        ):
            continue

        holiday_set = next((cars for cars in holiday_sets if vehicle["label"] in cars), None)
        station_ids = [parent_station_id(trip_stop) for trip_stop in trip.get("stops") or []]
        trains.append(
            {
                "vehicleId": vehicle["id"],
                "label": " / ".join(holiday_set) if holiday_set else vehicle["label"],
                "route": derive_commuter_rail_route_name(vehicle["route"]["id"], station_ids),
                "direction": vehicle["direction_id"],
                "latitude": vehicle["latitude"],
                "longitude": vehicle["longitude"],
                "currentStatus": vehicle["current_status"],
                "stationId": parent_station_id(stop),
                "stationName": stop.get("name") or "",
                "tripId": trip["id"],
                "tripName": trip.get("name") or "",
                "destination": trip.get("headsign") or "",
                "updatedAt": vehicle["updated_at"],
                "speed": vehicle["speed"],
                "isHolidayCar": holiday_set is not None,
            }
        )

    return trains, expiry


# returns list of dicts for every stop in a given route, based on route_id
# ensures stops are in expected order via maybe_reverse()
async def stops_for_route(route_id):
    cache_key = f"stops:{route_id}"
    try:
        normalized_route_name = normalize_custom_route_name(route_id)
        stops = await getV3(
            "stops",
            {"filter[route]": normalized_route_name, "include": "route"},
            cache_ttl=3600,
        )
        result = maybe_reverse(
            list(
                map(
                    lambda stop: {
                        "id": stop["id"],
                        "name": stop["name"],
                        "latitude": stop["latitude"],
                        "longitude": stop["longitude"],
                        "route": stop["route"],
                    },
                    filter(
                        lambda stop: stop_belongs_to_custom_route(stop["id"], route_id, normalized_route_name),
                        stops,
                    ),
                )
            ),
            route_id,
        )
        _stale_cache[cache_key] = result  # Save for fallback
        return result
    except Exception as e:
        if cache_key in _stale_cache:
            print(f"[stops_for_route] API error for {route_id}, returning stale data: {e}")
            return _stale_cache[cache_key]
        print(f"[stops_for_route] API error for {route_id}, no stale data: {e}")
        return []


# returns list of dicts containing directional information about routes based on the given route_id
async def routes_info(route_ids):
    cache_key = f"routes:{','.join(route_ids)}"
    try:
        routes_to_return = []
        custom_route_names = [s.strip() for s in route_ids]
        routes_info = await getV3(
            "routes",
            {"filter[id]": ",".join(sorted(normalize_custom_route_ids(custom_route_names)))},
            cache_ttl=3600,
        )
        for custom_route_name in custom_route_names:
            normalized_route_name = normalize_custom_route_name(custom_route_name)
            for route in routes_info:
                if route["id"] == normalized_route_name:
                    routes_to_return.append(
                        {
                            "id": custom_route_name,
                            "directionDestinations": derive_custom_direction_destinations(
                                route, normalized_route_name, custom_route_name
                            ),
                            "directionNames": route["direction_names"],
                        }
                    )
        _stale_cache[cache_key] = routes_to_return  # Save for fallback
        return routes_to_return
    except Exception as e:
        if cache_key in _stale_cache:
            print(f"[routes_info] API error, returning stale data: {e}")
            return _stale_cache[cache_key]
        print(f"[routes_info] API error, no stale data: {e}")
        return []
