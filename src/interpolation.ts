import { Route, Segment, Station, Train } from './types';

const geoDistance = (from: Station | Train, to: Station | Train) => {
    return Math.sqrt((from.latitude - to.latitude) ** 2 + (from.longitude - to.longitude) ** 2);
};

const getTrainDistanceFraction = (fromStation: Station, toStation: Station, train: Train) => {
    const trainDistance = geoDistance(fromStation, train);
    const totalDistance = geoDistance(fromStation, toStation);
    return Math.min(1, trainDistance / totalDistance);
};

export const interpolateTrainOffset = (train: Train, stations: Station[] | undefined) => {
    const { stationId, direction, currentStatus } = train;
    const toStation = stations?.find((station) => station.id === stationId);
    if (!toStation) {
        // The train is leaving its specified route; this can happen e.g. when a Green-B train
        // turns around at Park but is perceived to be moving toward Government Center.
        const closestStation = stations?.reduce(
            (best, next) => {
                const distance = geoDistance(train, next);
                if (distance < best.distance) {
                    return {
                        station: next,
                        distance,
                    };
                }
                return best;
            },
            { distance: Infinity, station: undefined as Station | undefined }
        ).station;

        return closestStation?.offset;
    }
    // If we get here, stations exists. We either have a valid stationId or we've already exited
    if (currentStatus !== 'STOPPED_AT' && stations) {
        const indexOfStation = stations.indexOf(toStation);
        const fromStation =
            direction === 0 ? stations[indexOfStation - 1] : stations[indexOfStation + 1];

        if (fromStation) {
            const fromOffset = fromStation.offset;
            const toOffset = toStation.offset;
            const offsetDistance = toOffset - fromOffset;

            const trainDistanceFraction = getTrainDistanceFraction(fromStation, toStation, train);

            return fromOffset + trainDistanceFraction * offsetDistance;
        }
    }
    return toStation.offset;
};

export const createInterpolatorForSegments = (segments: Segment[]) => {
    return (partialLength: number) => {
        let accumulatedLength = 0;
        let ptr = 0;
        while (accumulatedLength <= partialLength) {
            accumulatedLength += segments[ptr].length;
            if (accumulatedLength < partialLength) {
                if (ptr < segments.length - 1) {
                    ++ptr;
                } else {
                    throw new Error('Ran out of track while mapping position to segment!');
                }
            } else {
                break;
            }
        }
        const segment = segments[ptr];
        const overshootWithinSegment = accumulatedLength - partialLength;
        return segment.get(1 - overshootWithinSegment / segment.length);
    };
};

/*
Places a train at the closest point on the straight lines between stations, ignoring which station
it's headed to. interpolateTrainOffset assumes a train just left the station before that one, which
isn't true of one that skips stations.
*/
export const projectTrainOffset = (
    train: Pick<Train, 'latitude' | 'longitude'>,
    stations: Station[] | undefined
) => {
    // A degree of longitude is shorter than one of latitude
    const longitudeScale = Math.cos((train.latitude * Math.PI) / 180);
    const toRelative = ({ latitude, longitude }: Station) => ({
        x: (longitude - train.longitude) * longitudeScale,
        y: latitude - train.latitude,
    });

    let closest: { offset: number; distance: number } | undefined;
    stations?.slice(1).forEach((to, index) => {
        const from = stations[index];
        const a = toRelative(from);
        const b = toRelative(to);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const fraction = Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / (dx ** 2 + dy ** 2)));
        const distance = Math.hypot(a.x + fraction * dx, a.y + fraction * dy);
        if (!closest || distance < closest.distance) {
            closest = { offset: from.offset + fraction * (to.offset - from.offset), distance };
        }
    });
    return closest?.offset;
};

export const getTrainOffset = (train: Train, route: Route) =>
    route.positionsTrainsByLocation
        ? projectTrainOffset(train, route.stations)
        : interpolateTrainOffset(train, route.stations);
