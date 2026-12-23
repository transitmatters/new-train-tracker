/*
The whole page: tabs for the lines, a map, and a sheet for the train you tap. Wide screens also get
a panel listing the trains, which phones get in a sheet instead. The tabs are at the top because
phone browsers put their own toolbar at the bottom.
*/
import { Info, List, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useEffect, useLayoutEffect, useState } from 'react';

import { commuterRailGroups } from '../../commuterRail';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import logo from '../../images/logo.svg';
import { DonateCard } from '../DonateCard';
import { Footer } from '../Footer';
import { CategoryFilter, GroupFilter } from './Filters';
import { LineMap } from './LineMap';
import { LINE_TITLES, pluralizeTrains } from './names';
import { Sheet } from './Sheet';
import { Snowfall } from './Snowfall';
import { Stats, StatsHeading } from './Stats';
import { TrainDetails, TrainHeading } from './TrainDetails';
import { TrainList, TrainListHeading } from './TrainList';
import { countTrains, useLineView } from './useLineView';
import './app.css';

// Matches the desktop layout in app.css. The height leaves out phones held sideways.
const DESKTOP = '(min-width: 1024px) and (min-height: 501px)';
// Enough for all three parts of the Commuter Rail side by side
const WIDE = '(min-width: 1280px) and (min-height: 501px)';

// Remembers whether the train list beside the map is closed, in this browser
const PANEL_CLOSED_KEY = 'ntt:panel-closed';

const readPanelClosed = (): boolean => {
    try {
        return window.localStorage.getItem(PANEL_CLOSED_KEY) === 'true';
    } catch {
        return false;
    }
};

const writePanelClosed = (isClosed: boolean) => {
    try {
        window.localStorage.setItem(PANEL_CLOSED_KEY, String(isClosed));
    } catch {
        // Storage can be unavailable (private mode, blocked site data); the choice then only
        // lasts for the current page view.
    }
};

type TrackerProps = Omit<Parameters<typeof useLineView>[0], 'isShowingAllGroups'>;

