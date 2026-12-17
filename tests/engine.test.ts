import { describe, it, expect } from 'vitest';
import { analyze, exposure } from '../src/lib/ppg/engine';
import { synthetic } from './fixtures';
import { transition } from '../src/features/measurement/state';
describe('contact PPG engine', () => {
    it.each([45, 60, 72, 90, 120, 150])('estimates %i BPM', bpm => {
        const a = analyze(synthetic(bpm), 30);
        expect(a.ok).toBe(true);
        expect(Math.abs(a.bpm! - bpm)).toBeLessThanOrEqual(3);
    });
    it.each([{ drift: 8 }, { noise: 1.2 }, { harmonic: .35 }, { drop: true }, { jitter: true }, { variable: true }, { noise: 1, drift: 5, harmonic: .25, drop: true, jitter: true, variable: true }])('handles distortion %j', opts => {
        const a = analyze(synthetic(72, opts), 30);
        expect(a.ok).toBe(true);
        expect(Math.abs(a.bpm! - 72)).toBeLessThanOrEqual(5);
    });
    it.each([{ flat: true }, { clip: true }, { motion: true }, { seconds: 4 }, { flat: true, noise: 8 }])('rejects %j', opts => {
        const a = analyze(synthetic(72, opts), 30);
        expect(a.ok).toBe(false);
        expect(a.bpm).toBeNull();
    });
    it('rejects dark frames', () => expect(exposure({ t: 0, rgb: [3, 4, 5], clip: [0, 0, 0], spread: 0, motion: 0 })).toBe('light'));
    it('does not bypass measurement', () => expect(transition('idle', 'completed')).toBe('idle'));
});
