// The trains drawn at a point on the screen, by vehicle ID
export const getTrainIdsAtPoint = (x: number, y: number): Set<string> => {
    const ids = new Set<string>();
    document.elementsFromPoint(x, y).forEach((element) => {
        const id = element.closest('.train')?.getAttribute('data-vehicle-id');
        if (id) {
            ids.add(id);
        }
    });
    return ids;
};

/*
Which train a tap is for, when several are in the same place. The first tap gets the one on top, and
each one after that gets the next one down, then starts over.
*/
export const pickTrainFromStack = (
    // From the top down
    stack: string[],
    selectedId: string | undefined
): string | undefined => {
    const selectedIndex = selectedId === undefined ? -1 : stack.indexOf(selectedId);
    return stack[(selectedIndex + 1) % stack.length];
};
