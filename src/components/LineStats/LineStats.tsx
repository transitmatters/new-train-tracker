import * as stats from '../../static_data.json';
import { LineName } from '../../types';
import { LastUpdatedStats } from './LastUpdatedStats';
import { LineStatsData, LineStatsTable } from './LineStatsTable';
import './LineStats.css';

interface Props {
    line: Exclude<LineName, 'CR'>;
}

export const LineStats: React.FunctionComponent<Props> = ({ line }) => {
    // JSON imports type `age` as string, so narrow it to the fleet shape here
    const lineStats = stats[line] as LineStatsData | undefined;

    return (
        <details className="stats-container">
            <summary className="stats-title">Stats for {line} Line</summary>
            {lineStats && <LineStatsTable stats={lineStats} />}
            <LastUpdatedStats stats={stats} />
        </details>
    );
};
