import type { Measurement } from './useMeasurement';
import type { Key, Translator } from '@/lib/i18n';
const reasons: Record<string, boolean> = Object.fromEntries(['recovering', 'finger', 'adjust', 'motion', 'exposure', 'light', 'clipped', 'frames', 'good', 'collecting', 'periodicity', 'stabilizing', 'permission', 'unsupported', 'nocamera', 'busy', 'cameraerror', 'stream', 'timeout', 'safetyTimeout', 'background', 'cancelled'].map(k => [k, true]));
const hintMap: Record<string, string> = { recovering: 'hintRecovering', stream: 'hintStream', finger: 'hintFinger', adjust: 'hintAdjust', motion: 'hintMotion', exposure: 'hintExposure', light: 'hintLight', clipped: 'hintClipped', frames: 'hintFrames', collecting: 'hintCollecting', periodicity: 'hintPeriodicity', good: 'hintGood', stabilizing: 'hintStabilizing', timeout: 'hintAdjust', safetyTimeout: 'hot', cancelled: 'hintAdjust', background: 'hintAdjust' };
export function getGuidance(m: Measurement, t: Translator) {
    const isActive = active.includes(m.phase);
    const guideReason = m.reason === 'recovering' ? 'recovering' : m.feedback?.contact === false && m.feedback.issue && isActive && m.phase !== 'initializing' ? m.feedback.issue : m.reason;
    const statusKey = (guideReason in reasons ? guideReason : 'adjust') as Key;
    const status = t(statusKey);
    const hintKey = hintMap[guideReason] || 'hintAdjust';
    const hint = t(hintKey as Key);
    return { status, hint };
}
import { active } from './state';
