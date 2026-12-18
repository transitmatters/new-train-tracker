import { X } from 'lucide-react';

import { LineName } from '../../types';
import { Footer } from '../Footer';
import { LineStats } from '../LineStats/LineStats';

// Everything that isn't a train: what used to be the header, stats and footer
export const About: React.FC<{ lineName: LineName }> = ({ lineName }) => (
    <div className="app-about">
        <p>
            See where the MBTA's trains are right now. Built by volunteers at TransitMatters, a
            nonprofit.
        </p>
        {lineName !== 'CR' && <LineStats line={lineName} />}
        <Footer version={process.env.GIT_ABR_VERSION} />
    </div>
);

export const AboutHeading: React.FC<{ onClose: () => void }> = ({ onClose }) => (
    <div className="app-sheet-title">
        <h2>New Train Tracker</h2>
        <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <X className="app-icon" />
        </button>
    </div>
);
