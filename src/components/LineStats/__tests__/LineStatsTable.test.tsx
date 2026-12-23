import { render, screen, within } from '@testing-library/react';
import * as staticData from '../../../static_data.json';
import { LineStatsData, LineStatsTable } from '../LineStatsTable';

const rowLabels = () =>
    screen
        .getAllByRole('row')
        .map((row) => within(row).queryAllByRole('cell')[0]?.textContent)
        .filter((label) => label !== undefined);

describe('LineStatsTable', () => {
    it('labels every row with age, type, and stat in the same pattern', () => {
        const stats: LineStatsData = {
            fleets: [
                { type: 'Type 10', age: 'new', delivered: 6, awaitingDelivery: 3 },
                { type: 'PCC', age: 'old', active: 12, inactive: 2 },
            ],
        };
        render(<LineStatsTable stats={stats} />);

        expect(rowLabels()).toEqual([
            'New Type 10 Train Cars Delivered:',
            'New Type 10 Train Cars Awaiting Delivery:',
            'Old PCC Train Cars Active:',
            'Old PCC Train Cars Inactive:',
        ]);
        expect(screen.getAllByText('Type 10')[0]).toHaveClass('train-type-text');
    });

    it('drops the age and type words when a fleet has none', () => {
        render(<LineStatsTable stats={{ fleets: [{ active: 94, inactive: 0 }] }} />);

        expect(rowLabels()).toEqual(['Train Cars Active:', 'Train Cars Inactive:']);
    });

    it('names what is counted when it is not train cars', () => {
        render(
            <LineStatsTable stats={{ fleets: [{ age: 'old', unit: 'Locomotives', active: 97 }] }} />
        );

        expect(rowLabels()).toEqual(['Old Locomotives Active:']);
    });

    it('lists delivery counts before active counts within a fleet', () => {
        render(
            <LineStatsTable
                stats={{ fleets: [{ age: 'new', inactive: 1, active: 2, delivered: 3 }] }}
            />
        );

        expect(rowLabels()).toEqual([
            'New Train Cars Delivered:',
            'New Train Cars Active:',
            'New Train Cars Inactive:',
        ]);
    });

    it('renders each fleet as its own row group', () => {
        render(
            <LineStatsTable
                stats={{
                    fleets: [
                        { age: 'new', active: 1 },
                        { age: 'old', active: 2 },
                    ],
                }}
            />
        );

        expect(screen.getAllByRole('rowgroup')).toHaveLength(2);
    });

    it('shows zero counts', () => {
        render(<LineStatsTable stats={{ fleets: [{ delivered: 0, awaitingDelivery: 0 }] }} />);

        const zeros = screen.getAllByText('0');
        expect(zeros).toHaveLength(2);
        zeros.forEach((count) => expect(count).toHaveClass('stat-count'));
    });

    it('shows the program link only when there is one', () => {
        const { rerender } = render(<LineStatsTable stats={{ fleets: [] }} />);
        expect(screen.queryByRole('link')).not.toBeInTheDocument();

        rerender(<LineStatsTable stats={{ fleets: [], programLink: 'https://mbta.com' }} />);
        expect(screen.getByRole('link', { name: 'here' })).toHaveAttribute(
            'href',
            'https://mbta.com'
        );
    });

    describe('static_data.json', () => {
        const lines = ['Orange', 'Red', 'Green', 'Blue', 'Mattapan', 'CR'] as const;

        it.each(lines)('%s Line fleets all fit the shared shape', (line) => {
            const { fleets } = staticData[line] as LineStatsData;
            expect(fleets.length).toBeGreaterThan(0);
            fleets.forEach((fleet) => {
                expect(['new', 'old', undefined]).toContain(fleet.age);
                Object.keys(fleet).forEach((key) =>
                    expect([
                        'type',
                        'age',
                        'unit',
                        'delivered',
                        'awaitingDelivery',
                        'active',
                        'inactive',
                    ]).toContain(key)
                );
            });
        });

        it.each(lines)('%s Line lists new fleets before old ones', (line) => {
            const ages = (staticData[line] as LineStatsData).fleets.map((fleet) => fleet.age);
            const firstOld = ages.indexOf('old');
            if (firstOld !== -1) {
                expect(ages.slice(firstOld)).not.toContain('new');
            }
        });
    });
});