export const Tracker: React.FC<TrackerProps> = (props) => {
    const isDesktop = useMediaQuery(DESKTOP);
    const isShowingAllGroups = useMediaQuery(WIDE);
    const { view, groups, goToLine, counts } = useLineView({ ...props, isShowingAllGroups });
    const [openSheet, setOpenSheet] = useState<'stats' | 'trains'>();
    const [isPanelClosed, setIsPanelClosed] = useState(readPanelClosed);
    const togglePanel = (isClosed: boolean) => {
        setIsPanelClosed(isClosed);
        writePanelClosed(isClosed);
    };
    const { selectedTrain, line } = view;
    // A train's details and the stats open in the sidebar, so it opens for them even when the list
    // is closed, and the map moves over
    const hasPanel = isDesktop && (!isPanelClosed || !!selectedTrain || openSheet === 'stats');
    const visibleGroups =
        isShowingAllGroups && line.name === 'CR' && view.status === 'ready'
            ? commuterRailGroups.filter((group) => countTrains(group.line, view.api) > 0)
            : [];
    const closeTrain = () => view.onSelectTrain(undefined);
    const closeSheet = () => setOpenSheet(undefined);
    const showSheet = (sheet: 'stats' | 'trains') => {
        closeTrain();
        setOpenSheet(sheet);
    };
    const hasTrains = view.status === 'ready' && view.count > 0;

    // Only one sheet at a time: a train that's tapped takes the place of the stats or the list
    const hasSelectedTrain = !!selectedTrain;
    useEffect(() => {
        if (hasSelectedTrain) {
            setOpenSheet(undefined);
        }
    }, [hasSelectedTrain]);

    // The page itself scrolls, so a new map would otherwise open partway down
    useLayoutEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [line.name, view.group?.id]);

    return (
        <div className="app" data-panel={isDesktop ? (hasPanel ? 'open' : 'closed') : undefined}>
            <header className="app-top">
                <div className="app-brand">
                    <a
                        href="https://transitmatters.org"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="TransitMatters"
                    >
                        <img src={logo} alt="" />
                    </a>
                    <h1>New Train Tracker</h1>
                    <button
                        type="button"
                        className="app-icon-button"
                        aria-label={`Stats for ${LINE_TITLES[line.name]}`}
                        onClick={() => showSheet('stats')}
                    >
                        <Info className="app-icon" />
                    </button>
                </div>
                <nav className="app-tabs" aria-label="Lines">
                    {props.lines.map((tabLine) => (
                        <button
                            key={tabLine.name}
                            type="button"
                            aria-current={tabLine.name === line.name ? 'page' : undefined}
                            aria-label={`${LINE_TITLES[tabLine.name]}, ${pluralizeTrains(counts.get(tabLine.name) ?? 0)}`}
                            onClick={() => goToLine(tabLine.name)}
                        >
                            <span
                                className="app-bullet"
                                style={{ '--tab-color': tabLine.colorSecondary }}
                            >
                                {tabLine.abbreviation}
                            </span>
                            <span>{counts.get(tabLine.name)}</span>
                        </button>
                    ))}
                </nav>
                {isDesktop ? (
                    <CategoryFilter view={view} />
                ) : (
                    <>
                        <div className="app-controls">
                            <CategoryFilter view={view} />
                            <button
                                type="button"
                                className="app-list-open"
                                aria-label="Show the list of trains"
                                disabled={!hasTrains}
                                onClick={() => showSheet('trains')}
                            >
                                <List className="app-icon" />
                            </button>
                        </div>
                        <GroupFilter view={view} />
                    </>
                )}
            </header>
            {view.category === 'holiday' && <Snowfall />}
            <main className="app-scroll" data-selected={!!selectedTrain}>
                {isDesktop && <GroupFilter view={view} />}
                {visibleGroups.length > 0 ? (
                    <div className="app-maps">
                        {visibleGroups.map((group) => (
                            <section key={group.id} aria-label={group.label}>
                                <h2>{group.label}</h2>
                                <LineMap view={{ ...view, line: group.line }} />
                            </section>
                        ))}
                    </div>
                ) : (
                    <LineMap view={view} />
                )}
                {isDesktop && !hasPanel && (
                    <button
                        type="button"
                        className="app-panel-open"
                        aria-label="Show the list of trains"
                        onClick={() => togglePanel(false)}
                    >
                        <PanelRightOpen className="app-icon" />
                    </button>
                )}
                <Footer version={process.env.GIT_ABR_VERSION} />
            </main>
            {hasPanel && (
                <aside className="app-panel" aria-label="Trains">
                    <div className="app-panel-title">
                        <h2>{LINE_TITLES[line.name]}</h2>
                        <span>{view.status === 'ready' && pluralizeTrains(view.count)}</span>
                        <button
                            type="button"
                            className="app-icon-button"
                            aria-label="Hide the list of trains"
                            onClick={() => togglePanel(true)}
                        >
                            <PanelRightClose className="app-icon" />
                        </button>
                    </div>
                    {hasTrains && <TrainList view={view} groups={groups} />}
                </aside>
            )}
            <DonateCard />
            <Sheet
                label="Train details"
                isOpen={!!selectedTrain}
                onClose={closeTrain}
                header={
                    selectedTrain && <TrainHeading listed={selectedTrain} onClose={closeTrain} />
                }
            >
                {selectedTrain && <TrainDetails listed={selectedTrain} />}
            </Sheet>
            <Sheet
                label="Stats"
                isOpen={openSheet === 'stats'}
                onClose={closeSheet}
                header={<StatsHeading lineName={line.name} onClose={closeSheet} />}
            >
                <Stats lineName={line.name} />
            </Sheet>
            {!isDesktop && (
                <Sheet
                    label="Trains"
                    isOpen={openSheet === 'trains' && hasTrains}
                    onClose={closeSheet}
                    header={<TrainListHeading view={view} onClose={closeSheet} />}
                >
                    <TrainList view={view} groups={groups} />
                </Sheet>
            )}
        </div>
    );
};
