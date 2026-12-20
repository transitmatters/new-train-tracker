import { LineName, VehicleCategory } from '../../types';

export const LINE_TITLES: Record<LineName, string> = {
    Green: 'Green Line',
    Orange: 'Orange Line',
    Red: 'Red Line',
    Blue: 'Blue Line',
    Mattapan: 'Mattapan Line',
    CR: 'Commuter Rail',
};

export const pluralizeTrains = (count: number) => `${count} ${count === 1 ? 'train' : 'trains'}`;

export const CATEGORIES: { key: VehicleCategory; label: string }[] = [
    { key: 'vehicles', label: 'All' },
    { key: 'new_vehicles', label: 'New' },
    { key: 'old_vehicles', label: 'Old' },
    { key: 'pride', label: 'Pride' },
    { key: 'holiday', label: 'Holiday' },
];
