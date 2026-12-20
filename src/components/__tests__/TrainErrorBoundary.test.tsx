import { render, screen } from '@testing-library/react';

import { TrainErrorBoundary } from '../TrainErrorBoundary';

const Broken: React.FC = () => {
    throw new Error('Ran out of track');
};

describe('TrainErrorBoundary', () => {
    beforeEach(() => {
        // React reports the caught error to the console as well
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('leaves out a train that cannot be drawn and keeps the rest', () => {
        render(
            <svg>
                <TrainErrorBoundary resetKey="a">
                    <Broken />
                </TrainErrorBoundary>
                <TrainErrorBoundary resetKey="b">
                    <text>Train 1882</text>
                </TrainErrorBoundary>
            </svg>
        );

        expect(screen.getByText('Train 1882')).toBeInTheDocument();
    });

    it('tries a train again once it has moved', () => {
        const Train: React.FC<{ isBroken: boolean }> = ({ isBroken }) =>
            isBroken ? <Broken /> : <text>Train 1882</text>;
        const { rerender } = render(
            <svg>
                <TrainErrorBoundary resetKey="Alewife">
                    <Train isBroken />
                </TrainErrorBoundary>
            </svg>
        );
        expect(screen.queryByText('Train 1882')).toBeNull();

        rerender(
            <svg>
                <TrainErrorBoundary resetKey="Davis">
                    <Train isBroken={false} />
                </TrainErrorBoundary>
            </svg>
        );
        expect(screen.getByText('Train 1882')).toBeInTheDocument();
    });
});
