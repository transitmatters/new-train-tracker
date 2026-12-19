import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { TrophySpin } from 'react-loading-indicators';

import { useCategorySearchParam } from '../../hooks/searchParams';
import { useLastSightingByLine } from '../../hooks/useLastSighting';
import { Line } from '../Line';
import { CATEGORIES, LINE_TITLES } from './names';
import { LineView } from './useLineView';

dayjs.extend(relativeTime);

const EmptyState: React.FC<{ view: LineView }> = ({ view }) => {
    const [, setCategory] = useCategorySearchParam();
    const sighting = useLastSightingByLine(view.line.name);
    const { category, group, line } = view;
    const busyGroup = group?.busyGroup;
    const isFiltered = category !== 'vehicles';

    const renderMessage = () => {
        if (category === 'new_vehicles' && sighting) {
            const ago = dayjs(sighting.time).fromNow();
            return `A new ${LINE_TITLES[line.name]} train (#${sighting.car}) was last seen ${ago}.`;
        }
        if (isFiltered) {
            const label = CATEGORIES.find(({ key }) => key === category)?.label.toLowerCase();
            return `No ${label} trains here right now.`;
        }
        return busyGroup
            ? 'No trains here right now.'
            : 'No trains here right now. Service may have ended for the night.';
    };

    return (
        <div className="app-empty">
            <p>{renderMessage()}</p>
            {group && busyGroup && (
                <button
                    type="button"
                    className="app-button"
                    onClick={() => group.onSelect(busyGroup.id)}
                >
                    Go to {busyGroup.label}
                </button>
            )}
            {isFiltered && !busyGroup && (
                <button
                    type="button"
                    className="app-button"
                    onClick={() => setCategory('vehicles')}
                >
                    Show all trains
                </button>
            )}
        </div>
    );
};

// The map, or whatever explains why there isn't one
export const LineMap: React.FC<{ view: LineView }> = ({ view }) => {
    if (view.status === 'loading') {
        return (
            <div className="app-empty">
                <TrophySpin color="white" size="medium" text="Loading trains" />
            </div>
        );
    }
    if (view.status === 'unavailable') {
        return (
            <div className="app-empty">
                <p>Can't reach the MBTA's train data. This will keep trying.</p>
            </div>
        );
    }
    if (view.count === 0) {
        return <EmptyState view={view} />;
    }
    return (
        <Line
            key={`${view.line.name}-${view.group?.id}`}
            line={view.line}
            api={view.api}
            onSelectTrain={({ vehicleId }) => view.onSelectTrain(vehicleId)}
            selectedTrainId={view.selectedTrain?.train.vehicleId}
        />
    );
};
