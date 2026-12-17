export type Phase = 'idle' | 'instructions' | 'initializing' | 'positioning' | 'stabilizing' | 'measuring' | 'interrupted' | 'completed' | 'failed' | 'cancelled';
const allowed: Record<Phase, Phase[]> = { idle: ['instructions'], instructions: ['initializing', 'idle'], initializing: ['positioning', 'failed', 'cancelled'], positioning: ['stabilizing', 'failed', 'cancelled', 'initializing'], stabilizing: ['measuring', 'positioning', 'failed', 'cancelled', 'initializing'], measuring: ['interrupted', 'completed', 'failed', 'cancelled', 'initializing'], interrupted: ['positioning', 'failed', 'cancelled', 'initializing'], completed: ['instructions', 'idle'], failed: ['instructions', 'idle'], cancelled: ['instructions', 'idle'] };
export function transition(from: Phase, to: Phase): Phase {
    return from === to || allowed[from].includes(to) ? to : from;
}
export const active: Phase[] = ['initializing', 'positioning', 'stabilizing', 'measuring', 'interrupted'];
