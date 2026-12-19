import { commuterRailGroups } from '../../commuterRail';
import { useCategorySearchParam } from '../../hooks/searchParams';
import { isCategoryInSeason } from '../../seasons';
import { CATEGORIES } from './names';
import { LineView } from './useLineView';

interface SegmentsProps<T extends string> {
    label: string;
    options: { key: T; label: string }[];
    selected: T;
    onSelect: (key: T) => void;
}

const Segments = <T extends string>({ label, options, selected, onSelect }: SegmentsProps<T>) => (
    <div className="app-segments" role="group" aria-label={label}>
        {options.map((option) => (
            <button
                key={option.key}
                type="button"
                aria-pressed={option.key === selected}
                onClick={() => onSelect(option.key)}
            >
                {option.label}
            </button>
        ))}
    </div>
);

export const CategoryFilter: React.FC<{ view: LineView }> = ({ view }) => {
    const [, setCategory] = useCategorySearchParam();
    const options = CATEGORIES.filter(
        ({ key }) =>
            isCategoryInSeason(key) &&
            (view.line.name !== 'CR' || key === 'vehicles' || key === 'holiday')
    );
    return (
        <Segments
            label="Which trains to show"
            options={options}
            selected={view.category}
            onSelect={setCategory}
        />
    );
};

export const GroupFilter: React.FC<{ view: LineView }> = ({ view }) =>
    view.group ? (
        <Segments
            label="Part of the Commuter Rail"
            options={commuterRailGroups.map(({ id, label }) => ({ key: id, label }))}
            selected={view.group.id}
            onSelect={view.group.onSelect}
        />
    ) : null;
