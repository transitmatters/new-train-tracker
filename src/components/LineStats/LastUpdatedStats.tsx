import dayjs from 'dayjs';

interface Props {
    stats: {
        Updated: string;
        Sources: {
            fleet_numbers: string;
        };
    };
}

export const LastUpdatedStats: React.FunctionComponent<Props> = ({ stats }) => (
    <p>
        {/* dayjs parses date-only strings as local time; new Date() would use UTC */}
        <span>Updated {dayjs(stats.Updated).format('MMM D, YYYY')}</span>{' '}
        <a href={stats.Sources.fleet_numbers}>(source)</a>
    </p>
);
