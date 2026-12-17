// Local-only diagnostic replay. Supply your own exported JSON; do not commit it.
// This models acquisition checks, not a full browser session or final measurement.
import { readFileSync } from 'node:fs';
import { AcquisitionGate } from '../src/lib/ppg/acquisition.ts';
import { OpticalEpoch, ACQUISITION_WINDOW_MS } from '../src/lib/ppg/opticalEpoch.ts';
import { analyze } from '../src/lib/ppg/engine.ts';
import { ratesAgree } from '../src/lib/ppg/consistency.ts';

const path = process.argv[2];
if (!path) throw Error('Usage: npm run diagnostics:replay -- /path/to/export.json');
const { samples } = JSON.parse(readFileSync(path, 'utf8'));
if (!Array.isArray(samples) || !samples.length) throw Error('No samples in export');
function replay(updated) {
    const optical = new OpticalEpoch();
    let gate = new AcquisitionGate(), buffer = [], lastCheck = -Infinity;
    let checks = 0, passed = 0, consecutive = 0, lock = null, previousBpm = null;
    const reset = () => { buffer = []; lastCheck = -Infinity; consecutive = 0; previousBpm = null; };
    for (const sample of samples) {
        if (updated) {
            const o = optical.update(sample);
            if (o.reset) { reset(); gate = new AcquisitionGate(); }
            if (o.blocked) continue;
        }
        const contact = gate.update(sample);
        if (contact.reset) reset();
        if (!contact.accepted) continue;
        buffer.push(sample);
        if (sample.t - lastCheck < 1000 || buffer.length < 50) continue;
        const data = buffer.filter(x => x.t >= sample.t - (updated ? ACQUISITION_WINDOW_MS : 10000));
        if (data.length < 2 || data.at(-1).t - data[0].t < 7000) continue;
        lastCheck = sample.t;
        const a = analyze(data, 7);
        checks++;
        if (a.ok && a.bpm !== null) { passed++; consecutive = previousBpm !== null && ratesAgree(previousBpm, a.bpm) ? consecutive + 1 : 1; previousBpm = a.bpm; } else { consecutive = 0; previousBpm = null; }
        if (consecutive >= 2 && lock === null) lock = { seconds: (sample.t - samples[0].t) / 1000, bpm: a.bpm, quality: a.quality };
    }
    return { checks, passed, firstAcquisitionLock: lock };
}
console.log(JSON.stringify({ original: replay(false), updated: replay(true), note: 'Offline acquisition replay with the current engine and consecutive-window agreement; not a completed measurement or accuracy validation. Original uses a 10-second window without optical epoch gating.' }, null, 2));
