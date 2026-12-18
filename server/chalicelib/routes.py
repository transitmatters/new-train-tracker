"""
routes.py provides functions dealing with route data manipulation
"""

GREEN_ROUTE_IDS = [
    "Green-B",
    "Green-C",
    "Green-D",
    "Green-E",
]

DEFAULT_ROUTE_IDS = [
    "Orange",
    "Blue",
    "Red-A",
    "Red-B",
    *GREEN_ROUTE_IDS,
]

SILVER_ROUTE_IDS = [
    "741",
    "742",
    "743",
    "751",
    "749",
    "746",
]

RED_A_STOP_IDS = [
    "70085",
    "70086",
    "70087",
    "70088",
    "70089",
    "70090",
    "70091",
    "70092",
    "70093",
    "70094",
]


# "normalizes" route id by aggregating "Red-A" and "Red-B" ids into "Red"
def normalize_custom_route_name(route_id):
    return "Red" if route_id in ("Red-A", "Red-B") else route_id


# takes a list of route ids
# returns a "normalized" set of route ids
def normalize_custom_route_ids(route_ids):
    return set(map(normalize_custom_route_name, route_ids))


# derives custom route id for Red Line vehicles
# purpose is to determine if Red Line vehicle is part of Ashmont or Braintree line
# takes no action on Green or Orangle Line vehicles
def derive_custom_route_name(vehicle):
    default_route_id = vehicle["route"]["id"]
    if default_route_id == "Red":
        # First try to figure it out by route pattern
        try:
            route_pattern_name = vehicle["trip"]["route_pattern"]["name"]
            return "Red-A" if "Ashmont" in route_pattern_name else "Red-B"
        except Exception:
            pass
        # Second try to figure it out by whether its stop status is on the Ashmont branch
        try:
            if vehicle["stop"]["id"] in RED_A_STOP_IDS:
                return "Red-A"
            return "Red-B"
        except Exception:
            pass

        # If that all fails, RIP
    return default_route_id


# Commuter Rail branches that the MBTA doesn't give their own route, by the prefix of the station ids only they have
COMMUTER_RAIL_BRANCHES = {
    "place-GB-": "CR-Rockport",
    "place-FS-": "CR-Foxboro",
    "place-SB-": "CR-Stoughton",
    "place-FRS-": "CR-FallRiver",
}


# derives custom route id for Commuter Rail trains on a branch, given the ids of the stations on their trip
def derive_commuter_rail_route_name(route_id, station_ids):
    for prefix, branch_route_id in COMMUTER_RAIL_BRANCHES.items():
        if any(station_id.startswith(prefix) for station_id in station_ids):
            return branch_route_id
    return route_id


# determines line terminus for custom Red Line routes
def derive_custom_direction_destinations(route, normalized_route_name, custom_route_name):
    if normalized_route_name == "Red":
        if custom_route_name == "Red-A":
            return ["Ashmont", "Alewife"]
        else:
            return ["Braintree", "Alewife"]
    return route["direction_destinations"]


# determines if a given stop id is in the Red Line Ashmont branch or Braintree branch
def stop_belongs_to_custom_route(stop_id, custom_route_name, normalized_route_name):
    if normalized_route_name != "Red":
        return True
    if custom_route_name == "Red-A":
        return stop_id not in (
            "place-nqncy",
            "place-wlsta",
            "place-qnctr",
            "place-qamnl",
            "place-brntn",
        )
    if custom_route_name == "Red-B":
        return stop_id not in (
            "place-shmnl",
            "place-fldcr",
            "place-smmnl",
            "place-asmnl",
        )
    return True


def get_line_for_route(route):
    return route.split("-")[0]
