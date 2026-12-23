import userEvent from '@testing-library/user-event';

import { greenLine, orangeLine, redLine, blueLine, mattapanLine } from '../../lines';
import { makeCarriage, makeStation, makeTrain } from '../../testing/factories';
import { mockFetchJson } from '../../testing/fetchMock';
import { act, renderWithProviders, screen, waitFor, within } from '../../testing/render';
import { App } from '../App';

// Its build mixes module formats, which jest can't load. Trains start where they'd end up.
jest.mock('react-spring/renderprops', () => ({
    Spring: ({ to, children }: { to: unknown; children: (value: unknown) => React.ReactNode }) =>
        children(to),
}));

// In the order the app asks for them
const routeIds = [greenLine, orangeLine, redLine, blueLine, mattapanLine]
    .flatMap((line) => Object.keys(line.routes))
    .sort();

const stations = [
    makeStation({ id: 'place-ogmnl', name: 'Oak Grove', latitude: 42.43, offset: 0 }),
    makeStation({ id: 'place-forhl', name: 'Forest Hills', latitude: 42.3, offset: 1 }),
];

const orangeTrain = makeTrain({
    vehicleId: 'O-1',
    label: '1400',
    route: 'Orange',
    latitude: 42.43,
    currentStatus: 'STOPPED_AT',
    stationId: 'place-ogmnl',
    speed: 10,
    yearBuilt: '2018-25',
    carriages: [makeCarriage('1400', 'FEW_SEATS_AVAILABLE'), makeCarriage('1401')],
});

const holidayTrain = {
    vehicleId: '1800',
    label: '1060 / 1800',
    route: 'CR-Greenbush',
    direction: 0,
    latitude: 42.2,
    longitude: -70.8,
    currentStatus: 'IN_TRANSIT_TO',
    stationId: 'place-GRB-0199',
    stationName: 'Cohasset',
    tripId: 'cr1',
    tripName: '1073',
    destination: 'Greenbush',
    updatedAt: '2026-12-18T08:10:38-05:00',
    isHolidayCar: true,
    speed: null,
};

const mockApi = (trains: unknown[], lastSeen = {}, commuterRail: unknown[] = [holidayTrain]) => {
    // Read on every request, so a test can change what the next poll gets
    const routes: Record<string, unknown> = {
        ...Object.fromEntries(routeIds.map((id) => [`/stops/${id}`, stations])),
        [`/trains/${routeIds.join(',')}`]: trains,
        [`/routes/${routeIds.join(',')}`]: routeIds.map((id) => ({
            id,
            directionDestinations: ['Forest Hills', 'Oak Grove'],
        })),
        '/commuter-rail': commuterRail,
        '/last_seen.json': lastSeen,
    };
    mockFetchJson(routes);
    return routes;
};

const renderCommuterRail = () =>
    renderWithProviders(<App />, { route: '/?line=CR&category=vehicles' });

