import { render, screen } from '@testing-library/react';
import { LastUpdatedStats } from '../LastUpdatedStats';

describe('LastUpdatedStats', () => {
    // jest.config.js pins TZ to America/New_York, where parsing a date-only
    // string as UTC midnight would show the previous day.
    it.each([
        ['2026-07-18', 'Sat Jul 18 2026'], // EDT
        ['2026-01-01', 'Thu Jan 01 2026'], // EST, and a year boundary
    ])('shows %s as %s', (updated, expected) => {
        render(
            <LastUpdatedStats
                stats={{ Updated: updated, Sources: { fleet_numbers: 'https://example.com' } }}
            />
        );

        expect(screen.getByText(expected)).toBeInTheDocument();
    });
});
