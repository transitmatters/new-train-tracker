import { X } from 'lucide-react';
import { useState } from 'react';

import { useDismissal } from '../hooks/useDismissal';

const DONATE_URL = 'https://transitmatters.org/donate?utm_source=ntt&utm_medium=donate-card';
const DISMISSAL_KEY = 'ntt:donate-card:dismissedAt';
const DONATE_RESHOW_AFTER_MS = 180 * 24 * 60 * 60 * 1000;

const trackEvent = (path: string, title: string) => {
    window.goatcounter?.count?.({ path, title, event: true });
};

export const DonateCard: React.FC = () => {
    const [dismissed, dismiss] = useDismissal(DISMISSAL_KEY, DONATE_RESHOW_AFTER_MS);
    const [thanked, setThanked] = useState(false);

    if (dismissed) {
        return null;
    }

    const handleDonateClick = () => {
        trackEvent('donate-card-click', 'Donate card: donate');
        // Don't hide the card under the click (the link still needs to open); just stop asking
        // on future visits and say thanks.
        dismiss({ hide: false });
        setThanked(true);
    };

    const handleClose = () => {
        trackEvent('donate-card-dismiss', 'Donate card: dismiss');
        dismiss();
    };

    return (
        <aside className="donate-card" aria-label="Support TransitMatters">
            <div className="donate-card-text">
                <h2>{thanked ? 'Thank you!' : 'Keep NTT running'}</h2>
                <p>Built by volunteers</p>
            </div>
            <a
                className="donate-card-button"
                href={DONATE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleDonateClick}
            >
                Donate
            </a>
            <button
                type="button"
                className="app-icon-button"
                aria-label="Dismiss donation request"
                onClick={handleClose}
            >
                <X className="app-icon" />
            </button>
        </aside>
    );
};
DonateCard.displayName = 'DonateCard';
