import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DonateCard } from '../DonateCard';

describe('DonateCard', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('links to the donate page in a new tab', () => {
        render(<DonateCard />);
        const link = screen.getByRole('link', { name: /donate/i });
        expect(link).toHaveAttribute(
            'href',
            'https://transitmatters.org/donate?utm_source=ntt&utm_medium=donate-card'
        );
        expect(link).toHaveAttribute('target', '_blank');
        expect(screen.getByRole('heading')).toHaveTextContent('Keep NTT running. Donate today.');
    });

    test('donating keeps the card for now, thanks the user, and stops future asks', async () => {
        const { unmount } = render(<DonateCard />);

        await userEvent.click(screen.getByRole('link', { name: /donate/i }));
        expect(screen.getByRole('heading')).toHaveTextContent('Thank you!');

        unmount();
        render(<DonateCard />);
        expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    });
});
