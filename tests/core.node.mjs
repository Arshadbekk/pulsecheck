import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, exposure } from '../src/lib/ppg/engine.ts';
import { transition } from '../src/features/measurement/state.ts';
import { synthetic } from './fixtures.ts';
for (const bpm of [45, 60, 72, 90, 120, 150])
    test(`clean ${bpm} BPM`, () => {
        const a = analyze(synthetic(bpm), 30);
        assert.equal(a.ok, true, JSON.stringify(a));
        assert.ok(Math.abs(a.bpm - bpm) <= 3, `${a.bpm} vs ${bpm}`);
    });
for (const [name, options] of Object.entries({ drift: { drift: 8 }, noise: { noise: 1.2 }, harmonics: { harmonic: .35 }, drops: { drop: true }, jitter: { jitter: true }, variable: { variable: true }, combined: { noise: 1, drift: 5, harmonic: .25, drop: true, jitter: true, variable: true } }))
    test(name, () => {
        const a = analyze(synthetic(72, options), 30);
        assert.ok(a.ok && Math.abs(a.bpm - 72) <= 5, `${a.reason}: ${a.bpm}`);
    });
for (const [name, options] of Object.entries({ flat: { flat: true }, clipped: { clip: true }, motion: { motion: true }, short: { seconds: 4 }, noiseOnly: { flat: true, noise: 8 } }))
    test(`reject ${name}`, () => {
        const a = analyze(synthetic(72, options), 30);
        assert.equal(a.ok, false);
        assert.equal(a.bpm, null);
    });
test('dark frame', () => assert.equal(exposure({ t: 0, rgb: [5, 4, 3], clip: [0, 0, 0], spread: 0, motion: 0 }), 'light'));
test('state machine disallows skipped completion', () => {
    assert.equal(transition('idle', 'completed'), 'idle');
    assert.equal(transition('measuring', 'completed'), 'completed');
    assert.equal(transition('measuring', 'interrupted'), 'interrupted');
});
import { AcquisitionGate, contactIssue } from '../src/lib/ppg/acquisition.ts';
import { rankCameras, torch, selectCamera } from '../src/lib/camera.ts';
const frame = (t, extra = {}) => ({ t, rgb: [160, 83, 42], clip: [0, 0, 0], spread: .05, motion: 0, ...extra });
test('saturated red still allows a usable green/blue channel', () => {
    const s = synthetic(72).map(v => ({ ...v, rgb: [255, v.rgb[1], v.rgb[2]], clip: [1, 0, 0] }));
    assert.equal(contactIssue(s[0]), null);
    const a = analyze(s, 30);
    assert.ok(a.ok && Math.abs(a.bpm - 72) <= 3);
    assert.notEqual(a.channel, 0);
});
test('warm but less red-dominant contact is a candidate, not a result', () => {
    assert.equal(contactIssue(frame(0, { rgb: [101, 99, 75] })), null);
    assert.equal(contactIssue(frame(0, { rgb: [100, 100, 100] })), 'finger');
    assert.equal(contactIssue(frame(0, { rgb: [40, 70, 110] })), 'finger');
});
test('static spatial variation requests positioning, not motion', () => assert.equal(contactIssue(frame(0, { spread: .7 })), 'finger'));
test('short rejected frame pauses credit without clearing epoch', () => {
    const g = new AcquisitionGate();
    g.update(frame(0));
    assert.equal(g.update(frame(33)).creditMs, 33);
    const bad = g.update(frame(66, { motion: .3 }));
    assert.equal(bad.accepted, false);
    assert.equal(bad.creditMs, 0);
    assert.equal(bad.reset, false);
    const next = g.update(frame(99));
    assert.equal(next.reset, false);
    assert.equal(next.creditMs, 0);
    assert.equal(g.update(frame(132)).creditMs, 33);
});
test('sustained movement resets once, then reacquires automatically', () => {
    const g = new AcquisitionGate();
    g.update(frame(0));
    let count = 0;
    for (let t = 33; t <= 600; t += 33)
        if (g.update(frame(t, { motion: .3 })).reset)
            count++;
    assert.equal(count, 1);
    const recovered = g.update(frame(627));
    assert.equal(recovered.accepted, true);
    assert.equal(recovered.creditMs, 0);
    assert.equal(g.update(frame(660)).creditMs, 33);
});
test('frame discontinuity requires reset and zero credit', () => {
    const g = new AcquisitionGate();
    g.update(frame(0));
    const bad = g.update(frame(650));
    assert.equal(bad.issue, 'frames');
    assert.equal(bad.reset, true);
    assert.equal(bad.creditMs, 0);
});
test('camera ranks single wide first, excludes front camera', () => {
    const labels = ['Front Camera', 'Back Triple Camera', 'Back Telephoto Camera', 'Back Ultra Wide Camera', 'Back Wide Angle Camera'];
    assert.deepEqual(rankCameras(labels.map((label, i) => ({ label, deviceId: String(i) }))).map(x => x.label), ['Back Wide Angle Camera', 'Back Ultra Wide Camera', 'Back Triple Camera', 'Back Telephoto Camera']);
});
test('torch requested is not reported as confirmed on', async () => {
    const track = { getCapabilities: () => ({ torch: true }), applyConstraints: async () => {
        }, getSettings: () => ({}) };
    assert.equal(await torch(track, true), 'requested');
    assert.equal(await torch({ ...track, getSettings: () => ({ torch: false }) }, true), 'unavailable');
    assert.equal(await torch({ ...track, getSettings: () => ({ torch: true }) }, true), 'on');
});
test('auto camera closes original before opening preferred wide', async () => {
    const priorWindow = globalThis.window;
    const priorNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    let open = 0;
    const choices = [{ kind: 'videoinput', label: 'Back Triple Camera', deviceId: 'triple' }, { kind: 'videoinput', label: 'Back Wide Angle Camera', deviceId: 'wide' }];
    const opened = [];
    const mock = { mediaDevices: { enumerateDevices: async () => choices, getUserMedia: async (constraints) => {
                assert.equal(open, 0);
                const id = constraints.video.deviceId?.exact || 'triple';
                opened.push(id);
                open++;
                let live = true;
                const track = { kind: 'video', label: choices.find(d => d.deviceId === id).label, getCapabilities: () => ({ torch: true }), applyConstraints: async () => {
                    }, getSettings: () => ({ deviceId: id, torch: true }), stop: () => {
                        if (live) {
                            open--;
                            live = false;
                        }
                    } };
                return { getTracks: () => [track], getVideoTracks: () => [track] };
            } } };
    try {
        globalThis.window = { isSecureContext: true };
        Object.defineProperty(globalThis, 'navigator', { configurable: true, value: mock });
        const selected = await selectCamera(undefined, () => true, () => {
        });
        assert.equal(selected.track.label, 'Back Wide Angle Camera');
        assert.deepEqual(opened, ['triple', 'wide']);
        selected.track.stop();
        assert.equal(open, 0);
    }
    finally {
        if (priorWindow === undefined)
            delete globalThis.window;
        else
            globalThis.window = priorWindow;
        if (priorNavigator)
            Object.defineProperty(globalThis, 'navigator', priorNavigator);
        else
            delete globalThis.navigator;
    }
});

