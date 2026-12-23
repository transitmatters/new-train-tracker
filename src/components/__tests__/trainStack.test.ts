import { pickTrainFromStack } from '../trainStack';

describe('pickTrainFromStack', () => {
    it('goes down through every train in the stack, then starts over', () => {
        const stack = ['top', 'middle', 'bottom'];

        expect(pickTrainFromStack(stack, undefined)).toBe('top');
        expect(pickTrainFromStack(stack, 'top')).toBe('middle');
        expect(pickTrainFromStack(stack, 'middle')).toBe('bottom');
        expect(pickTrainFromStack(stack, 'bottom')).toBe('top');
    });

    it('starts at the top when the selected train is somewhere else', () => {
        expect(pickTrainFromStack(['top', 'bottom'], 'elsewhere')).toBe('top');
    });

    it('keeps a train that is on its own', () => {
        expect(pickTrainFromStack(['only'], 'only')).toBe('only');
    });

    it('has nothing to pick when there are no trains', () => {
        expect(pickTrainFromStack([], 'elsewhere')).toBeUndefined();
    });
});
