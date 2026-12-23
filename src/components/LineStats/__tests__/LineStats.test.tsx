import { render, screen } from '@testing-library/react';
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
});
