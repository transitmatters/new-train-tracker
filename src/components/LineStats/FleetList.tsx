export interface FleetStats {
    // The model or builder, e.g. "Type 10" or "CRRC". Omit when the fleet has no single name.
    type?: string;
    age?: 'new' | 'old';
    // What's being counted, if not train cars
    unit?: string;
    // Use delivered/awaitingDelivery while a fleet is still arriving, then active/inactive
    delivered?: number;
    awaitingDelivery?: number;
    active?: number;
    inactive?: number;
    // Anything the counts don't make clear
    note?: string;
}

export interface LineStatsData {
    // Listed newest first
    fleets: FleetStats[];
    programLink?: string;
    // A question riders are likely to have, with an answer they can open
    faq?: {
        question: string;
        answer: string;
        // Ends the answer
        link?: { text: string; url: string };
    };
}

const STATS = [
    { key: 'delivered', label: 'delivered' },
    { key: 'awaitingDelivery', label: 'awaiting delivery' },
    { key: 'active', label: 'active' },
    { key: 'inactive', label: 'inactive' },
] as const;

const AGE_LABELS = { new: 'New', old: 'Old' };

const getFleetName = ({ type, unit }: FleetStats) =>
    type ? `${type} ${unit ?? 'train cars'}` : (unit ?? 'Train cars');

const Fleet: React.FC<{ fleet: FleetStats }> = ({ fleet }) => {
    const counts = STATS.flatMap(({ key, label }) => {
        const count = fleet[key];
        return count === undefined ? [] : [{ label, count }];
    });
    const total = counts.reduce((sum, { count }) => sum + count, 0);

    return (
        <section className="fleet">
            <h3>
                <span>{getFleetName(fleet)}</span>
                {fleet.age && (
                    <span className={`fleet-age is-${fleet.age}`}>{AGE_LABELS[fleet.age]}</span>
                )}
            </h3>
            {/* How much of the fleet is here, or running. The counts below say the same. */}
            {counts.length === 2 && total > 0 && (
                <div className="fleet-bar" aria-hidden="true">
                    <span style={{ width: `${(100 * counts[0].count) / total}%` }} />
                </div>
            )}
            <dl>
                {counts.map(({ label, count }) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{count}</dd>
                    </div>
                ))}
            </dl>
            {fleet.note && <p className="fleet-note">{fleet.note}</p>}
        </section>
    );
};

export const FleetList: React.FC<{ fleets: FleetStats[] }> = ({ fleets }) => (
    <>
        {fleets.map((fleet, index) => (
            <Fleet key={index} fleet={fleet} />
        ))}
    </>
);
