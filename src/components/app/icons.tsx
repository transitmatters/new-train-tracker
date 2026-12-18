import { ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
    <svg
        className="app-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        {children}
    </svg>
);

export const CloseIcon = () => (
    <Icon>
        <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
);

export const InfoIcon = () => (
    <Icon>
        <circle cx={12} cy={12} r={9} />
        <path d="M12 11v5M12 7.8v.2" />
    </Icon>
);

export const SnowflakeIcon = () => (
    <Icon>
        <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
    </Icon>
);
