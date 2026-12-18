import { buildCommuterRailApi, commuterRailLine } from '../commuterRail';
import { projectTrainOffset } from '../interpolation';
import { prerenderLine } from '../prerender';
import { makeStationLine } from '../testing/factories';
import { CommuterRailTrain } from '../types';

const makeCommuterRailTrain = (overrides: Partial<CommuterRailTrain> = {}): CommuterRailTrain => ({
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
    ...overrides,
});

const prerender = () => {
    const { stationsByRoute, routesInfo } = buildCommuterRailApi([]);
    return prerenderLine(commuterRailLine, stationsByRoute, routesInfo).routes;
};

describe('commuterRailLine', () => {
    it('gives every station on every route a position', () => {
        Object.values(prerender()).forEach(({ stations, stationPositions }) => {
            stations?.forEach(({ id, offset }) => {
                expect(Number.isFinite(offset)).toBe(true);
                expect(Number.isFinite(stationPositions?.[id].x)).toBe(true);
                expect(Number.isFinite(stationPositions?.[id].y)).toBe(true);
            });
        });
    });

    it.each([
        ['CR-Newburyport', 'CR-Rockport', 'place-ER-0183'],
        ['CR-Franklin', 'CR-Foxboro', 'place-FB-0191'],
        ['CR-Providence', 'CR-Stoughton', 'place-NEC-2139'],
        ['CR-NewBedford', 'CR-FallRiver', 'place-NBM-0374'],
        ['CR-NewBedford', 'CR-Kingston', 'place-brntn'],
    ])('draws %s and %s together until they split', (a, b, lastSharedStation) => {
        const routes = prerender();
        const positionA = routes[a].stationPositions?.[lastSharedStation];
        const positionB = routes[b].stationPositions?.[lastSharedStation];
        expect(positionA?.x).toBeCloseTo(positionB?.x ?? NaN);
        expect(positionA?.y).toBeCloseTo(positionB?.y ?? NaN);
    });
});

describe('station labels', () => {
    const getLabelPosition = (routeId: string, stationId: string, isRouteFocused: boolean) =>
        commuterRailLine.getStationLabelPosition({ routeId, stationId, isRouteFocused });

    it('always labels the ends of a line, past the end of the track', () => {
        expect(getLabelPosition('CR-Lowell', 'place-NHRML-0254', false)).toBe('above');
        expect(getLabelPosition('CR-Lowell', 'place-north', false)).toBe('below');
        expect(getLabelPosition('CR-Greenbush', 'place-GRB-0276', false)).toBe('below');
        expect(getLabelPosition('CR-Greenbush', 'place-sstat', false)).toBe('above');
    });

    it('labels the other stations only on the selected line, away from the edge', () => {
        expect(getLabelPosition('CR-Lowell', 'place-NHRML-0218', false)).toBeNull();
        expect(getLabelPosition('CR-Lowell', 'place-NHRML-0218', true)).toBe('right');
        expect(getLabelPosition('CR-Greenbush', 'place-GRB-0199', true)).toBe('left');
    });
});

describe('buildCommuterRailApi', () => {
    it('buckets trains by route and ignores routes that are not drawn', () => {
        const { trainsByRoute } = buildCommuterRailApi([
            makeCommuterRailTrain(),
            makeCommuterRailTrain({ route: 'CR-Unknown' }),
        ]);
        expect(trainsByRoute['CR-Franklin']).toHaveLength(1);
        expect(trainsByRoute['CR-Fitchburg']).toEqual([]);
        expect(trainsByRoute['CR-Unknown']).toBeUndefined();
    });
});

describe('projectTrainOffset', () => {
    const stations = makeStationLine(['a', 'b', 'c', 'd']);

    it('places a train where it is, even if it is skipping stations', () => {
        expect(projectTrainOffset({ latitude: 0.5, longitude: 0 }, stations)).toBeCloseTo(5);
        expect(projectTrainOffset({ latitude: 2.25, longitude: 0.1 }, stations)).toBeCloseTo(22.5);
    });

    it('keeps a train past the end of the line on the line', () => {
        expect(projectTrainOffset({ latitude: 9, longitude: 0 }, stations)).toBe(30);
    });

    it('has no position without stations', () => {
        expect(projectTrainOffset({ latitude: 0, longitude: 0 }, undefined)).toBeUndefined();
    });
});
