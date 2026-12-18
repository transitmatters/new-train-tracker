// React 18 has no inert prop, but passes the attribute through as long as it's a string
export const inertWhen = (isInert: boolean) => (isInert ? { inert: '' } : {});
