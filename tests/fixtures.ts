import type { Sample } from '../src/lib/ppg/engine.ts';
export function synthetic(bpm: number, { seconds = 34, noise = 0, drift = 0, harmonic = 0, drop = false, jitter = false, flat = false, clip = false, motion = false, variable = false } = {}) {
    let seed = 82;
    const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296 - .5;
    };
    const samples: Sample[] = [];
    for (let i = 0; i < seconds * 30; i++) {
        if (drop && i % 13 === 0)
            continue;
        const t = i * 1000 / 30 + (jitter ? rand() * 10 : 0);
        const p = t / 1000 * bpm / 60 * 2 * Math.PI;
        const pulse = flat ? 0 : (Math.sin(p) + harmonic * Math.sin(2 * p)) * (variable ? 1 + .35 * Math.sin(t / 4000) : 1);
        const n = rand() * noise + drift * Math.sin(t / 3500);
        samples.push({ t, rgb: clip ? [255, 255, 255] : [160 + 2 * pulse + n, 83 + 3 * pulse + n, 42 + pulse + n], clip: clip ? [1, 1, 1] : [0, 0, 0], spread: .05, motion: motion ? .2 : 0 });
    }
    return samples;
}
