/** Optional inertial noise veto. Never estimates pulse from phone motion. */
export type MotionState = 'off' | 'waiting' | 'active' | 'unavailable' | 'denied';
type Axes = readonly (number | null | undefined)[];
const magnitude = (values: Axes): number | null => {
    const valid = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
    return valid.length === 3 ? Math.hypot(...valid) : null;
};
// Conservative engineering defaults; not calibrated clinical thresholds.
export const ACCEL_LIMIT = 1.8; // m/s², excluding gravity
export const ROTATION_LIMIT = 35; // degrees/s
export const HOLD_MS = 250;
export const FRESH_MS = 500;
export class MotionVeto {
    private last = -Infinity;
    private movingUntil = -Infinity;
    update(now: number, acceleration: Axes, rotation: Axes): boolean {
        const a = magnitude(acceleration), r = magnitude(rotation);
        if (a === null && r === null) return false;
        this.last = now;
        if ((a !== null && a > ACCEL_LIMIT) || (r !== null && r > ROTATION_LIMIT))
            this.movingUntil = now + HOLD_MS;
        return true;
    }
    read(now: number): boolean | undefined {
        if (now < this.last || now - this.last > FRESH_MS) return undefined;
        return now < this.movingUntil;
    }
}
export async function requestMotionAccess(): Promise<'granted' | 'denied' | 'unavailable'> {
    if (typeof window === 'undefined' || !window.isSecureContext || typeof DeviceMotionEvent === 'undefined') return 'unavailable';
    const api = DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
    try { return api.requestPermission ? await api.requestPermission() : 'granted'; }
    catch { return 'denied'; }
}
