import { Route, Train, CurrentStatus } from './types';

// Subway routes as riders know them. These aren't route titles, which also change how the visible
// train list is grouped. Commuter Rail routes have titles already.
const SUBWAY_ROUTE_NAMES: Record<string, string> = {
    'Green-B': 'Green Line B branch',
    'Green-C': 'Green Line C branch',
    'Green-D': 'Green Line D branch',
    'Green-E': 'Green Line E branch',
    Orange: 'Orange Line',
    'Red-A': 'Red Line Ashmont branch',
    'Red-B': 'Red Line Braintree branch',
    Blue: 'Blue Line',
    Mattapan: 'Mattapan Line',
};

const getRouteName = ({ id = '', title }: Route) => title ?? SUBWAY_ROUTE_NAMES[id] ?? id;

const abbreviateStationName = (station: string) =>
    station
        .replace('Boston University', 'BU')
        .replace('Hynes Convention Center', 'Hynes')
        .replace('Government Center', "Gov't Center")
        .replace('Northeastern University', 'Northeastern')
        .replace('Museum of Fine Arts', 'MFA')
        .replace('Massachusetts Avenue', 'Mass Ave');

const getReadableStatusLabel = (status: CurrentStatus) => {
    if (status === 'INCOMING_AT' || status === 'IN_TRANSIT_TO') {
        return 'Near';
    }
    if (status === 'STOPPED_AT') {
        return 'At';
    }
    return '';
};

export const getStationNameAndStatusForTrain = (train: Train, route: Route) => {
    const { stations } = route;
    const nearStationName =
        stations?.find((st) => st.id === train.stationId)?.name || train.stationName;
    if (!nearStationName) {
        return { stationName: null, statusLabel: null };
    }
    const stationName = abbreviateStationName(nearStationName);
    const statusLabel = getReadableStatusLabel(train.currentStatus);
    return { stationName, statusLabel };
};

export const renderTextTrainlabel = (train: Train, route: Route) => {
    const { directionDestinations } = route;
    const { stationName, statusLabel } = getStationNameAndStatusForTrain(train, route);
    if (!stationName) {
        return null;
    }
    const destinationName = train.destination || directionDestinations?.[train.direction];
    return `${getRouteName(route)} train ${statusLabel} ${stationName} bound for ${destinationName} with lead car ${train.label}`;
};
