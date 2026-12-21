import { onlineManager } from '@tanstack/react-query';
import { act, waitFor } from '@testing-library/react';
import { redLine } from '../../lines';
import { makeStation, makeTrain } from '../../testing/factories';
import { mockFetchJson } from '../../testing/fetchMock';
import { makeTestQueryClient, renderHookWithProviders } from '../../testing/render';
import { useMbtaApi } from '../useMbtaApi';

const stations = [makeStation({ id: 'place-alfcl', name: 'Alewife' })];

const happyPath = (trains = [makeTrain({ vehicleId: 'a', route: 'Red-A', isNewTrain: true })]) => ({
    '/trains/Red-A,Red-B': trains,
    '/stops/Red-A': stations,
    '/stops/Red-B': stations,
    '/routes/Red-A,Red-B': [{ id: 'Red-A' }, { id: 'Red-B' }],
});

describe('useMbtaApi', () => {
    it('becomes ready once every endpoint has answered', async () => {
        mockFetchJson(happyPath());

        const { result } = renderHookWithProviders(() => useMbtaApi([redLine]));

        await waitFor(() => expect(result.current.isReady).toBe(true));
        expect(Object.keys(result.current.stationsByRoute!)).toEqual(['Red-A', 'Red-B']);
        expect(result.current.routesInfo!['Red-A']).toBeDefined();
    });

    it('buckets trains by route, including routes with none', async () => {
        mockFetchJson(
            happyPath([
                makeTrain({ vehicleId: 'a1', route: 'Red-A' }),
                makeTrain({ vehicleId: 'a2', route: 'Red-A' }),
            ])
        );

        const { result } = renderHookWithProviders(() => useMbtaApi([redLine]));

        await waitFor(() => expect(result.current.isReady).toBe(true));
        expect(result.current.trainsByRoute!['Red-A'].map((t) => t.vehicleId)).toEqual([
            'a1',
            'a2',
        ]);
        // Every requested route gets a key, so the tab pickers can show a count of 0.
        expect(result.current.trainsByRoute!['Red-B']).toEqual([]);
    });

    it('applies the selected vehicle category', async () => {
        mockFetchJson(
            happyPath([
                makeTrain({ vehicleId: 'new', route: 'Red-A', isNewTrain: true }),
                makeTrain({ vehicleId: 'old', route: 'Red-A', isNewTrain: false }),
            ])
        );

        const { result } = renderHookWithProviders(() => useMbtaApi([redLine], 'old_vehicles'));

        await waitFor(() => expect(result.current.isReady).toBe(true));
        expect(result.current.trainsByRoute!['Red-A'].map((t) => t.vehicleId)).toEqual(['old']);
    });

    it('ignores a train on a route this line does not own', async () => {
        // The backend derives Red-A/Red-B itself; an unexpected value must not
        // crash the render path.
        mockFetchJson(happyPath([makeTrain({ vehicleId: 'stray', route: 'Orange' })]));

        const { result } = renderHookWithProviders(() => useMbtaApi([redLine]));

        await waitFor(() => expect(result.current.isReady).toBe(true));
        expect(result.current.trainsByRoute!['Red-A']).toEqual([]);
    });

    it('is ready straight away when the data is already cached', async () => {
        mockFetchJson(happyPath());
        const options = { queryClient: makeTestQueryClient() };
        const first = renderHookWithProviders(() => useMbtaApi([redLine]), options);
        await waitFor(() => expect(first.result.current.isReady).toBe(true));

        const second = renderHookWithProviders(() => useMbtaApi([redLine]), options);

        expect(second.result.current.isReady).toBe(true);
    });

    describe('when a request fails', () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            onlineManager.setOnline(true);
            jest.useRealTimers();
        });

        const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

        // A path that's missing from the mock fails until it's put back
        const renderWithout = (path: string) => {
            const { [path]: missing, ...routes }: Record<string, unknown> = happyPath();
            const fetchMock = mockFetchJson(routes);
            const { result } = renderHookWithProviders(() => useMbtaApi([redLine]));
            return {
                result,
                restore: () => {
                    routes[path] = missing;
                },
                countRequests: (pathname: string) =>
                    fetchMock.mock.calls.filter(([url]) => String(url).endsWith(pathname)).length,
            };
        };

        it.each(['/trains/Red-A,Red-B', '/stops/Red-B', '/routes/Red-A,Red-B'])(
            'is unavailable after a few tries at %s, and recovers by itself',
            async (path) => {
                const { result, restore } = renderWithout(path);

                await advance(6_000);
                expect(result.current).toMatchObject({ isReady: false, isUnavailable: false });

                // Stays that way while it tries again, rather than flashing back to loading
                await advance(2_000);
                for (let second = 0; second < 60; second++) {
                    expect(result.current).toMatchObject({ isReady: false, isUnavailable: true });
                    await advance(1_000);
                }

                restore();
                await advance(30_000);
                expect(result.current.isReady).toBe(true);
            }
        );

        it('only asks again for the stops it is missing, at most every 30s', async () => {
            const { countRequests } = renderWithout('/stops/Red-B');

            await advance(60_000);
            const before = countRequests('/stops/Red-B');
            await advance(60_000);

            expect(countRequests('/stops/Red-B') - before).toBe(2);
            expect(countRequests('/stops/Red-A')).toBe(1);
        });

        it('is unavailable while offline, and recovers on reconnecting', async () => {
            const { result, restore } = renderWithout('/stops/Red-B');

            act(() => onlineManager.setOnline(false));
            await advance(1_000);
            expect(result.current).toMatchObject({ isReady: false, isUnavailable: true });

            restore();
            act(() => onlineManager.setOnline(true));
            await advance(0);
            expect(result.current.isReady).toBe(true);
        });

        it('keeps the last trains if it already had some, and asks no more often than usual', async () => {
            const routes: Record<string, unknown> = happyPath();
            const fetchMock = mockFetchJson(routes);
            const { result } = renderHookWithProviders(() => useMbtaApi([redLine]));
            await advance(0);

            delete routes['/trains/Red-A,Red-B'];
            fetchMock.mockClear();
            await advance(60_000);

            expect(result.current.isReady).toBe(true);
            expect(result.current.trainsByRoute!['Red-A']).toHaveLength(1);
            // Errors aren't cached, so each of these is a Lambda call and an MBTA request
            expect(fetchMock).toHaveBeenCalledTimes(4);
        });
    });
});
