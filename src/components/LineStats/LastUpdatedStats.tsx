import dayjs from 'dayjs';

interface Props {
    stats: {
        Updated: string;
        Sources: {
            fleet_numbers: string;
        };
    };
}

export const LastUpdatedStats: React.FunctionComponent<Props> = ({ stats }) => {
    return (
        <div className={'updated'}>
            <span style={{ fontWeight: 'bold' }}>Fleet info last updated: </span>
            {/* dayjs parses date-only strings as local time; new Date() would use UTC */}
            <span>{dayjs(stats.Updated).format('ddd MMM DD YYYY')}</span>{' '}
            {/* Kept together, so the closing parenthesis can't wrap onto its own line */}
            <span className="updated-source">
                (<a href={stats.Sources.fleet_numbers}>source</a>)
            </span>
        </div>
    );
};
