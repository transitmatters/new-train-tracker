import classNames from 'classnames';
import { MouseEvent, useLayoutEffect, useMemo, useState } from 'react';

import { renderTextTrainlabel } from '../labels';
import { prerenderLine } from '../prerender';

import { MBTAApiReady } from '../hooks/useMbtaApi';
import { Color, Pair, StationPositions, Line as TLine, Train } from '../types';
import { TrainDisplay, getTrainElementId } from './TrainDisplay';
import { TrainErrorBoundary } from './TrainErrorBoundary';
import { getTrainIdsAtPoint, pickTrainFromStack } from './trainStack';
import { abbreviateStationNameForMap, getRouteColor, getTrainRoutePairsForLine } from './util';

interface LineProps {
    api: MBTAApiReady;
    line: TLine;
    onSelectTrain: (train: Train) => void;
    selectedTrainId?: string;
}

const sortTrainRoutePairsByDistance = (pairs: Pair[], stationPositions: StationPositions) => {
    const distanceMap = new Map(
        pairs.map((pair) => {
            const { train } = pair;
            const station = stationPositions[train.stationId];
            if (station) {
                const { x, y } = station;
                const distance = Math.sqrt(x ** 2 + y ** 2);
                return [pair, distance];
            }
            return [pair, 0];
        })
    );
    // @ts-expect-error pair could in theory not exist in map, resulting in undefined subtraction, but unlikely
    return pairs.sort((a, b) => distanceMap.get(a) - distanceMap.get(b));
};

const LABEL_PLACEMENTS: Record<
    string,
    { x: number; y: number; textAnchor: 'start' | 'middle' | 'end' }
> = {
    left: { x: -4, y: 1.5, textAnchor: 'end' },
    right: { x: 4, y: 1.5, textAnchor: 'start' },
    above: { x: 0, y: -5, textAnchor: 'middle' },
    below: { x: 0, y: 8, textAnchor: 'middle' },
};

