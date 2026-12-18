/*
The Commuter Rail, drawn as three groups of lines that each branch out from a Boston terminal:
the Northside lines going up from North Station, and the Southside and Old Colony lines going down
from South Station.

Stations are kept in commuter_rail_stations.json instead of being fetched, since fetching them
would take a request for each of the 16 routes below.
*/
import stationsById from './commuter_rail_stations.json';
import { line, start, stationRange, wiggle } from './paths';
import { CommuterRailTrain, Line, LineShape, Route, Station, Train } from './types';

type StationId = keyof typeof stationsById;

// A stretch of track that shifts sideways into its own column, then runs straight
interface Branch {
    shift: number;
    // How far down the page the shift takes, if not the default
    length?: number;
    stations: StationId[];
}

interface CommuterRailRoute {
    name: string;
    group: 'north' | 'south' | 'oldColony';
    trunk: StationId[];
    branches: Branch[];
}

const STATION_SPACING = 8;

const GROUPS = {
    north: { y: 0, theta: -90 },
    south: { y: 26, theta: 90 },
    oldColony: { y: 216, theta: 90 },
} satisfies Record<CommuterRailRoute['group'], { y: number; theta: number }>;

const toBeverly: StationId[] = [
    'place-chels',
    'place-ER-0099',
    'place-ER-0117',
    'place-ER-0128',
    'place-ER-0168',
    'place-ER-0183',
];
const toWalpole: StationId[] = [
    'place-rugg',
    'place-DB-0095',
    'place-FB-0109',
    'place-FB-0118',
    'place-FB-0125',
    'place-FB-0143',
    'place-FB-0148',
    'place-FB-0166',
    'place-FB-0191',
];
const toCantonJunction: StationId[] = [
    'place-rugg',
    'place-NEC-2203',
    'place-NEC-2173',
    'place-NEC-2139',
];
const toBraintree: StationId[] = ['place-sstat', 'place-jfk', 'place-qnctr', 'place-brntn'];
const toEastTaunton: StationId[] = [
    'place-MM-0150',
    'place-MM-0186',
    'place-MM-0200',
    'place-MM-0219',
    'place-MM-0277',
    'place-MBS-0350',
    'place-NBM-0374',
];

