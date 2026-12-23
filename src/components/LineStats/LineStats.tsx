import * as stats from '../../static_data.json';
import { LineName } from '../../types';
import { LastUpdatedStats } from './LastUpdatedStats';
import { LineStatsData, LineStatsTable } from './LineStatsTable';
import './LineStats.css';

interface Props {
    line: LineName;
}

export const LineStats: React.FunctionComponent<Props> = ({ line }) => {
    // JSON imports type `age` as string, so narrow it to the fleet shape here
    const lineStats = stats[line] as LineStatsData;

    return (
        <div className="stats-container">
            <LineStatsTable stats={lineStats} />
            <LastUpdatedStats stats={stats} />
        </div>
    );
};
