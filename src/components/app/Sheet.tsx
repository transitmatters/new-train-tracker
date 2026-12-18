import classNames from 'classnames';
import { PointerEvent, ReactNode, useRef, useState } from 'react';

import { inertWhen } from './inertWhen';

// How far a drag has to go to count as one, rather than snapping back
const DRAG_THRESHOLD = 56;

interface SheetProps {
    label: string;
    // Always visible, and the part that can be dragged
    header: ReactNode;
    children: ReactNode;
    isOpen: boolean;
    onClose: () => void;
}

export const Sheet: React.FC<SheetProps> = ({ label, header, children, isOpen, onClose }) => {
    const dragStart = useRef<number | null>(null);
    const [drag, setDrag] = useState(0);

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        // Buttons in the header still need their taps
        if (event.target instanceof Element && event.target.closest('button, a')) {
            return;
        }
        dragStart.current = event.clientY;
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (dragStart.current !== null) {
            setDrag(Math.max(0, event.clientY - dragStart.current));
        }
    };

    const endDrag = () => {
        if (dragStart.current === null) {
            return;
        }
        dragStart.current = null;
        setDrag(0);
        if (drag > DRAG_THRESHOLD) {
            onClose();
        }
    };

    return (
        <section
            className={classNames('app-sheet', {
                'is-open': isOpen,
                'is-dragging': drag !== 0,
            })}
            style={{ '--drag': `${drag}px` }}
            aria-label={label}
            // Not focusable or read out while it's off screen
            {...inertWhen(!isOpen)}
        >
            <div
                className="app-sheet-header"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                <div className="app-sheet-grabber" />
                {header}
            </div>
            <div className="app-sheet-body">{children}</div>
        </section>
    );
};
