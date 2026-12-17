import type { Sample } from './engine';

// Keep slow pulsatile variation, but start a new optical epoch after a large
// multichannel brightness step (finger repositioning, exposure or lens change).
// A new epoch never carries measurement credit from the preceding one.
const LOOKBACK_MS = 220;
const SETTLE_MS = 650;

export class OpticalEpoch {
    private recent: Sample[] = [];
    private settleUntil = -Infinity;
    private settling = false;

    update(sample: Sample): { blocked: boolean; reset: boolean } {
        if (this.recent.length && sample.t <= this.recent.at(-1)!.t) {
            this.recent = [];
            this.settleUntil = -Infinity;
            this.settling = false;
        }
        while (this.recent.length > 1 && this.recent[1].t <= sample.t - LOOKBACK_MS)
            this.recent.shift();
        const reference = this.recent[0];
        this.recent.push(sample);
        if (reference && sample.t - reference.t <= 450) {
            const shifted = sample.rgb.filter((value, channel) => {
                const previous = reference.rgb[channel];
                const delta = Math.abs(value - previous);
                return delta >= 10 && delta / Math.max(20, previous) >= .14;
            }).length;
            if (shifted >= 2) {
                this.settleUntil = sample.t + SETTLE_MS;
            }
        }
        const blocked = sample.t < this.settleUntil;
        const reset = blocked && !this.settling;
        this.settling = blocked;
        return { blocked, reset };
    }
}

// Acquisition prefers a short, recent window; final verification still uses
// the full accepted measurement segment and all existing engine thresholds.
export const ACQUISITION_WINDOW_MS = 8000;
