"""
app.py defines backend routes provided by the Chalice framework

"""

import os
import json
import time
import asyncio

from chalicelib import last_seen, mbta_api, healthcheck as statuscheck
from datadog_lambda.wrapper import datadog_lambda_wrapper
from chalice import Chalice, CORSConfig, ConvertToMiddleware, Response, Cron

app = Chalice(app_name="new-train-tracker")

localhost = "localhost:5173"
TM_CORS_HOST = os.environ.get("TM_CORS_HOST", localhost)

# Beta RUM adds these headers to link browser requests to backend traces.
DD_TRACE_HEADERS = [
    "x-datadog-trace-id",
    "x-datadog-parent-id",
    "x-datadog-origin",
    "x-datadog-sampling-priority",
    "traceparent",
    "tracestate",
]

if localhost not in TM_CORS_HOST:
    app.register_middleware(ConvertToMiddleware(datadog_lambda_wrapper))
    cors_config = CORSConfig(allow_origin=f"https://{TM_CORS_HOST}", allow_headers=DD_TRACE_HEADERS, max_age=3600)
else:
    cors_config = CORSConfig(allow_origin="*", max_age=3600)


# Cache-Control for real-time data. Shared caches (the CloudFront distribution in front of this API) may only keep a
# response until the MBTA data it was built from leaves the in-memory cache in mbta_api, so nobody is shown older
# data than a warm Lambda would return. Failed MBTA requests (expiry None) are never cached.
def realtime_cache_control(expiry, browser_max_age):
    remaining = int(expiry - time.time()) if expiry is not None else 0
    if remaining < 1:
        return "no-store"
    return f"public, max-age={min(browser_max_age, remaining)}, s-maxage={remaining}, must-revalidate"


# Cache-Control for stops and route info, which rarely change, so they're kept for 7 days. An empty list is more likely
# to be a problem on the MBTA's side than the real answer, so it isn't kept at all.
def static_cache_control(data):
    return "public, max-age=604800" if data else "no-store"


# Response for when the MBTA request failed and there's nothing to fall back on. An empty list would look like real
# data, so this has to be an error: the frontend keeps what it already has and tries again.
def mbta_error_response(name, error):
    print(f"[{name}] API error: {error!r}")
    return Response(
        json.dumps({"error": "MBTA data is unavailable"}),
        status_code=502,
        headers={"Content-Type": "application/json", "Cache-Control": "no-store"},
    )


# takes a comma-delimited string of route ids
@app.route("/trains/{route_ids_string}", cors=cors_config)
def trains(route_ids_string):
    route_ids = route_ids_string.split(",")
    try:
        vehicle_data, expiry = asyncio.run(mbta_api.vehicle_data_with_expiry_for_routes(route_ids))
    except Exception as e:
        return mbta_error_response("trains", e)
    # Every client polls the same URL, so CloudFront can share one response between them while the data is fresh
    return Response(json.dumps(vehicle_data), headers={"Cache-Control": realtime_cache_control(expiry, 5)})


# returns every Commuter Rail train
# Cost: the frontend polls this every 15s only while the CR tab is open (every 5 minutes otherwise), and CloudFront
# shares each response between clients, so it adds at most about one Lambda call per 10s per edge location.
@app.route("/commuter-rail", cors=cors_config)
def commuter_rail():
    try:
        trains, expiry = asyncio.run(mbta_api.commuter_rail_with_expiry())
    except Exception as e:
        return mbta_error_response("commuter_rail", e)
    return Response(
        json.dumps(trains),
        headers={"Content-Type": "application/json", "Cache-Control": realtime_cache_control(expiry, 5)},
    )


# takes a single route id
# returns a JSON object containing all stops in route
@app.route("/stops/{route_id}", cors=cors_config)
def stops(route_id):
    try:
        stop_data = asyncio.run(mbta_api.stops_for_route(route_id))
    except Exception as e:
        return mbta_error_response(f"stops/{route_id}", e)
    return Response(
        json.dumps(stop_data),
        headers={"Content-Type": "application/json", "Cache-Control": static_cache_control(stop_data)},
    )


# takes a comma-delimited string of route ids
# returns a JSON object containing all routes with directional information
@app.route("/routes/{route_ids_string}", cors=cors_config)
def routes(route_ids_string):
    route_ids = route_ids_string.split(",")
    try:
        route_data = asyncio.run(mbta_api.routes_info(route_ids))
    except Exception as e:
        return mbta_error_response("routes", e)
    return Response(
        json.dumps(route_data),
        headers={"Content-Type": "application/json", "Cache-Control": static_cache_control(route_data)},
    )


# takes a single trip id
# returns the predicted departure of said trip from a given stop
@app.route("/predictions/{trip_id}/{stop_id}", cors=cors_config)
def vehicles(trip_id, stop_id):
    departure, expiry = asyncio.run(mbta_api.trip_departure_predictions(trip_id, stop_id))
    return Response(
        json.dumps(departure),
        headers={"Content-Type": "application/json", "Cache-Control": realtime_cache_control(expiry, 10)},
    )


@app.schedule(Cron("0/10", "0-6,9-23", "*", "*", "?", "*"))
def update_last_seen(event):
    last_seen.update_recent_sightings()


@app.route("/healthcheck", cors=cors_config)
def healthcheck():
    return statuscheck.run()


def get_static_data():
    with open("./src/static_data.json") as f:
        static_data = json.load(f)
    return static_data


def get_port():
    env_port = os.environ.get("PORT")
    if env_port is not None:
        return int(env_port)
    return 5555


def get_debug():
    return os.environ.get("NODE_ENV") != "production"
