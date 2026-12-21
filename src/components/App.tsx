import { useEffect, useLayoutEffect } from 'react';
import Favicon from 'react-favicon';

import { commuterRailLine } from '../commuterRail';
import { greenLine, orangeLine, redLine, blueLine, mattapanLine } from '../lines';
import { useMbtaApi } from '../hooks/useMbtaApi';
import { useCommuterRail } from '../hooks/useCommuterRail';

import { ActionBanner } from './ActionBanner';
import { BetaRumNotice } from './BetaRumNotice';
import { setCssVariable } from './util';

import favicon from '../images/favicon.png';
import { Tracker } from './app/Tracker';
import { LineName, Line as TLine } from '../types';

import { useSearchParams } from 'react-router-dom';
import { parseLineName, useLineSearchParam, useCategorySearchParam } from '../hooks/searchParams';

const subwayLines: Record<Exclude<LineName, 'CR'>, TLine> = {
    Green: greenLine,
    Orange: orangeLine,
    Red: redLine,
    Blue: blueLine,
    Mattapan: mattapanLine,
};

const allLines = [...Object.values(subwayLines), commuterRailLine];

export const App: React.FC = () => {
    const [searchParams] = useSearchParams();
    const [lineSearchParam, setLineSearchParam] = useLineSearchParam();
    const [ageSearchParam] = useCategorySearchParam();

    const api = useMbtaApi(Object.values(subwayLines), ageSearchParam);

    // Commuter Rail isn't sorted into old and new trains, so it shows all of them unless they're
    // being narrowed down to the holiday ones
    const isCommuterRail = lineSearchParam === 'CR';
    const commuterRailCategory = ageSearchParam === 'holiday' ? 'holiday' : 'vehicles';
    const commuterRail = useCommuterRail(isCommuterRail, commuterRailCategory);
    const selectedLine = isCommuterRail ? commuterRailLine : subwayLines[lineSearchParam];

    useLayoutEffect(() => {
        const backgroundColor = selectedLine.colorSecondary;
        setCssVariable('--line-color', backgroundColor);
        setCssVariable('--line-color-transparent', backgroundColor + '00');
    }, [selectedLine]);

    useEffect(() => {
        // Do not override the line if the query string has a real one
        if (parseLineName(searchParams.get('line'))) {
            return;
        }

        // Do not run until api is ready
        if (!api.isReady) {
            return;
        }

        const lineWithTrains = Object.values(subwayLines).find((line) => {
            const routeIds = Object.keys(line.routes);
            if (api.trainsByRoute) {
                return routeIds.some((routeId) => api.trainsByRoute![routeId].length > 0);
            }
        });

        if (lineWithTrains) {
            setLineSearchParam(lineWithTrains);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api.isReady]);

    return (
        <>
            <Favicon url={favicon} />
            <ActionBanner />
            <Tracker
                lines={allLines}
                selectedLine={selectedLine}
                subwayApi={api}
                commuterRail={commuterRail}
                category={ageSearchParam}
            />
            <BetaRumNotice />
        </>
    );
};