describe('App', () => {
    beforeEach(() => {
        jest.useFakeTimers({ now: new Date('2026-12-18T12:00:00Z'), advanceTimers: true });
        // jsdom has no layout, so it's missing everything to do with it
        Object.defineProperty(SVGElement.prototype, 'getBBox', {
            configurable: true,
            value: () => ({ x: 0, y: 0, width: 10, height: 10 }),
        });
        Element.prototype.scrollIntoView = jest.fn();
        window.scrollTo = jest.fn();
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    const openTrain = async (container: HTMLElement) => {
        await waitFor(() => expect(container.querySelector('.train')).toBeInTheDocument());
        const marker = container.querySelector('.train');
        if (marker) {
            await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).click(marker);
        }
        return within(screen.getByRole('region', { name: 'Train details' }));
    };

    it('shows the details of the train that was tapped, and closes them', async () => {
        mockApi([orangeTrain]);
        const { container } = renderWithProviders(<App />, {
            route: '/?line=Orange&category=vehicles',
        });

        const details = await openTrain(container);

        expect(details.getByRole('heading')).toHaveTextContent('At Oak Grove');
        expect(details.getByText('1401')).toBeInTheDocument();
        expect(details.getByText('Few seats')).toBeInTheDocument();
        expect(details.getByText('22 mph')).toBeInTheDocument();
        expect(details.getByText('2018-25')).toBeInTheDocument();

        await userEvent
            .setup({ advanceTimers: jest.advanceTimersByTime })
            .click(details.getByRole('button', { name: 'Close' }));
        expect(container.querySelector('.train.tracked')).toBeNull();
    });

    it('puts away the stats sheet for a train that was tapped, and the other way round', async () => {
        mockApi([orangeTrain]);
        const { container } = renderWithProviders(<App />, {
            route: '/?line=Orange&category=vehicles',
        });
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        const openSheets = () =>
            [...container.querySelectorAll('.app-sheet.is-open')].map((sheet) =>
                sheet.getAttribute('aria-label')
            );

        await user.click(await screen.findByRole('button', { name: 'Stats for Orange Line' }));
        expect(openSheets()).toEqual(['Stats']);

        await openTrain(container);
        expect(openSheets()).toEqual(['Train details']);

        await user.click(screen.getByRole('button', { name: 'Stats for Orange Line' }));
        expect(openSheets()).toEqual(['Stats']);
    });

    it.each([
        ['Orange', 'Orange Line', 'New CRRC Train Cars Active:'],
        ['CR', 'Commuter Rail', 'Old Locomotives Active:'],
    ])('shows the %s stats straight away from the info icon', async (line, title, label) => {
        mockApi([orangeTrain]);
        renderWithProviders(<App />, { route: `/?line=${line}&category=vehicles` });

        await userEvent
            .setup({ advanceTimers: jest.advanceTimersByTime })
            .click(await screen.findByRole('button', { name: `Stats for ${title}` }));

        const sheet = within(screen.getByRole('region', { name: 'Stats' }));
        expect(sheet.getByRole('heading', { name: `${title} stats` })).toBeInTheDocument();
        expect(sheet.getByRole('cell', { name: label })).toBeVisible();
        expect(sheet.queryByText(/Built by volunteers/)).not.toBeInTheDocument();
    });

    it('switches lines from the tabs', async () => {
        mockApi([orangeTrain]);
        renderWithProviders(<App />, { route: '/?line=Orange&category=vehicles' });
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

        expect(await screen.findByRole('button', { name: 'Orange Line, 1 train' })).toHaveAttribute(
            'aria-current',
            'page'
        );
        await user.click(screen.getByRole('button', { name: /^Red Line/ }));

        expect(screen.getByRole('button', { name: /^Red Line/ })).toHaveAttribute(
            'aria-current',
            'page'
        );
        expect(screen.getByText(/No trains here right now/)).toBeInTheDocument();
    });

    it('says when it cannot reach the subway data, then shows the map once it can', async () => {
        const routes = mockApi([orangeTrain]);
        const stops = routes['/stops/Orange'];
        delete routes['/stops/Orange'];
        const { container } = renderWithProviders(<App />, {
            route: '/?line=Orange&category=vehicles',
        });
        expect(screen.getByText('Loading trains')).toBeInTheDocument();

        await act(() => jest.advanceTimersByTimeAsync(8_000));
        expect(screen.getByText(/Can't reach the MBTA's train data/)).toBeInTheDocument();
        expect(screen.queryByText('Loading trains')).not.toBeInTheDocument();

        routes['/stops/Orange'] = stops;
        await act(() => jest.advanceTimersByTimeAsync(30_000));
        expect(container.querySelector('.train')).toBeInTheDocument();
    });

    it('says when a new train was last seen if there are none now', async () => {
        mockApi([], { Orange: { car: '1422', time: '2026-12-15T12:00:00Z' } });
        renderWithProviders(<App />, { route: '/?line=Orange&category=new_vehicles' });

        expect(
            await screen.findByText('A new Orange Line train (#1422) was last seen 3 days ago.')
        ).toBeInTheDocument();
    });

    it('opens a line whose name is in the wrong case', async () => {
        mockApi([orangeTrain]);
        renderWithProviders(<App />, { route: '/?line=red&category=vehicles' });

        expect(await screen.findByRole('button', { name: /^Red Line/ })).toHaveAttribute(
            'aria-current',
            'page'
        );
        expect(await screen.findByText(/No trains here right now/)).toBeInTheDocument();
    });

    it('opens a line with trains when the one in the link does not exist', async () => {
        mockApi([orangeTrain]);
        renderWithProviders(<App />, { route: '/?line=foo&category=vehicles' });

        await waitFor(() =>
            expect(screen.getByRole('button', { name: /^Orange Line/ })).toHaveAttribute(
                'aria-current',
                'page'
            )
        );
    });

    it('looks for new trains when the category in the link does not exist', async () => {
        mockApi([]);
        renderWithProviders(<App />, { route: '/?line=Green&category=foo' });

        expect(await screen.findByText('No new trains here right now.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('opens the Commuter Rail wherever the holiday train is, with only its own filters', async () => {
        mockApi([]);
        const { container } = renderWithProviders(<App />, {
            route: '/?line=CR&category=holiday',
        });

        const details = await openTrain(container);

        expect(details.getByText('Cars 1060 / 1800')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Old Colony' })).toHaveAttribute(
            'aria-pressed',
            'true'
        );
        expect(screen.queryByRole('button', { name: 'Pride' })).not.toBeInTheDocument();
    });

    describe('the Commuter Rail tab count', () => {
        const commuterRail = [
            holidayTrain,
            { ...holidayTrain, vehicleId: '1700', label: '1700', isHolidayCar: false },
        ];

        it.each([
            ['Old', '2 trains'],
            ['New', '0 trains'],
            ['Pride', '0 trains'],
            ['Holiday', '1 train'],
        ])('follows the %s filter on a subway line', async (filter, expected) => {
            mockApi([orangeTrain], {}, commuterRail);
            renderWithProviders(<App />, { route: '/?line=Orange&category=vehicles' });
            const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
            // Loaded first, since the count is also 0 until then
            const tab = await screen.findByRole('button', { name: 'Commuter Rail, 2 trains' });

            await user.click(screen.getByRole('button', { name: filter }));

            expect(tab).toHaveAccessibleName(`Commuter Rail, ${expected}`);
        });

        it('matches the page once it is open, which shows every train', async () => {
            mockApi([], {}, commuterRail);
            renderWithProviders(<App />, { route: '/?line=CR&category=new_vehicles' });

            expect(
                await screen.findByRole('button', { name: 'Commuter Rail, 2 trains' })
            ).toHaveAttribute('aria-current', 'page');
            expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute(
                'aria-pressed',
                'true'
            );
        });
    });

    it('stays on the part of the Commuter Rail it opened on when its trains finish', async () => {
        const routes = mockApi([]);
        const { container } = renderCommuterRail();
        await waitFor(() => expect(container.querySelector('.train')).toBeInTheDocument());
        expect(screen.getByRole('button', { name: 'Old Colony' })).toHaveAttribute(
            'aria-pressed',
            'true'
        );

        routes['/commuter-rail'] = [
            {
                ...holidayTrain,
                vehicleId: '1700',
                label: '1700',
                route: 'CR-Lowell',
                isHolidayCar: false,
            },
        ];
        await jest.advanceTimersByTimeAsync(16_000);

        await waitFor(() =>
            expect(screen.getByText(/No trains here right now/)).toBeInTheDocument()
        );
        expect(screen.getByRole('button', { name: 'Old Colony' })).toHaveAttribute(
            'aria-pressed',
            'true'
        );
        expect(screen.getByRole('button', { name: 'Go to Northside' })).toBeInTheDocument();
    });

    it('snows on the holiday page only', async () => {
        mockApi([orangeTrain]);
        const { container } = renderWithProviders(<App />, {
            route: '/?line=Orange&category=vehicles',
        });
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        await waitFor(() => expect(container.querySelector('.train')).toBeInTheDocument());
        expect(container.querySelector('.app-snow')).toBeNull();

        await user.click(screen.getByRole('button', { name: 'Holiday' }));
        expect(container.querySelector('.app-snow')).toBeInTheDocument();
    });

    it('points to the holiday train from a part of the Commuter Rail without one', async () => {
        mockApi([]);
        const { container } = renderWithProviders(<App />, {
            route: '/?line=CR&category=holiday',
        });
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        await waitFor(() => expect(container.querySelector('.train')).toBeInTheDocument());

        await user.click(screen.getByRole('button', { name: 'Northside' }));
        expect(screen.getByText('No holiday trains here right now.')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Go to Old Colony' }));
        expect(container.querySelector('.train')).toBeInTheDocument();
    });
});