import { recoveryAction, MAX_CAMERA_REOPENS } from '../src/lib/cameraRecovery.ts';
import { retainInitialCamera } from '../src/lib/camera.ts';
test('camera watchdog tolerates brief startup stalls', () => {
    assert.equal(recoveryAction(1000, false, false), 'wait');
    assert.equal(recoveryAction(1500, false, false), 'fallback');
    assert.equal(recoveryAction(2500, true, false), 'wait');
});
test('stalled video is resumed before reopening', () => {
    assert.equal(recoveryAction(3500, true, false), 'resume');
    assert.equal(recoveryAction(5000, true, true), 'wait');
    assert.equal(recoveryAction(8000, true, true), 'reopen');
    assert.equal(MAX_CAMERA_REOPENS, 2);
});
test('iOS keeps an initial rear camera with usable torch control', () => {
    assert.equal(retainInitialCamera('Back Triple Camera', 'on', 'iPhone'), true);
    assert.equal(retainInitialCamera('Back Triple Camera', 'requested', 'MacIntel touch'), true);
    assert.equal(retainInitialCamera('Back Triple Camera', 'unavailable', 'iPhone'), false);
    assert.equal(retainInitialCamera('Front Camera', 'on', 'iPhone'), false);
    assert.equal(retainInitialCamera('Back Triple Camera', 'on', 'Android'), false);
});

import { shouldStopForVisibility, previewHasFrames } from '../src/lib/cameraRecovery.ts';
import { isAppleMobile } from '../src/lib/camera.ts';
test('permission dialog visibility does not end a request with no acquired stream', () => {
    assert.equal(shouldStopForVisibility(true, true, false), false);
    assert.equal(shouldStopForVisibility(true, true, true), true);
    assert.equal(shouldStopForVisibility(true, false, true), true);
    assert.equal(shouldStopForVisibility(false, true, true), false);
});
test('preview requires several fresh frames spanning real time before enabling torch', () => {
    assert.equal(previewHasFrames(1, 2000), false);
    assert.equal(previewHasFrames(3, 30), false);
    assert.equal(previewHasFrames(4, 120), true);
});
test('iOS Chrome and Safari use staged camera startup', () => {
    assert.equal(isAppleMobile('Mozilla iPhone CriOS'), true);
    assert.equal(isAppleMobile('Mozilla iPhone Safari'), true);
    assert.equal(isAppleMobile('MacIntel touch'), true);
    assert.equal(isAppleMobile('Android Chrome'), false);
});
test('deferred torch selection does not apply constraints or probe another camera', async () => {
    const oldWindow = globalThis.window;
    const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    let opens = 0, constraints = 0;
    const track = { label: 'Back Triple Camera', kind: 'video', stop() {}, getCapabilities: () => ({ torch: true }), applyConstraints: async () => { constraints++; }, getSettings: () => ({ deviceId: 'triple' }) };
    try {
        globalThis.window = { isSecureContext: true };
        Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: 'iPhone CriOS', mediaDevices: { enumerateDevices: async () => [{ kind: 'videoinput', label: 'Back Wide Angle Camera', deviceId: 'wide' }], getUserMedia: async (c) => { opens++; assert.deepEqual(c.video, { facingMode: { ideal: 'environment' } }); return { getTracks: () => [track], getVideoTracks: () => [track] }; } } } });
        const chosen = await selectCamera(undefined, () => true, () => {}, async () => {}, true);
        assert.equal(chosen.track, track);
        assert.equal(opens, 1);
        assert.equal(constraints, 0);
    } finally {
        if (oldWindow === undefined) delete globalThis.window; else globalThis.window = oldWindow;
        if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator); else delete globalThis.navigator;
    }
});
