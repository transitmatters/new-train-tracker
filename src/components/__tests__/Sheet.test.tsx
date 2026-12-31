import { fireEvent, render, screen } from '@testing-library/react';

import { Sheet } from '../app/Sheet';

const renderSheet = () => {
    const onClose = jest.fn();
    render(
        <Sheet
            label="Stats"
            isOpen
            onClose={onClose}
            header={
                <>
                    <h2>Title</h2>
                    <button type="button">Close</button>
                </>
            }
        >
            Body
        </Sheet>
    );
    return { onClose, sheet: screen.getByRole('region', { name: 'Stats' }) };
};

// Presses on the element, then moves down the screen by the distance without letting go
const drag = (element: HTMLElement, distance: number) => {
    fireEvent.pointerDown(element, { clientY: 100 });
    fireEvent.pointerMove(element, { clientY: 100 + distance });
};

describe('Sheet', () => {
    beforeEach(() => {
        // jsdom has neither of these. Without PointerEvent, the events here have no coordinates.
        window.PointerEvent ??= MouseEvent as typeof PointerEvent;
        Element.prototype.setPointerCapture = jest.fn();
    });

    it('follows a drag down, and closes when let go far enough', () => {
        const { onClose, sheet } = renderSheet();
        const title = screen.getByRole('heading');

        drag(title, 57);
        expect(sheet).toHaveClass('is-dragging');
        expect(sheet.style.getPropertyValue('--drag')).toBe('57px');
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.pointerUp(title);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(sheet).not.toHaveClass('is-dragging');
    });

    it('snaps back after a short drag', () => {
        const { onClose, sheet } = renderSheet();
        const title = screen.getByRole('heading');

        drag(title, 56);
        expect(sheet.style.getPropertyValue('--drag')).toBe('56px');
        fireEvent.pointerUp(title);

        expect(onClose).not.toHaveBeenCalled();
        expect(sheet.style.getPropertyValue('--drag')).toBe('0px');
    });

    it('does not move up', () => {
        const { sheet } = renderSheet();

        drag(screen.getByRole('heading'), -80);

        expect(sheet.style.getPropertyValue('--drag')).toBe('0px');
    });

    it('leaves presses on its buttons alone', () => {
        const { onClose, sheet } = renderSheet();
        const button = screen.getByRole('button', { name: 'Close' });

        drag(button, 80);
        expect(sheet).not.toHaveClass('is-dragging');

        fireEvent.pointerUp(button);
        expect(onClose).not.toHaveBeenCalled();
    });

    it('ignores a pointer that was never pressed', () => {
        const { sheet } = renderSheet();

        fireEvent.pointerMove(screen.getByRole('heading'), { clientY: 200 });

        expect(sheet).not.toHaveClass('is-dragging');
    });
});
