import type { Key } from '@/lib/i18n';

export type Tone = 'idle' | 'working' | 'warning' | 'good';
type Status = { text: Key; tone: Tone };
export type CompactStatus = { finger: Status; light: Status; signal: Status; title: Key; hint: Key; tone: Tone };
const item = (text: Key, tone: Tone): Status => ({ text, tone });

/** Presentation only: never changes sample acceptance or computes a pulse. */
export function compactStatus({ previewReady, lightStage, phase, reason, feedback, locked }: {
    previewReady: boolean; lightStage: 'waiting' | 'starting' | 'ready'; phase: string; reason: string;
    feedback?: { contact: boolean; issue: string | null; stableSeconds: number } | null; locked: boolean;
}): CompactStatus {
    const waiting = item('compactWaiting', 'idle');
    const searching = item('compactSearching', 'working');
    const base = { finger: waiting, light: waiting, signal: waiting };
    if (reason === 'recovering' || !previewReady || phase === 'initializing') {
        return { ...base, title: reason === 'recovering' ? 'recovering' : 'previewChecking', hint: reason === 'recovering' ? 'hintRecovering' : 'previewAwait', tone: 'working' };
    }
    if (lightStage !== 'ready') return { ...base, light: item(lightStage === 'starting' ? 'compactCalibrating' : 'compactEnableLight', 'working'), title: lightStage === 'starting' ? 'flashStarting' : 'compactReady', hint: lightStage === 'starting' ? 'compactWaitHint' : 'compactStartHint', tone: 'working' };
    const issue = feedback?.issue;
    const contact = feedback?.contact === true && !issue;
    const stable = contact && (feedback?.stableSeconds ?? 0) >= 2;
    const measuring = phase === 'measuring';
    const paused = item(measuring ? 'compactPaused' : 'compactSearching', measuring ? 'warning' : 'working');
    if (issue === 'frames' || reason === 'frames' && !feedback) return { ...base, signal: paused, title: 'frames', hint: 'hintFrames', tone: 'warning' };
    if (issue === 'exposure' || reason === 'exposure' && !stable) return { ...base, finger: contact ? item('compactChecking', 'working') : waiting, light: item('compactCalibrating', 'working'), signal: paused, title: 'placeSettling', hint: 'compactWaitHint', tone: 'working' };
    if (issue === 'motion' || reason === 'motion' && !contact) return { ...base, finger: item('compactHold', 'warning'), light: item('compactChecking', 'working'), signal: paused, title: 'placeStill', hint: 'compactMotionHint', tone: 'warning' };
    if (issue === 'light' || issue === 'clipped' || !contact && (reason === 'light' || reason === 'clipped')) return { ...base, finger: item('compactAdjust', 'warning'), light: item(issue === 'clipped' || reason === 'clipped' ? 'compactBright' : 'compactDark', 'warning'), signal: paused, title: 'placeAdjust', hint: 'compactLightHint', tone: 'warning' };
    if (!contact) return { ...base, finger: item('compactCover', 'working'), signal: measuring ? paused : waiting, title: 'placeCover', hint: 'compactCoverHint', tone: 'working' };
    const finger = item(stable ? 'compactContact' : 'compactChecking', stable ? 'good' : 'working');
    const light = item(stable ? 'compactLightStable' : 'compactCalibrating', stable ? 'good' : 'working');
    if (locked && measuring && reason === 'good') return { finger, light, signal: item('compactLocked', 'good'), title: 'countdownHold', hint: 'compactLockedHint', tone: 'good' };
    if (measuring || reason === 'periodicity' && stable) return { finger, light, signal: item(measuring ? 'compactPaused' : 'compactWeak', 'warning'), title: 'placeGentle', hint: 'compactGentleHint', tone: 'warning' };
    if (!stable) return { finger, light, signal: searching, title: 'placeSettling', hint: 'compactWaitHint', tone: 'working' };
    return { finger, light, signal: item(phase === 'stabilizing' ? 'compactVerifying' : 'compactSearching', 'working'), title: 'compactFinding', hint: 'compactSearchHint', tone: 'working' };
}
