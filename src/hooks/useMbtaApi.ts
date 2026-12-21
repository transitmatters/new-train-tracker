/*
React hook that provides data from the MBTA API.

The fetch and filter layer lives in ./mbtaApi so it can be unit tested without
a react-query harness.
*/

import { useMemo } from 'react';

import { Line, Route, Station, Train, VehicleCategory } from '../types';
import { ONE_DAY, FIFTEEN_SECONDS } from '../constants';
import { useQueries, useQuery, useQueryClient, UseQueryResult } from '@tanstack/react-query';
import {
    MBTAApiResponse,
    filterTrains,
    getRoutesInfo,
    getStationsForRoute,
    getTrainPositions,
} from './mbtaApi';

export type { MBTAApi, MBTAApiReady, MBTAApiResponse } from './mbtaApi';

// For what the map can't be drawn without, and that nothing else would ask for again. Backs off to
// one try every 30s, since CloudFront doesn't cache errors and each try is another Lambda call.
const KEEP_RETRYING = {
    retry: true,
    retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),
};

// Whether to stop showing a request as loading, about 7 seconds in or as soon as it's offline. It's
// still being tried: isFetched covers the trains, which give up and start over at the next poll.
const isFailing = ({ data, failureCount, isFetched, isPaused }: UseQueryResult) =>
    !data && (failureCount > 3 || isFetched || isPaused);

export const useMbtaApi = (
    lines: Line[],
    vehiclesAge: VehicleCategory = 'new_vehicles'
): MBTAApiResponse => {
    const routeNames = lines
        .map((line) => Object.keys(line.routes))
        .reduce((a, b) => [...a, ...b], [])
        .sort((a, b) => (a > b ? 1 : -1));

    const routeNamesKey = routeNames.join(',');
    const queryClient = useQueryClient();

    // Get all trains for all routes
    const trainsQuery = useQuery({
        queryKey: ['getTrains', routeNames],
        queryFn: () => getTrainPositions(routeNames),
        // if routeNames is empty, don't make the request
        enabled: !!routeNames,
        staleTime: FIFTEEN_SECONDS,
        refetchInterval: FIFTEEN_SECONDS,
        // Once there are trains to show, the next poll is the retry. CloudFront doesn't cache errors, so
        // trying any sooner would multiply Lambda calls and MBTA requests during an outage.
        retry: (failureCount) =>
            failureCount < 3 && !queryClient.getQueryData(['getTrains', routeNames]),
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    });
    const allTrains = trainsQuery.data;

    const trainsByRoute = useMemo(() => {
        const nextTrainsByRoute: Record<string, Train[]> = {};
        routeNames.forEach((routeName) => {
            nextTrainsByRoute[routeName] = [];
        });
        // if allTrains is empty or null, return null
        if (!allTrains) {
            return null;
        }
        // filter trains by selected vehiclesAge
        filterTrains(allTrains, vehiclesAge).forEach((train) =>
            nextTrainsByRoute[train.route]?.push(train)
        );
        return nextTrainsByRoute;
    }, [allTrains, routeNames, vehiclesAge]);

    // One query per route, so a failure only means asking again for that route's stops
    const { stationsByRoute, isFailingStations } = useQueries({
        queries: routeNames.map((routeName) => ({
            queryKey: ['getStations', routeName],
            queryFn: () => getStationsForRoute(routeName),
            staleTime: ONE_DAY,
            ...KEEP_RETRYING,
        })),
        combine: (results) => {
            const loaded: Record<string, Station[]> = {};
            results.forEach(({ data }, index) => {
                if (data) {
                    loaded[routeNames[index]] = data;
                }
            });
            return {
                stationsByRoute: results.every(({ data }) => data) ? loaded : null,
                isFailingStations: results.some(isFailing),
            };
        },
    });

    const routesInfoQuery = useQuery({
        queryKey: ['getRoutesInfo', routeNamesKey],
        queryFn: async () => {
            const nextRoutesInfo: Record<string, Route> = {};
            const routes = await getRoutesInfo(routeNames);
            routes.forEach((route: Route) => {
                if (route.id) {
                    nextRoutesInfo[route.id] = route;
                }
            });
            return nextRoutesInfo;
        },
        enabled: !!routeNames && routeNames.length > 0,
        staleTime: ONE_DAY,
        ...KEEP_RETRYING,
    });
    const routesInfo = routesInfoQuery.data ?? null;

    if (stationsByRoute && trainsByRoute && routesInfo) {
        return { routesInfo, stationsByRoute, trainsByRoute, isReady: true };
    }
    return {
        routesInfo,
        stationsByRoute,
        trainsByRoute,
        isReady: false,
        isUnavailable: isFailingStations || isFailing(trainsQuery) || isFailing(routesInfoQuery),
    };
};
