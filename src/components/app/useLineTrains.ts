import { useMemo } from 'react';

import { MBTAApiReady } from '../../hooks/useMbtaApi';
import { getTrainOffset } from '../../interpolation';
import { getStationNameAndStatusForTrain } from '../../labels';
import { prerenderLine } from '../../prerender';
import { Line, Route, Train } from '../../types';
import { getTrainRoutePairsForLine } from '../util';

export interface ListedTrain {
    train: Train;
    route: Route;
    destination: string;
    place: string;
}

export interface TrainGroup {
    title: string;
    trains: ListedTrain[];
}

// Trains grouped by where they're going (or by line, for Commuter Rail), in order along the track
export const useLineTrains = (line: Line, api: MBTAApiReady): TrainGroup[] =>
    useMemo(() => {
        const { routes } = prerenderLine(line, api.stationsByRoute, api.routesInfo);
        const trains = getTrainRoutePairsForLine(api.trainsByRoute, routes)
            .map(({ train, route }) => ({
                train,
                route,
                offset: getTrainOffset(train, route) ?? 0,
            }))
            .sort((a, b) => a.offset - b.offset);

        const groups = new Map<string, ListedTrain[]>();
        trains.forEach(({ train, route }) => {
            const destination =
                train.destination || route.directionDestinations?.[train.direction] || '';
            const { stationName, statusLabel } = getStationNameAndStatusForTrain(train, route);
            const place = stationName ? `${statusLabel} ${stationName}` : 'Between stations';
            const title = route.title ?? `To ${destination}`;
            groups.set(title, [...(groups.get(title) ?? []), { train, route, destination, place }]);
        });
        return [...groups.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([title, groupTrains]) => ({ title, trains: groupTrains }));
    }, [line, api.stationsByRoute, api.routesInfo, api.trainsByRoute]);
