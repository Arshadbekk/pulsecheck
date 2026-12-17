/** Recovery policy uses wall-clock time, never as optical sample timestamps. */
export const FRAME_FALLBACK_MS = 1500;
export const RESUME_MS = 3500;
export const REOPEN_MS = 8000;
export const MAX_CAMERA_REOPENS = 2;
export function recoveryAction(stalledMs: number, fallbackActive: boolean, resumeAttempted: boolean): 'wait' | 'fallback' | 'resume' | 'reopen' {
    if (stalledMs >= REOPEN_MS) return 'reopen';
    if (stalledMs >= RESUME_MS && !resumeAttempted) return 'resume';
    if (stalledMs >= FRAME_FALLBACK_MS && !fallbackActive) return 'fallback';
    return 'wait';
}

/** Permission sheets may obscure the page before a stream exists. Never keep an acquired stream running in a hidden page. */
export function shouldStopForVisibility(hidden: boolean, initializing: boolean, hasStream: boolean) {
    return hidden && (!initializing || hasStream);
}
/** Preview must actually advance before torch activation. */
export function previewHasFrames(freshFrames: number, spanMs: number) {
    return freshFrames >= 3 && spanMs >= 100;
}
