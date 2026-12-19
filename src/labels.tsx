import { Route, Train, CurrentStatus } from './types';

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
    return `${route.title ?? route.id} train ${statusLabel} ${stationName} bound for ${destinationName} with lead car ${train.label}`;
};
