import { mockFetchJson, mockFetchPayload, mockFetchStatus } from '../../testing/fetchMock';
import { makeTestQueryClient, renderHookWithProviders, waitFor } from '../../testing/render';
import { usePrediction } from '../usePrediction';

// The hook also returns null while it's loading, so wait for the request to finish
const renderUntilLoaded = async () => {
    const queryClient = makeTestQueryClient();
    const { result } = renderHookWithProviders(() => usePrediction('t1', 'place-ogmnl'), {
        queryClient,
    });
    await waitFor(() =>
        expect(queryClient.getQueryState(['getPrediction', 't1', 'place-ogmnl'])?.status).toBe(
            'success'
        )
    );
    return result;
};

describe('usePrediction', () => {
    it('gives the departure of this trip from this stop', async () => {
        const prediction = { departure_time: '2026-12-18T08:10:00-05:00' };
        mockFetchJson({ '/predictions/t1/place-ogmnl': prediction });
        const { result } = renderHookWithProviders(() => usePrediction('t1', 'place-ogmnl'));

        await waitFor(() => expect(result.current).toEqual(prediction));
    });

    it.each([
        ['the API found none', { departure_time: 'null' }],
        ['the train is at its last stop', { departure_time: null }],
        ['the payload has no departure', {}],
        ['the payload is empty', null],
    ])('has no prediction when %s', async (_, payload) => {
        mockFetchPayload(payload);

        expect((await renderUntilLoaded()).current).toBeNull();
    });

    it('has no prediction when the request fails, whatever came with it', async () => {
        mockFetchStatus(502, { departure_time: '2026-12-18T08:10:00-05:00' });

        expect((await renderUntilLoaded()).current).toBeNull();
    });

    it('does not ask about a train without a trip', () => {
        const fetchSpy = mockFetchJson({});
        const { result } = renderHookWithProviders(() => usePrediction(null, 'place-ogmnl'));

        expect(result.current).toBeNull();
        expect(fetchSpy).not.toHaveBeenCalled();
    });
});
