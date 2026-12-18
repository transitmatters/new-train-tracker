import { X } from 'lucide-react';

import { usePrediction } from '../../hooks/usePrediction';
import { Carriage, OccupancyStatus } from '../../types';
import { ListedTrain } from './useLineTrains';

const OCCUPANCY_COLORS: Record<OccupancyStatus, string> = {
    EMPTY: '#008150',
    MANY_SEATS_AVAILABLE: '#008150',
    FEW_SEATS_AVAILABLE: '#FFC72C',
    STANDING_ROOM_ONLY: '#FD8A03',
    CRUSHED_STANDING_ROOM_ONLY: '#FA2D27',
    FULL: '#FA2D27',
    NO_DATA_AVAILABLE: 'silver',
    NOT_ACCEPTING_PASSENGERS: 'grey',
};

const OCCUPANCY_LABELS: Record<OccupancyStatus, string> = {
    EMPTY: 'Empty',
    MANY_SEATS_AVAILABLE: 'Many seats',
    FEW_SEATS_AVAILABLE: 'Few seats',
    STANDING_ROOM_ONLY: 'Standing',
    CRUSHED_STANDING_ROOM_ONLY: 'Packed',
    FULL: 'Full',
    NO_DATA_AVAILABLE: '',
    NOT_ACCEPTING_PASSENGERS: 'Closed',
};

// The cars in a row, front of the train first
const Consist: React.FC<{ carriages: Carriage[] }> = ({ carriages }) => (
    <ol className="app-consist" aria-label="Cars, from the front of the train">
        {carriages.map(({ label, occupancy_status }) => (
            <li key={label}>
                <span
                    className="app-consist-car"
                    style={{ background: OCCUPANCY_COLORS[occupancy_status] }}
                />
                <b>{label}</b>
                <small>{OCCUPANCY_LABELS[occupancy_status]}</small>
            </li>
        ))}
    </ol>
);

const formatTime = (date: string | Date) =>
    new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const TrainHeading: React.FC<{ listed: ListedTrain; onClose: () => void }> = ({
    listed: { train, route, place, destination },
    onClose,
}) => (
    <div className="app-sheet-title">
        <div>
            <h2>{place}</h2>
            <p>
                to {destination}
                {train.tripName && `, ${route.title} ${train.tripName}`}
            </p>
        </div>
        <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <X className="app-icon" />
        </button>
    </div>
);

export const TrainDetails: React.FC<{ listed: ListedTrain }> = ({ listed: { train } }) => {
    const prediction = usePrediction(train.tripId, train.stationId);
    const facts = [
        { label: 'Next departure', value: prediction && formatTime(prediction.departure_time) },
        { label: 'Speed', value: train.speed ? `${Math.round(train.speed * 2.23694)} mph` : null },
        { label: 'Oldest car built', value: train.yearBuilt },
        { label: 'Position from', value: formatTime(train.updatedAt) },
    ].filter(({ value }) => value);

    return (
        <div className="app-details">
            {train.carriages.length > 0 ? (
                <Consist carriages={train.carriages} />
            ) : (
                <p className="app-details-cars">
                    {train.label.includes('/') ? 'Cars' : 'Car'} {train.label}
                </p>
            )}
            <dl>
                {facts.map(({ label, value }) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
};
