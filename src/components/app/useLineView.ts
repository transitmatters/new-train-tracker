import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { commuterRailGroups } from '../../commuterRail';
import { useCommuterRail } from '../../hooks/useCommuterRail';
import { filterTrains } from '../../hooks/mbtaApi';
import { MBTAApiReady, MBTAApiResponse } from '../../hooks/useMbtaApi';
import { Line, LineName, VehicleCategory } from '../../types';
import { getTrainRoutePairsForLine } from '../util';
import { ListedTrain, TrainGroup, useLineTrains } from './useLineTrains';

type GroupId = (typeof commuterRailGroups)[number]['id'];

interface LineViewOptions {
    lines: Line[];
    selectedLine: Line;
    subwayApi: MBTAApiResponse;
    commuterRail: ReturnType<typeof useCommuterRail>;
    category: VehicleCategory;
    // Keeps the Commuter Rail as one line, for screens with room for all of it
    isShowingAllGroups: boolean;
}

export interface LineView {
    line: Line;
    api: MBTAApiReady;
    status: 'loading' | 'unavailable' | 'ready';
    category: VehicleCategory;
    count: number;
    // Only the Commuter Rail is split into groups
    group?: {
        id: GroupId;
        onSelect: (id: GroupId) => void;
        // Where there are trains to see, if this group has none
        busyGroup?: { id: GroupId; label: string };
    };
    selectedTrain?: ListedTrain;
    onSelectTrain: (vehicleId: string | undefined) => void;
}

const EMPTY_API: MBTAApiReady = {
    routesInfo: {},
    stationsByRoute: {},
    trainsByRoute: {},
    isReady: true,
};

export const countTrains = (line: Line, api: MBTAApiReady) =>
    getTrainRoutePairsForLine(api.trainsByRoute, line.routes).length;

// What the current line has to show, and which of its trains is selected
export const useLineView = ({
    lines,
    selectedLine,
    subwayApi,
    commuterRail,
    category,
    isShowingAllGroups,
}: LineViewOptions) => {
    const [, setSearchParams] = useSearchParams();
    // The group picked, or else the one opened on, so it doesn't change under the user as trains
    // come and go. The one opened on is kept per category: the holiday train may be elsewhere.
    const [groupId, setGroupId] = useState<GroupId>();
    const [openedOn, setOpenedOn] = useState<{ category: VehicleCategory; id: GroupId }>();
    const crCategory = category === 'holiday' ? 'holiday' : 'vehicles';
    const busyGroup = commuterRailGroups.find(
        ({ line }) => countTrains(line, commuterRail.api) > 0
    );
    const keptGroupId = groupId ?? (openedOn?.category === crCategory ? openedOn.id : undefined);
    const isChoosingGroup =
        selectedLine.name === 'CR' &&
        !isShowingAllGroups &&
        !keptGroupId &&
        !commuterRail.isLoading &&
        !commuterRail.isUnavailable;

    useEffect(() => {
        if (isChoosingGroup && busyGroup) {
            setOpenedOn({ category: crCategory, id: busyGroup.id });
        }
    }, [isChoosingGroup, busyGroup, crCategory]);
    const [selectedTrainId, setSelectedTrainId] = useState<string>();

    const getView = (line: Line): LineView => {
        const onSelectTrain = setSelectedTrainId;
        if (line.name === 'CR') {
            const { api, isLoading, isUnavailable } = commuterRail;
            const status = isLoading ? 'loading' : isUnavailable ? 'unavailable' : 'ready';
            if (isShowingAllGroups) {
                const count = countTrains(line, api);
                return { line, api, status, category: crCategory, count, onSelectTrain };
            }
            // Until one is picked, open on a group with trains. There may only be one holiday train.
            const group =
                commuterRailGroups.find(({ id }) => id === keptGroupId) ??
                busyGroup ??
                commuterRailGroups[0];
            return {
                line: group.line,
                api,
                status,
                category: crCategory,
                count: countTrains(group.line, api),
                group: {
                    id: group.id,
                    busyGroup,
                    onSelect: (id) => {
                        setGroupId(id);
                        setSelectedTrainId(undefined);
                    },
                },
                onSelectTrain,
            };
        }
        const api = subwayApi.isReady ? subwayApi : EMPTY_API;
        const status = subwayApi.isReady
            ? 'ready'
            : subwayApi.isUnavailable
              ? 'unavailable'
              : 'loading';
        return {
            line,
            api,
            status,
            category,
            count: countTrains(line, api),
            onSelectTrain,
        };
    };

    const baseView = getView(selectedLine);
    const groups: TrainGroup[] = useLineTrains(baseView.line, baseView.api);
    const selectedTrain = groups
        .flatMap(({ trains }) => trains)
        .find(({ train }) => train.vehicleId === selectedTrainId);

    // The Commuter Rail page has no New, Old or Pride filters, so it shows every train for those. On
    // the other lines' pages its tab follows the filter like the rest do, and none are new or pride.
    const countCommuterRailTrains = (line: Line) => {
        const trains = getTrainRoutePairsForLine(commuterRail.api.trainsByRoute, line.routes).map(
            ({ train }) => train
        );
        return selectedLine.name === 'CR' ? trains.length : filterTrains(trains, category).length;
    };

    const goToLine = (name: LineName) => {
        setSelectedTrainId(undefined);
        setSearchParams((params) => {
            params.set('line', name);
            return params;
        });
    };

    return {
        view: { ...baseView, selectedTrain },
        groups,
        goToLine,
        // Counts for whole lines, where the view only has the current Commuter Rail group
        counts: new Map(
            lines.map((line) => [
                line.name,
                line.name === 'CR'
                    ? countCommuterRailTrains(line)
                    : countTrains(line, getView(line).api),
            ])
        ),
    };
};