export const Line: React.FC<LineProps> = ({ api, line, onSelectTrain, selectedTrainId }) => {
    const { getStationLabelPosition } = line;
    const { stationsByRoute, trainsByRoute, routesInfo } = api;
    const [viewbox, setViewbox] = useState<string>();
    const [svg, setSvg] = useState<SVGSVGElement | null>(null);

    const colors: Color = {
        route: 'white',
        unfocusedRoute: '#ffffff55',
        train: line.color,
        background: line.colorSecondary,
    };

    const { routes, stationPositions, stations } = useMemo(
        () => prerenderLine(line, stationsByRoute, routesInfo),
        [line, stationsByRoute, routesInfo]
    );

    const trainRoutePairs = getTrainRoutePairsForLine(trainsByRoute, routes);
    const selectedPair = trainRoutePairs.find(({ train }) => train.vehicleId === selectedTrainId);
    const focusedRouteId = selectedPair?.route.id;
    const sortedTrainRoutePairs = sortTrainRoutePairsByDistance(trainRoutePairs, stationPositions);
    const renderedStationLabelIds = new Set();

    useLayoutEffect(() => {
        if (svg) {
            const paddingX = 2;
            const paddingY = 2;
            const bbox = svg.getBBox();
            const x = bbox.x - paddingX;
            const width = bbox.width + paddingX * 2;
            const y = bbox.y - paddingY;
            const height = bbox.height + paddingY * 2;
            setViewbox(`${x} ${y} ${width} ${height}`);
            // Set on the map itself, since there can be more than one on the page
            svg.style.setProperty('--line-bbox-height', height.toString());
            svg.style.setProperty('--line-bbox-width', width.toString());
        }
    }, [svg]);

    const renderLine = () => {
        const pathsByRoute = Object.entries(routes).map(([routeId, { pathDirective }]) => {
            const routeColor = getRouteColor(colors, routeId, focusedRouteId);
            return <path key={routeId} d={pathDirective} stroke={routeColor} fill="transparent" />;
        });
        return <>{pathsByRoute}</>;
    };

    const renderStationDots = () => {
        return Object.entries(routes)
            .map(([routeId, { stationPositions }]) => {
                const routeColor = getRouteColor(colors, routeId, focusedRouteId);
                if (stationPositions) {
                    return Object.entries(stationPositions).map(([stationId, pos]) => {
                        return (
                            <circle
                                cx={0}
                                cy={0}
                                r={1}
                                key={`${routeId}-${stationId}-dot`}
                                transform={`translate(${pos.x}, ${pos.y})`}
                                fill={routeColor}
                            />
                        );
                    });
                }
            })
            .flat();
    };

    const handleTap = (event: MouseEvent, tappedTrain: Train) => {
        const ids = getTrainIdsAtPoint(event.clientX, event.clientY);
        // The last one drawn is on top
        const stack = sortedTrainRoutePairs
            .map(({ train }) => train)
            .filter(({ vehicleId }) => ids.has(vehicleId))
            .reverse();
        const pickedId = pickTrainFromStack(
            stack.map(({ vehicleId }) => vehicleId),
            selectedTrainId
        );
        onSelectTrain(stack.find(({ vehicleId }) => vehicleId === pickedId) ?? tappedTrain);
    };

    const renderTrains = () => {
        return sortedTrainRoutePairs.map(({ train, route }) => (
            <TrainErrorBoundary
                key={train.label}
                resetKey={`${train.stationId} ${train.latitude} ${train.longitude}`}
            >
                <TrainDisplay
                    train={train}
                    route={route}
                    colors={colors}
                    onSelect={onSelectTrain}
                    onTap={handleTap}
                    isSelected={train.vehicleId === selectedTrainId}
                />
            </TrainErrorBoundary>
        ));
    };

    // The selected train again, over any others in the same place. It's a copy so that the trains
    // keep their order, which taps go through, and it lets those taps past.
    const renderSelectedTrainOnTop = () =>
        selectedPair && (
            <use href={`#${getTrainElementId(selectedPair.train)}`} pointerEvents="none" />
        );

    // The end of one line can be right where the focused line's names go (Newburyport, next to Rockport)
    const isBehindFocusedLabels = (routeId: string, pos: { x: number; y: number }) =>
        focusedRouteId !== undefined &&
        routeId !== focusedRouteId &&
        Object.values(routes[focusedRouteId]?.stationPositions ?? {}).some(
            (focused) => Math.abs(focused.x - pos.x) < 25 && Math.abs(focused.y - pos.y) < 8
        );

    const renderStationLabelsForRouteId = (routeId: string) => {
        const { stationPositions, labelGroup } = routes[routeId];
        const isRouteFocused = routeId === focusedRouteId;
        if (stationPositions) {
            return Object.entries(stationPositions).map(([stationId, pos]) => {
                const labelId = `${labelGroup}-${stationId}`;
                if (renderedStationLabelIds.has(labelId)) {
                    return null;
                }
                const labelPosition = getStationLabelPosition({
                    stationId,
                    routeId,
                    isRouteFocused,
                });
                if (
                    (labelPosition === 'above' || labelPosition === 'below') &&
                    isBehindFocusedLabels(routeId, pos)
                ) {
                    return null;
                }
                const stationName =
                    stations[stationId] && abbreviateStationNameForMap(stations[stationId].name);
                if (labelPosition && stationName) {
                    renderedStationLabelIds.add(labelId);
                    return (
                        <text
                            key={`station-label-${stationId}`}
                            fontSize={4}
                            fill={colors.route}
                            {...LABEL_PLACEMENTS[labelPosition]}
                            aria-hidden="true"
                            transform={`translate(${pos.x}, ${pos.y})`}
                        >
                            {stationName}
                        </text>
                    );
                }
                return null;
            });
        }
    };

    const renderLabelsForUnfocusedStations = () => {
        return Object.keys(routes)
            .filter((routeId) => routeId !== focusedRouteId)
            .map(renderStationLabelsForRouteId);
    };

    const renderLabelsForFocusedStations = () => {
        if (focusedRouteId) {
            return renderStationLabelsForRouteId(focusedRouteId);
        }
        return null;
    };

    const renderTrainsForScreenreader = () => {
        return (
            <ul
                className="screenreader-only"
                aria-label={
                    line.name === 'CR'
                        ? 'Trains on the Commuter Rail'
                        : `Trains on the ${line.name} Line`
                }
            >
                {sortedTrainRoutePairs.map(({ train, route }) => (
                    <li key={train.tripId}>{renderTextTrainlabel(train, route)}</li>
                ))}
            </ul>
        );
    };

    return (
        <div className={classNames('line-pane', line.name.toLowerCase())}>
            <svg ref={setSvg} viewBox={viewbox} aria-hidden="true" preserveAspectRatio="xMidYMin">
                {renderLine()}
                {renderLabelsForUnfocusedStations()}
                {renderStationDots()}
                {renderTrains()}
                {renderSelectedTrainOnTop()}
                {renderLabelsForFocusedStations()}
            </svg>
            {renderTrainsForScreenreader()}
        </div>
    );
};
