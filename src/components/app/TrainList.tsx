import { Snowflake, X } from 'lucide-react';

import { commuterRailGroups } from '../../commuterRail';
import { isCategoryInSeason } from '../../seasons';
import { LINE_TITLES, pluralizeTrains } from './names';
import { TrainGroup } from './useLineTrains';
import { LineView } from './useLineView';

// For the sheet the list opens in on phones
export const TrainListHeading: React.FC<{ view: LineView; onClose: () => void }> = ({
    view,
    onClose,
}) => {
    const groupLabel = commuterRailGroups.find(({ id }) => id === view.group?.id)?.label;
    return (
        <div className="app-sheet-title">
            <div>
                <h2>{LINE_TITLES[view.line.name]}</h2>
                <p>
                    {pluralizeTrains(view.count)}
                    {groupLabel && `, ${groupLabel}`}
                </p>
            </div>
            <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
                <X className="app-icon" />
            </button>
        </div>
    );
};

export const TrainList: React.FC<{ view: LineView; groups: TrainGroup[] }> = ({ view, groups }) => {
    return (
        <div className="app-list">
            {groups.map(({ title, trains }) => (
                <section key={title}>
                    <h3>{title}</h3>
                    <ul>
                        {trains.map(({ train, route, destination, place }) => (
                            <li key={train.vehicleId}>
                                <button
                                    type="button"
                                    onClick={() => view.onSelectTrain(train.vehicleId)}
                                >
                                    <span className="app-list-place">
                                        {place}
                                        {route.title && <small>to {destination}</small>}
                                    </span>
                                    {train.isHolidayCar && isCategoryInSeason('holiday') && (
                                        <span className="app-list-holiday" title="Holiday train">
                                            <Snowflake className="app-icon" />
                                            <span className="screenreader-only">Holiday train</span>
                                        </span>
                                    )}
                                    {train.isNewTrain && <span className="app-list-new">New</span>}
                                    <span className="app-list-car">
                                        {train.label.split(/ \/ |-/)[0]}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
};
