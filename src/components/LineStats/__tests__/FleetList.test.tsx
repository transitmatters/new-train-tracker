import { render, screen, within } from '@testing-library/react';
import * as staticData from '../../../static_data.json';
import { FleetList, LineStatsData } from '../FleetList';

const headings = () => screen.getAllByRole('heading').map((heading) => heading.textContent);

const counts = () =>
    screen
        .getAllByRole('term')
        .map((term) => [
            term.textContent,
            term.parentElement && within(term.parentElement).getByRole('definition').textContent,
        ]);

describe('FleetList', () => {
    it('names each fleet by its type, with its age and counts', () => {
        render(
            <FleetList
                fleets={[
                    { type: 'Type 10', age: 'new', delivered: 6, awaitingDelivery: 3 },
                    { type: 'PCC', age: 'old', active: 12, inactive: 2 },
                ]}
            />
        );

        expect(headings()).toEqual(['Type 10 train carsNew', 'PCC train carsOld']);
        expect(counts()).toEqual([
            ['delivered', '6'],
            ['awaiting delivery', '3'],
            ['active', '12'],
            ['inactive', '2'],
        ]);
    });

    it('drops the age and type words when a fleet has none', () => {
        render(<FleetList fleets={[{ active: 94, inactive: 0 }]} />);

        expect(headings()).toEqual(['Train cars']);
    });

    it('names what is counted when it is not train cars', () => {
        render(<FleetList fleets={[{ unit: 'Locomotives', active: 97 }]} />);

        expect(headings()).toEqual(['Locomotives']);
    });

    it('lists delivery counts before active counts within a fleet', () => {
        render(<FleetList fleets={[{ inactive: 1, active: 2, delivered: 3 }]} />);

        expect(counts()).toEqual([
            ['delivered', '3'],
            ['active', '2'],
            ['inactive', '1'],
        ]);
    });

    it('shows zero counts, without a bar when there is nothing to compare', () => {
        const { container } = render(
            <FleetList fleets={[{ delivered: 0, awaitingDelivery: 0 }]} />
        );

        expect(screen.getAllByText('0')).toHaveLength(2);
        expect(container.querySelector('.fleet-bar')).toBeNull();
    });

    it('fills the bar with the share of the fleet that is here', () => {
        const { container } = render(
            <FleetList fleets={[{ delivered: 25, awaitingDelivery: 75 }]} />
        );

        expect(container.querySelector('.fleet-bar span')).toHaveStyle({ width: '25%' });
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
                        'note',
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
