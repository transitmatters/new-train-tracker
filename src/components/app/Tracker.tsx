/*
The whole page: tabs for the lines, a map, and a sheet for the train you tap. Wide screens also get
a panel listing the trains. The tabs are at the top because phone browsers put their own toolbar at
the bottom.
*/
import { Info } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';

import { commuterRailGroups } from '../../commuterRail';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import logo from '../../images/logo.svg';
import { DonateCard } from '../DonateCard';
import { About, AboutHeading } from './About';
import { CategoryFilter, GroupFilter } from './Filters';
import { LineMap } from './LineMap';
import { LINE_TITLES, pluralizeTrains } from './names';
import { Sheet } from './Sheet';
import { Snowfall } from './Snowfall';
import { TrainDetails, TrainHeading } from './TrainDetails';
import { TrainList } from './TrainList';
import { countTrains, useLineView } from './useLineView';
import './app.css';

// Matches the desktop layout in app.css. The height leaves out phones held sideways.
const DESKTOP = '(min-width: 1024px) and (min-height: 501px)';
// Enough for all three parts of the Commuter Rail side by side
const WIDE = '(min-width: 1280px) and (min-height: 501px)';

type TrackerProps = Omit<Parameters<typeof useLineView>[0], 'isShowingAllGroups'>;

export const Tracker: React.FC<TrackerProps> = (props) => {
    const isDesktop = useMediaQuery(DESKTOP);
    const isShowingAllGroups = useMediaQuery(WIDE);
    const { view, groups, goToLine, counts } = useLineView({ ...props, isShowingAllGroups });
    const [isAboutOpen, setIsAboutOpen] = useState(false);
    const { selectedTrain, line } = view;
    const visibleGroups =
        isShowingAllGroups && line.name === 'CR' && view.status === 'ready'
            ? commuterRailGroups.filter((group) => countTrains(group.line, view.api) > 0)
            : [];
    const closeTrain = () => view.onSelectTrain(undefined);

    // The page itself scrolls, so a new map would otherwise open partway down
    useLayoutEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [line.name, view.group?.id]);

    return (
        <div className="app">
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
                        aria-label="About New Train Tracker"
                        onClick={() => setIsAboutOpen(true)}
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
                <CategoryFilter view={view} />
                {!isDesktop && <GroupFilter view={view} />}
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
            </main>
            {isDesktop && (
                <aside className="app-panel" aria-label="Trains">
                    <div className="app-panel-title">
                        <h2>{LINE_TITLES[line.name]}</h2>
                        <span>{view.status === 'ready' && pluralizeTrains(view.count)}</span>
                    </div>
                    {view.status === 'ready' && view.count > 0 && (
                        <TrainList view={view} groups={groups} />
                    )}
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
                label="About"
                isOpen={isAboutOpen}
                onClose={() => setIsAboutOpen(false)}
                header={<AboutHeading onClose={() => setIsAboutOpen(false)} />}
            >
                <About lineName={line.name} />
            </Sheet>
        </div>
    );
};
