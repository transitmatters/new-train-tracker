import { LineName } from '../../types';
import { DonateCard } from '../DonateCard';
import { Footer } from '../Footer';
import { LineStats } from '../LineStats/LineStats';
import { CloseIcon } from './icons';

// Everything that isn't a train: what used to be the header, stats, donate bar and footer
export const About: React.FC<{ lineName: LineName }> = ({ lineName }) => (
    <div className="app-about">
        <p>
            See where the MBTA's trains are right now. Built by volunteers at TransitMatters, a
            nonprofit.
        </p>
        {lineName !== 'CR' && <LineStats line={lineName} />}
        <DonateCard />
        <Footer version={process.env.GIT_ABR_VERSION} />
    </div>
);

export const AboutHeading: React.FC<{ onClose: () => void }> = ({ onClose }) => (
    <div className="app-sheet-title">
        <h2>New Train Tracker</h2>
        <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <CloseIcon />
        </button>
    </div>
);
