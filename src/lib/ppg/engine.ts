import { contactIssue } from './acquisition.ts';
import { conflictingChannels } from './consistency.ts';
/** Contact PPG research prototype. Times are monotonic milliseconds. No synthetic fallback. */
export type Sample = {
    t: number;
    rgb: [
        number,
        number,
        number
    ];
    clip: [
        number,
        number,
        number
    ];
    spread: number;
    motion: number;
    deviceMoving?: boolean;
};
export type Analysis = {
    ok: boolean;
    reason: string;
    bpm: number | null;
    channel: number;
    hz: number;
    dropped: number;
    seconds: number;
    waveform: number[];
    peaks: number[];
    snr: number;
    correlation: number;
    agreement: number;
    timeBpm: number | null;
    frequencyBpm: number | null;
    autoBpm: number | null;
    quality: number;
};
export const MIN_HZ = .5;
export const MAX_HZ = 3.5;
export const FS = 25;
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
const rms = (x: number[]) => Math.sqrt(mean(x.map(v => v * v)));
export function median(x: number[]) {
    if (!x.length)
        return 0;
    const s = [...x].sort((a, b) => a - b);
    return (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2;
}
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function exposure(s: Sample): string | null {
    return contactIssue(s);
}
export function resample(t: number[], x: number[], fs = FS) {
    const out: number[] = [];
    let j = 0;
    for (let v = t[0]; v <= t[t.length - 1]; v += 1000 / fs) {
        while (j + 1 < t.length - 1 && t[j + 1] < v)
            j++;
        const f = (v - t[j]) / (t[j + 1] - t[j] || 1);
        out.push(x[j] + f * (x[j + 1] - x[j]));
    }
    return out;
}
function smooth(x: number[], radius: number) {
    const sums = [0];
    for (const v of x)
        sums.push(sums[sums.length - 1] + v);
    return x.map((_, i) => {
        const a = Math.max(0, i - radius);
        const b = Math.min(x.length, i + radius + 1);
        return (sums[b] - sums[a]) / (b - a);
    });
}
// Symmetric baseline removal (roughly 2 s), short moving average, then zero-phase low-pass.
export function filter(x: number[], fs = FS) {
    const base = smooth(x, Math.round(fs));
    const ac = x.map((v, i) => (v - base[i]) / Math.max(1, Math.abs(base[i])));
    const a = 1 - Math.exp(-2 * Math.PI * MAX_HZ / fs);
    function lp(v: number[]) {
        let y = v[0] || 0;
        return v.map(n => (y += a * (n - y)));
    }
    const f = lp(lp(ac).reverse()).reverse();
    const m = mean(f);
    return f.map(v => v - m);
}
export function fft(re: number[], im: number[]) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1)
            j ^= bit;
        j ^= bit;
        if (i < j) {
            [re[i], re[j]] = [re[j], re[i]];
            [im[i], im[j]] = [im[j], im[i]];
        }
    }
    for (let len = 2; len <= n; len *= 2) {
        for (let i = 0; i < n; i += len) {
            for (let j = 0; j < len / 2; j++) {
                const a = -2 * Math.PI * j / len;
                const c = Math.cos(a);
                const s = Math.sin(a);
                const k = i + j;
                const l = k + len / 2;
                const u = re[l] * c - im[l] * s;
                const v = re[l] * s + im[l] * c;
                re[l] = re[k] - u;
                im[l] = im[k] - v;
                re[k] += u;
                im[k] += v;
            }
        }
    }
}
export function spectrum(x: number[], fs = FS) {
    let n = 1;
    while (n < x.length * 4)
        n *= 2;
    const re = Array(n).fill(0) as number[];
    const im = Array(n).fill(0) as number[];
    x.forEach((v, i) => re[i] = v * (.5 - .5 * Math.cos(2 * Math.PI * i / Math.max(1, x.length - 1))));
    fft(re, im);
    const p = re.slice(0, n / 2).map((v, i) => v * v + im[i] * im[i]);
    const lo = Math.ceil(MIN_HZ * n / fs);
    const hi = Math.floor(MAX_HZ * n / fs);
    let k = lo;
    for (let i = lo; i <= hi; i++)
        if (p[i] > p[k])
            k = i;
    const df = fs / n;
    const width = Math.max(2, Math.ceil(1.6 * fs / x.length / df));
    const energy = p.slice(lo, hi + 1).reduce((a, b) => a + b, 0);
    const signal = p.slice(Math.max(lo, k - width), Math.min(hi, k + width) + 1).reduce((a, b) => a + b, 0);
    const den = p[k - 1] - 2 * p[k] + p[k + 1];
    const delta = den ? clamp(.5 * (p[k - 1] - p[k + 1]) / den, -.5, .5) : 0;
    return { hz: (k + delta) * df, snr: signal / Math.max(1e-15, energy - signal), energy };
}
export function autocorr(x: number[], guess: number, fs = FS) {
    let best = -1;
    let lag = 0;
    const min = Math.max(Math.ceil(fs / MAX_HZ), Math.floor(fs / guess * .78));
    const max = Math.min(Math.floor(fs / MIN_HZ), Math.ceil(fs / guess * 1.24));
    for (let l = min; l <= max; l++) {
        let ab = 0;
        let aa = 0;
        let bb = 0;
        for (let i = l; i < x.length; i++) {
            ab += x[i] * x[i - l];
            aa += x[i] * x[i];
            bb += x[i - l] * x[i - l];
        }
        const r = ab / Math.max(1e-15, Math.sqrt(aa * bb));
        if (r > best) {
            best = r;
            lag = l;
        }
    }
    return { hz: lag ? fs / lag : 0, correlation: best };
}
export function detectPeaks(x: number[], hz: number, fs = FS) {
    const threshold = rms(x) * .32;
    const gap = Math.max(2, Math.floor(fs / hz * .60));
    const peaks: number[] = [];
    for (let i = 1; i < x.length - 1; i++) {
        if (x[i] > threshold && x[i] >= x[i - 1] && x[i] > x[i + 1]) {
            const last = peaks.at(-1);
            if (last === undefined || i - last >= gap)
                peaks.push(i);
            else if (x[i] > x[last])
                peaks[peaks.length - 1] = i;
        }
    }
    const intervals = peaks.slice(1).map((p, i) => (p - peaks[i]) / fs);
    const med = median(intervals);
    const good = intervals.filter(v => v >= 1 / MAX_HZ && v <= 1 / MIN_HZ && Math.abs(v - med) <= med * .23);
    const cv = good.length ? rms(good.map(v => (v - med) / med)) : 1;
    return { peaks, bpm: good.length >= 2 ? 60 / median(good) : null, consistency: intervals.length ? good.length / intervals.length * (1 - clamp(cv)) : 0 };
}
const blank = (reason: string, extra: Partial<Analysis> = {}): Analysis => ({ ok: false, reason, bpm: null, channel: -1, hz: 0, dropped: 0, seconds: 0, waveform: [], peaks: [], snr: 0, correlation: 0, agreement: 0, timeBpm: null, frequencyBpm: null, autoBpm: null, quality: 0, ...extra });
export function analyze(input: Sample[], minSeconds = 7): Analysis {
    const s = input.filter((v, i) => i === 0 || v.t > input[i - 1].t);
    if (s.length < 50)
        return blank('collecting');
    const t = s.map(v => v.t);
    const seconds = (t.at(-1)! - t[0]) / 1000;
    const dt = t.slice(1).map((v, i) => v - t[i]);
    const typ = median(dt);
    const hz = 1000 / typ;
    const dropped = dt.reduce((a, b) => a + Math.max(0, Math.round(b / typ) - 1), 0);
    const meta = { seconds, hz, dropped };
    if (seconds < minSeconds)
        return blank('collecting', meta);
    if (hz < 12 || dt.some(v => v > 450) || dropped / (s.length + dropped) > .25)
        return blank('frames', meta);
    const issues = s.map(exposure).filter((x): x is string => x !== null);
    if (issues.length / s.length > .12) {
        const dominant = issues.sort((a, b) => issues.filter(x => x === b).length - issues.filter(x => x === a).length)[0];
        return blank(dominant, meta);
    }
    let best: Analysis = blank('periodicity', meta);
    const validRates: number[] = [];
    for (let c = 0; c < 3; c++) {
        const raw = s.map(v => v.rgb[c]);
        if (mean(raw) < 12 || mean(raw) > 244 || mean(s.map(v => v.clip[c])) > .35)
            continue;
        const f = filter(resample(t, raw));
        const trim = Math.min(FS, Math.floor(f.length * .08));
        const x = f.slice(trim, -trim);
        const amp = rms(x);
        if (amp < .00065 || amp > .13)
            continue;
        const sp = spectrum(x);
        const ac = autocorr(x, sp.hz);
        const pk = detectPeaks(x, sp.hz);
        const fb = sp.hz * 60;
        const ab = ac.hz * 60;
        const tb = pk.bpm;
        const agree = tb === null ? 999 : Math.max(Math.abs(fb - tb), Math.abs(ab - fb));
        const limit = Math.max(5, fb * .09);
        const q = clamp(Math.log1p(sp.snr) / 3) * .3 + clamp(ac.correlation) * .3 + pk.consistency * .25 + clamp(1 - agree / (limit * 2)) * .15;
        const ok = sp.snr >= 1.65 && ac.correlation >= .62 && pk.consistency >= .72 && agree <= limit && tb !== null && q >= .65;
        const a: Analysis = { ...meta, ok, reason: ok ? 'good' : 'periodicity', bpm: ok ? Math.round((fb * 2 + tb! + ab) / 4) : null, channel: c, waveform: x.map(v => v / Math.max(amp, 1e-8)), peaks: pk.peaks, snr: sp.snr, correlation: ac.correlation, agreement: agree, timeBpm: tb, frequencyBpm: fb, autoBpm: ab, quality: q };
        if (a.ok && a.bpm !== null) validRates.push(a.bpm);
        if ((a.ok && !best.ok) || (a.ok === best.ok && a.quality > best.quality))
            best = a;
    }
    if (conflictingChannels(validRates)) return { ...best, ok: false, bpm: null, reason: 'periodicity' };
    return best;
}
