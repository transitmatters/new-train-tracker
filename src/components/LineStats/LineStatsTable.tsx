export interface FleetStats {
    // Shown in small caps, e.g. "Type 10" or "CRRC". Omit when the fleet has no single name.
    type?: string;
    // Omit when a line has only one fleet and nothing to compare it to (e.g. Blue)
    age?: 'new' | 'old';
    // What's being counted, if not train cars
    unit?: string;
    // Use delivered/awaitingDelivery while a fleet is still arriving, then active/inactive
    delivered?: number;
    awaitingDelivery?: number;
    active?: number;
    inactive?: number;
}

export interface LineStatsData {
    // Listed newest first
    fleets: FleetStats[];
    programLink?: string;
}

interface LineStatsTableProps {
    stats: LineStatsData;
}

const STAT_LABELS: [keyof FleetStats, string][] = [
    ['delivered', 'Delivered'],
    ['awaitingDelivery', 'Awaiting Delivery'],
    ['active', 'Active'],
    ['inactive', 'Inactive'],
];

const AGE_LABELS = { new: 'New', old: 'Old' };

const FleetRows: React.FC<{ fleet: FleetStats }> = ({ fleet }) => (
    <tbody>
        {STAT_LABELS.map(([key, label]) => {
            const count = fleet[key];
            if (count === undefined) {
                return null;
            }
            return (
                <tr key={key}>
                    <td>
                        {fleet.age && `${AGE_LABELS[fleet.age]} `}
                        {fleet.type && (
                            <>
                                <span className="train-type-text">{fleet.type}</span>{' '}
                            </>
                        )}
                        {fleet.unit ?? 'Train Cars'} {label}:
                    </td>
                    <td className="stat-count">{count}</td>
                </tr>
            );
        })}
    </tbody>
);

export const LineStatsTable: React.FC<LineStatsTableProps> = ({ stats }) => (
    <table className="stats-table">
        {stats.fleets.map((fleet, index) => (
            <FleetRows key={index} fleet={fleet} />
        ))}
        {stats.programLink !== undefined && (
            <tfoot>
                <tr>
                    <td className="program-link" colSpan={2}>
                        Read more about the program <a href={stats.programLink}>here</a>
                    </td>
                </tr>
            </tfoot>
        )}
    </table>
);
