import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { buildCommuterRailApi } from '../commuterRail';
import { APP_DATA_BASE_PATH, FIFTEEN_SECONDS, FIVE_MINUTES } from '../constants';
import { CommuterRailTrain, VehicleCategory } from '../types';
import { filterTrains } from './mbtaApi';

const isRecord = (data: unknown): data is Record<string, unknown> =>
    typeof data === 'object' && data !== null;

const isCommuterRailTrain = (data: unknown): data is CommuterRailTrain =>
    isRecord(data) &&
    [
        data.vehicleId,
        data.label,
        data.route,
        data.stationId,
        data.tripId,
        data.tripName,
        data.updatedAt,
        data.stationName,
        data.destination,
    ].every((value) => typeof value === 'string') &&
    (data.direction === 0 || data.direction === 1) &&
    typeof data.latitude === 'number' &&
    typeof data.longitude === 'number' &&
    (data.speed === null || typeof data.speed === 'number') &&
    (data.currentStatus === 'IN_TRANSIT_TO' ||
        data.currentStatus === 'INCOMING_AT' ||
        data.currentStatus === 'STOPPED_AT') &&
    typeof data.isHolidayCar === 'boolean';

const getCommuterRailTrains = async (): Promise<CommuterRailTrain[]> => {
    const res = await fetch(`${APP_DATA_BASE_PATH}/commuter-rail`);
    if (!res.ok) {
        throw new Error(`Failed to fetch Commuter Rail trains: ${res.status} ${res.statusText}`);
    }
    const data: unknown = await res.json();
    if (!Array.isArray(data)) {
        throw new Error('Invalid Commuter Rail data received');
    }
    // One train the MBTA sent oddly shouldn't hide the rest. If none are usable, though, the
    // format has changed, and that shouldn't look like no trains running.
    const trains = data.filter(isCommuterRailTrain);
    if (data.length > 0 && trains.length === 0) {
        throw new Error('Invalid Commuter Rail data received');
    }
    return trains;
};

// Positions are only polled while the CR tab is open. The rest of the time this just keeps the
// tab's train count roughly current, which doesn't justify doubling the API requests per visitor.
export const useCommuterRail = (isSelected: boolean, category: VehicleCategory) => {
    const interval = isSelected ? FIFTEEN_SECONDS : FIVE_MINUTES;
    const { data, isError } = useQuery({
        queryKey: ['getCommuterRail'],
        queryFn: getCommuterRailTrains,
        staleTime: interval,
        refetchInterval: interval,
    });

    const api = useMemo(() => {
        const { trainsByRoute, ...rest } = buildCommuterRailApi(data ?? []);
        return {
            ...rest,
            trainsByRoute: Object.fromEntries(
                Object.entries(trainsByRoute).map(([routeId, trains]) => [
                    routeId,
                    filterTrains(trains, category),
                ])
            ),
        };
    }, [data, category]);
    return { api, isLoading: !data && !isError, isUnavailable: !data && isError };
};
