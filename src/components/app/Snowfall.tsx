import { CSSProperties, useMemo } from 'react';

const FLAKES = 36;

// Each flake gets its own place, size and speed. The negative delay means it's already snowing
// when the page opens, rather than every flake starting at the top together.
const makeFlake = (): CSSProperties => {
    const duration = 9 + Math.random() * 9;
    return {
        '--x': `${Math.random() * 100}%`,
        '--size': `${2 + Math.random() * 4}px`,
        '--drift': `${(Math.random() - 0.5) * 80}px`,
        '--opacity': `${0.35 + Math.random() * 0.45}`,
        '--duration': `${duration}s`,
        '--delay': `${-Math.random() * duration}s`,
    };
};

// Soft snow over the map for the holiday trains. Purely decorative, and off for reduced motion.
export const Snowfall: React.FC = () => {
    const flakes = useMemo(() => Array.from({ length: FLAKES }, makeFlake), []);
    return (
        <div className="app-snow" aria-hidden="true">
            {flakes.map((style, i) => (
                // The flakes never change or reorder
                // eslint-disable-next-line react/no-array-index-key
                <span key={i} style={style} />
            ))}
        </div>
    );
};
