import { VehicleCategory } from './types';

// Months are 0-indexed, matching Date#getMonth.
// Holiday wraps run November through January.
const HOLIDAY_MONTHS = [10, 11, 0];

export const isHolidaySeason = (date: Date = new Date()) =>
    HOLIDAY_MONTHS.includes(date.getMonth());

// Holiday is hidden out of season; every other category, including pride (whose wrap
// stays on year round), is always available.
export const isCategoryInSeason = (category: VehicleCategory, date: Date = new Date()) => {
    if (category === 'holiday') {
        return isHolidaySeason(date);
    }
    return true;
};