// Keyed by MBTA route ID, plus the branches that server/chalicelib/routes.py derives
const COMMUTER_RAIL_ROUTES: Record<string, CommuterRailRoute> = {
    'CR-Fitchburg': {
        name: 'Fitchburg Line',
        group: 'north',
        trunk: ['place-north'],
        branches: [
            {
                shift: -36,
                stations: [
                    'place-portr',
                    'place-FR-0064',
                    'place-FR-0074',
                    'place-FR-0098',
                    'place-FR-0115',
                    'place-FR-0132',
                    'place-FR-0147',
                    'place-FR-0167',
                    'place-FR-0201',
                    'place-FR-0219',
                    'place-FR-0253',
                    'place-FR-0301',
                    'place-FR-0361',
                    'place-FR-0394',
                    'place-FR-0451',
                    'place-FR-0494',
                    'place-FR-3338',
                ],
            },
        ],
    },
    'CR-Lowell': {
        name: 'Lowell Line',
        group: 'north',
        trunk: ['place-north'],
        branches: [
            {
                shift: -18,
                stations: [
                    'place-NHRML-0055',
                    'place-NHRML-0073',
                    'place-NHRML-0078',
                    'place-NHRML-0127',
                    'place-NHRML-0152',
                    'place-NHRML-0218',
                    'place-NHRML-0254',
                ],
            },
        ],
    },
    'CR-Haverhill': {
        name: 'Haverhill Line',
        group: 'north',
        trunk: ['place-north'],
        branches: [
            {
                shift: 0,
                stations: [
                    'place-mlmnl',
                    'place-ogmnl',
                    'place-WR-0062',
                    'place-WR-0067',
                    'place-WR-0075',
                    'place-WR-0085',
                    'place-WR-0099',
                    'place-WR-0120',
                    'place-WR-0163',
                    'place-WR-0205',
                    'place-WR-0228',
                    'place-WR-0264',
                    'place-WR-0325',
                    'place-WR-0329',
                ],
            },
        ],
    },
    'CR-Newburyport': {
        name: 'Newburyport/Rockport Line',
        group: 'north',
        trunk: ['place-north'],
        branches: [
            {
                shift: 18,
                stations: [
                    ...toBeverly,
                    'place-ER-0208',
                    'place-ER-0227',
                    'place-ER-0276',
                    'place-ER-0312',
                    'place-ER-0362',
                ],
            },
        ],
    },
    'CR-Rockport': {
        name: 'Newburyport/Rockport Line',
        group: 'north',
        trunk: ['place-north'],
        branches: [
            { shift: 18, stations: toBeverly },
            {
                shift: 18,
                stations: [
                    'place-GB-0198',
                    'place-GB-0229',
                    'place-GB-0254',
                    'place-GB-0296',
                    'place-GB-0316',
                    'place-GB-0353',
                ],
            },
        ],
    },
    'CR-Worcester': {
        name: 'Framingham/Worcester Line',
        group: 'south',
        trunk: ['place-sstat', 'place-bbsta'],
        branches: [
            {
                shift: -39,
                stations: [
                    'place-WML-0025',
                    'place-WML-0035',
                    'place-WML-0081',
                    'place-WML-0091',
                    'place-WML-0102',
                    'place-WML-0125',
                    'place-WML-0135',
                    'place-WML-0147',
                    'place-WML-0177',
                    'place-WML-0199',
                    'place-WML-0214',
                    'place-WML-0252',
                    'place-WML-0274',
                    'place-WML-0340',
                    'place-WML-0364',
                    'place-WML-0442',
                ],
            },
        ],
    },
    'CR-Needham': {
        name: 'Needham Line',
        group: 'south',
        trunk: ['place-sstat', 'place-bbsta'],
        branches: [
            {
                shift: -26,
                stations: [
                    'place-rugg',
                    'place-forhl',
                    'place-NB-0064',
                    'place-NB-0072',
                    'place-NB-0076',
                    'place-NB-0080',
                    'place-NB-0109',
                    'place-NB-0120',
                    'place-NB-0127',
                    'place-NB-0137',
                ],
            },
        ],
    },
    'CR-Franklin': {
        name: 'Franklin/Foxboro Line',
        group: 'south',
        trunk: ['place-sstat', 'place-bbsta'],
        branches: [
            {
                shift: -13,
                stations: [...toWalpole, 'place-FB-0230', 'place-FB-0275', 'place-FB-0303'],
            },
        ],
    },
    'CR-Foxboro': {
        name: 'Franklin/Foxboro Line',
        group: 'south',
        trunk: ['place-sstat', 'place-bbsta'],
        branches: [
            { shift: -13, stations: toWalpole },
            { shift: 13, stations: ['place-FS-0049'] },
        ],
    },
    'CR-Providence': {
        name: 'Providence/Stoughton Line',
        group: 'south',
        trunk: ['place-sstat', 'place-bbsta'],
        branches: [
            {
                shift: 13,
                stations: [
                    ...toCantonJunction,
                    'place-NEC-2108',
                    'place-NEC-2040',
                    'place-NEC-1969',
                    'place-NEC-1919',
                    'place-NEC-1891',
                    'place-NEC-1851',
                    'place-NEC-1768',
                    'place-NEC-1659',
                ],
            },
        ],
    },
    'CR-Stoughton': {
        name: 'Providence/Stoughton Line',
        group: 'south',
        trunk: ['place-sstat', 'place-bbsta'],
        branches: [
            { shift: 13, stations: toCantonJunction },
            // Longer, to end clear of the label for Readville
            { shift: 13, length: 24, stations: ['place-SB-0156', 'place-SB-0189'] },
        ],
    },
    'CR-Fairmount': {
        name: 'Fairmount Line',
        group: 'south',
        trunk: ['place-sstat'],
        branches: [
            {
                shift: 39,
                stations: [
                    'place-DB-2265',
                    'place-DB-2258',
                    'place-DB-2249',
                    'place-DB-2240',
                    'place-DB-2230',
                    'place-DB-2222',
                    'place-DB-2205',
                    'place-DB-0095',
                ],
            },
        ],
    },
    'CR-FallRiver': {
        name: 'Fall River/New Bedford Line',
        group: 'oldColony',
        trunk: toBraintree,
        branches: [
            { shift: -18, stations: toEastTaunton },
            { shift: -12, stations: ['place-FRS-0054', 'place-FRS-0109'] },
        ],
    },
    'CR-NewBedford': {
        name: 'Fall River/New Bedford Line',
        group: 'oldColony',
        trunk: toBraintree,
        branches: [
            { shift: -18, stations: toEastTaunton },
            { shift: 12, stations: ['place-NBM-0523', 'place-NBM-0546'] },
        ],
    },
    'CR-Kingston': {
        name: 'Kingston Line',
        group: 'oldColony',
        trunk: toBraintree,
        branches: [
            {
                shift: 14,
                stations: [
                    'place-PB-0158',
                    'place-PB-0194',
                    'place-PB-0212',
                    'place-PB-0245',
                    'place-PB-0281',
                    'place-KB-0351',
                ],
            },
        ],
    },
    'CR-Greenbush': {
        name: 'Greenbush Line',
        group: 'oldColony',
        trunk: ['place-sstat', 'place-jfk', 'place-qnctr'],
        branches: [
            {
                shift: 34,
                stations: [
                    'place-GRB-0118',
                    'place-GRB-0146',
                    'place-GRB-0162',
                    'place-GRB-0183',
                    'place-GRB-0199',
                    'place-GRB-0233',
                    'place-GRB-0276',
                ],
            },
        ],
    },
};

