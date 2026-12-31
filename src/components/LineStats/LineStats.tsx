import * as stats from '../../static_data.json';
import { LineName } from '../../types';
import { FleetList, LineStatsData } from './FleetList';
import { LastUpdatedStats } from './LastUpdatedStats';
import './LineStats.css';

interface Props {
    line: LineName;
}

export const LineStats: React.FunctionComponent<Props> = ({ line }) => {
    // JSON imports type `age` as string, so narrow it to the fleet shape here
    const { fleets, programLink, faq } = stats[line] as LineStatsData;

    return (
        <>
            <FleetList fleets={fleets} />
            {faq && (
                <details className="stats-faq">
                    <summary>{faq.question}</summary>
                    <p>
                        {faq.answer}
                        {faq.link && (
                            <>
                                {' '}
                                <a href={faq.link.url}>{faq.link.text}</a>.
                            </>
                        )}
                    </p>
                </details>
            )}
            <footer className="stats-footer">
                {programLink !== undefined && <a href={programLink}>About the new trains</a>}
                <LastUpdatedStats stats={stats} />
            </footer>
        </>
    );
};
