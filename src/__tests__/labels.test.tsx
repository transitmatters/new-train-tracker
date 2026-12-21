import { renderTextTrainlabel } from '../labels';
import { blueLine, greenLine, mattapanLine, orangeLine, redLine } from '../lines';
import { makeRoute, makeStation, makeTrain } from '../testing/factories';

const stations = [
    makeStation({ id: 'place-pktrm', name: 'Park Street' }),
    makeStation({ id: 'place-hymnl', name: 'Hynes Convention Center' }),
];

const route = makeRoute({
    id: 'Green-B',
    stations,
    directionDestinations: ['Boston College', 'Government Center'],
});

describe('renderTextTrainlabel', () => {
    it('describes a stopped train for a screenreader', () => {
        const train = makeTrain({
            stationId: 'place-pktrm',
            currentStatus: 'STOPPED_AT',
            direction: 0,
            label: '3900',
        });

        expect(renderTextTrainlabel(train, route)).toBe(
            'Green Line B branch train At Park Street bound for Boston College with lead car 3900'
        );
    });

    it.each([['IN_TRANSIT_TO'], ['INCOMING_AT']] as const)(
        'reads %s as "Near"',
        (currentStatus) => {
            const train = makeTrain({ stationId: 'place-pktrm', currentStatus });

            expect(renderTextTrainlabel(train, route)).toContain('train Near Park Street');
        }
    );

    it('uses the destination matching the train direction', () => {
        const train = makeTrain({ stationId: 'place-pktrm', direction: 1 });

        expect(renderTextTrainlabel(train, route)).toContain('bound for Government Center');
    });

    it('returns null when the train is not at a station on this route', () => {
        const train = makeTrain({ stationId: 'place-nowhere' });

        expect(renderTextTrainlabel(train, route)).toBeNull();
    });

    it.each([
        ['Green-E', 'Green Line E branch'],
        ['Red-A', 'Red Line Ashmont branch'],
        ['Red-B', 'Red Line Braintree branch'],
        ['Orange', 'Orange Line'],
    ])('reads route %s as "%s"', (id, expected) => {
        expect(renderTextTrainlabel(makeTrain(), { ...route, id })).toMatch(
            new RegExp(`^${expected} train `)
        );
    });

    it.each(
        [greenLine, orangeLine, redLine, blueLine, mattapanLine].flatMap((line) =>
            Object.keys(line.routes).map((id) => [id, line.name])
        )
    )('has a readable name for route %s', (id, lineName) => {
        expect(renderTextTrainlabel(makeTrain(), { ...route, id })).toMatch(
            new RegExp(`^${lineName} Line `)
        );
    });

    it('reads the title of a route that has one', () => {
        const titled = { ...route, id: 'CR-Greenbush', title: 'Greenbush Line' };

        expect(renderTextTrainlabel(makeTrain(), titled)).toMatch(/^Greenbush Line train /);
    });
});

describe('station name abbreviation', () => {
    it.each([
        ['Boston University East', 'BU East'],
        ['Hynes Convention Center', 'Hynes'],
        ['Government Center', "Gov't Center"],
        ['Northeastern University', 'Northeastern'],
        ['Museum of Fine Arts', 'MFA'],
        ['Massachusetts Avenue', 'Mass Ave'],
    ])('shortens %s to %s', (name, expected) => {
        const abbreviating = makeRoute({
            id: 'Green-B',
            stations: [makeStation({ id: 's', name })],
            directionDestinations: ['Boston College', 'Government Center'],
        });

        expect(renderTextTrainlabel(makeTrain({ stationId: 's' }), abbreviating)).toContain(
            `Near ${expected} bound`
        );
    });
});
