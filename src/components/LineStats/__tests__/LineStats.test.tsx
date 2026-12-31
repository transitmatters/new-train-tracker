import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LineStats } from '../LineStats';

describe('LineStats', () => {
    it('links to the program only for a line that has one', () => {
        const { rerender } = render(<LineStats line="Blue" />);
        expect(screen.queryByRole('link', { name: 'About the new trains' })).toBeNull();

        rerender(<LineStats line="Green" />);
        expect(screen.getByRole('link', { name: 'About the new trains' })).toHaveAttribute(
            'href',
            'https://www.mbta.com/projects/green-line-type-10-vehicles'
        );
    });

    it('explains the lack of new Blue Line cars when asked', async () => {
        const { rerender } = render(<LineStats line="Blue" />);
        const answer = screen.getByText(/no active program to replace/);
        expect(answer).not.toBeVisible();

        await userEvent.click(screen.getByText('Where are the new Blue Line cars?'));
        expect(answer).toBeVisible();

        rerender(<LineStats line="Red" />);
        expect(screen.queryByText(/Where are the new/)).toBeNull();
    });

    it('explains the new diesel locomotives, with a link to the Regional Rail campaign', async () => {
        render(<LineStats line="CR" />);
        expect(screen.getByText(/Only half of these are electric/)).toBeVisible();
        const answer = screen.getByText(/fully electrify the Commuter Rail fleet/);
        expect(answer).not.toBeVisible();

        await userEvent.click(screen.getByText('Why is the MBTA ordering new diesel locomotives?'));
        expect(answer).toBeVisible();
        expect(answer).toHaveTextContent(/check out our Regional Rail campaign\.$/);
        expect(screen.getByRole('link', { name: 'Regional Rail campaign' })).toHaveAttribute(
            'href',
            'https://transitmatters.org/regional-rail'
        );
    });

    it.each([
        [
            'Red',
            [
                'CRRC train carsNew',
                'Bombardier train carsOld',
                'UTDC train carsOld',
                'Pullman-Standard train carsOld',
            ],
        ],
        ['Blue', ['Siemens train carsOld']],
        [
            'CR',
            [
                'BEMU train carsNew',
                'Siemens locomotivesNew',
                'HSP-46 locomotivesOld',
                'F40PH-3C locomotivesOld',
                'GP40MC locomotivesOld',
            ],
        ],
    ] as const)('names the builder or model of every %s Line fleet', (line, names) => {
        render(<LineStats line={line} />);

        expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(names);
    });
});
