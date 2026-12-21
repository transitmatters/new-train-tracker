import { useSearchParams } from 'react-router-dom';
import { CATEGORIES, LINE_TITLES } from '../components/app/names';
import { Line, LineName, VehicleCategory } from '../types';
import { isCategoryInSeason } from '../seasons';

const DEFAULT_LINE: LineName = 'Green';
const DEFAULT_CATEGORY: VehicleCategory = 'new_vehicles';

const LINE_NAMES = Object.keys(LINE_TITLES) as LineName[];

// Links get typed and edited by hand, so this takes any case, and is undefined for anything that
// isn't a line
export const parseLineName = (param: string | null): LineName | undefined =>
    LINE_NAMES.find((name) => name.toLowerCase() === param?.toLowerCase());

// Read and update line ID search parameters
export const useLineSearchParam = (): [LineName, (newLine: Line) => void] => {
    const [searchParams, setSearchParams] = useSearchParams();

    const line = parseLineName(searchParams.get('line')) ?? DEFAULT_LINE;

    const setLine = (newLine: Line) => {
        searchParams.set('line', newLine.name);
        setSearchParams(searchParams);
    };

    return [line, setLine];
};

// Read and update train age search parameters
export const useCategorySearchParam = (): [VehicleCategory, (newAge: VehicleCategory) => void] => {
    const [searchParams, setSearchParams] = useSearchParams();

    const param = searchParams.get('category');
    const requested = CATEGORIES.find(({ key }) => key === param)?.key;
    // Without this, a bookmarked ?category=holiday in June shows an empty map with no tab selected
    const age = requested && isCategoryInSeason(requested) ? requested : DEFAULT_CATEGORY;

    const setAge = (newAge: VehicleCategory) => {
        searchParams.set('category', newAge);
        setSearchParams(searchParams);
    };

    return [age, setAge];
};
