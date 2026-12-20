import { mockFetchJson, mockFetchPayload, mockFetchStatus } from '../../testing/fetchMock';
import { renderHookWithProviders, waitFor } from '../../testing/render';
import { useCommuterRail } from '../useCommuterRail';

const train = {
    vehicleId: '1853',
    label: '1853',
    route: 'CR-Franklin',
    direction: 0,
    latitude: 42.2,
    longitude: -71.2,
    currentStatus: 'IN_TRANSIT_TO',
    stationId: 'place-FB-0191',
    stationName: 'Walpole',
    tripId: 't1',
    tripName: '7005',
    destination: 'Walpole',
    updatedAt: '2026-12-18T08:10:38-05:00',
    isHolidayCar: false,
    speed: null,
};

describe('useCommuterRail', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([
        ['vehicles' as const, ['1853', '1800']],
        ['holiday' as const, ['1800']],
    ])('shows the trains in the %s category', async (category, expected) => {
        mockFetchJson({
            '/commuter-rail': [train, { ...train, vehicleId: '1800', isHolidayCar: true }],
        });
        const { result } = renderHookWithProviders(() => useCommuterRail(true, category));

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(
            result.current.api.trainsByRoute['CR-Franklin'].map(({ vehicleId }) => vehicleId)
        ).toEqual(expected);
    });

    it('leaves out a train it cannot place and shows the rest', async () => {
        mockFetchJson({
            '/commuter-rail': [train, { ...train, vehicleId: '1800', latitude: null }],
        });
        const { result } = renderHookWithProviders(() => useCommuterRail(true, 'vehicles'));

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.isUnavailable).toBe(false);
        expect(
            result.current.api.trainsByRoute['CR-Franklin'].map(({ vehicleId }) => vehicleId)
        ).toEqual(['1853']);
    });

    it('is unavailable when the request fails', async () => {
        mockFetchStatus(502);
        const { result } = renderHookWithProviders(() => useCommuterRail(true, 'vehicles'));

        await waitFor(() => expect(result.current.isUnavailable).toBe(true));
    });

    it('is unavailable when the payload is malformed', async () => {
        mockFetchPayload([{ vehicleId: '1800' }]);
        const { result } = renderHookWithProviders(() => useCommuterRail(true, 'vehicles'));

        await waitFor(() => expect(result.current.isUnavailable).toBe(true));
    });
});