const getStationIds = ({ trunk, branches }: CommuterRailRoute) => [
    ...trunk,
    ...branches.flatMap(({ stations }) => stations),
];

const straight = (stations: StationId[]) =>
    stationRange({
        stations,
        // A zero-length segment has no defined position, so a lone station gets a sliver of track
        commands: [line(Math.max(0.01, (stations.length - 1) * STATION_SPACING))],
    });

const getShape = ({ group, trunk, branches }: CommuterRailRoute): LineShape[] => {
    const { y, theta } = GROUPS[group];
    // Shifts are to the right of the page, which is the other way around for a line going up
    const side = theta === 90 ? 1 : -1;
    return [
        start(0, y, theta),
        straight(trunk),
        ...branches.flatMap(({ shift, length, stations }, index) => [
            wiggle(length ?? (index === 0 ? 30 : 14), side * shift),
            straight(stations),
        ]),
    ];
};

const isTerminal = (stationId: string, { trunk, branches }: CommuterRailRoute) =>
    stationId === trunk[0] || stationId === branches.at(-1)?.stations.at(-1);

export const commuterRailLine: Line = {
    name: 'CR',
    abbreviation: 'CR',
    color: '#b565a7',
    colorSecondary: '#80276c',
    getStationLabelPosition: ({ stationId, routeId, isRouteFocused }) => {
        const route = COMMUTER_RAIL_ROUTES[routeId];
        if (isTerminal(stationId, route)) {
            // Past the end of the line, where there's no track to cover
            return (stationId === route.trunk[0]) === (route.group === 'north') ? 'below' : 'above';
        }
        if (!isRouteFocused) {
            return null;
        }
        // Labels to the right of the outermost lines would be cut off by the edge of the map
        const column = route.branches.reduce((total, { shift }) => total + shift, 0);
        return column > 20 ? 'left' : 'right';
    },
    routes: Object.fromEntries(
        Object.entries(COMMUTER_RAIL_ROUTES).map(([routeId, route]) => [
            routeId,
            { shape: getShape(route) },
        ])
    ),
};

const routesInfo: Record<string, Route> = Object.fromEntries(
    Object.entries(COMMUTER_RAIL_ROUTES).map(([routeId, route]) => [
        routeId,
        {
            shape: [],
            title: route.name,
            labelGroup: route.group,
            positionsTrainsByLocation: true,
        },
    ])
);

const stationsByRoute: Record<string, Station[]> = Object.fromEntries(
    Object.entries(COMMUTER_RAIL_ROUTES).map(([routeId, route]) => [
        routeId,
        getStationIds(route).map((id) => ({ id, ...stationsById[id], offset: 0 })),
    ])
);

export const buildCommuterRailApi = (commuterRailTrains: CommuterRailTrain[]) => {
    const trainsByRoute: Record<string, Train[]> = Object.fromEntries(
        Object.keys(COMMUTER_RAIL_ROUTES).map((routeId) => [routeId, []])
    );
    commuterRailTrains.forEach((train) => {
        trainsByRoute[train.route]?.push({
            ...train,
            isNewTrain: false,
            isFourCar: false,
            isPrideCar: false,
            carriages: [],
            yearBuilt: '',
        });
    });
    return { routesInfo, stationsByRoute, trainsByRoute, isReady: true as const };
};

// Each group is about one phone screen, where the whole network would take several
export const commuterRailGroups = (
    [
        { id: 'north', label: 'Northside' },
        { id: 'south', label: 'Southside' },
        { id: 'oldColony', label: 'Old Colony' },
    ] as const
).map((group) => ({
    ...group,
    line: {
        ...commuterRailLine,
        routes: Object.fromEntries(
            Object.entries(commuterRailLine.routes).filter(
                ([routeId]) => COMMUTER_RAIL_ROUTES[routeId].group === group.id
            )
        ),
    },
}));
