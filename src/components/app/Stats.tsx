import { X } from 'lucide-react';

import { LineName } from '../../types';
import { LineStats } from '../LineStats/LineStats';
import { LINE_TITLES } from './names';

export const Stats: React.FC<{ lineName: LineName }> = ({ lineName }) => (
    <div className="app-stats">
        <LineStats line={lineName} />
    </div>
);

export const StatsHeading: React.FC<{ lineName: LineName; onClose: () => void }> = ({
    lineName,
    onClose,
}) => (
    <div className="app-sheet-title">
        <h2>{LINE_TITLES[lineName]} stats</h2>
        <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <X className="app-icon" />
        </button>
    </div>
);
