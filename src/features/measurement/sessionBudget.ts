/** Monotonic session limits. Only validated pulse progress renews the search window. */
export const NO_SIGNAL_MS = 120_000;
export const MAX_SESSION_MS = 240_000;
export type SessionLimit = 'timeout' | 'safetyTimeout';
export class SessionBudget {
    private lastProgress: number;
    private readonly started: number;
    constructor(started: number) { this.started = started; this.lastProgress = started; }
    progress(now: number) {
        this.lastProgress = Math.max(this.lastProgress, now);
    }
    remaining(now: number): number {
        return Math.max(0, Math.min(this.started + MAX_SESSION_MS, this.lastProgress + NO_SIGNAL_MS) - now);
    }
    expired(now: number): SessionLimit | null {
        if (now - this.started >= MAX_SESSION_MS) return 'safetyTimeout';
        if (now - this.lastProgress >= NO_SIGNAL_MS) return 'timeout';
        return null;
    }
}
