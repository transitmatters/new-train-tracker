import { useCallback, useSyncExternalStore } from 'react';

export const useMediaQuery = (query: string) =>
    useSyncExternalStore(
        useCallback(
            (onChange) => {
                const list = window.matchMedia(query);
                list.addEventListener('change', onChange);
                return () => list.removeEventListener('change', onChange);
            },
            [query]
        ),
        () => window.matchMedia(query).matches
    );
