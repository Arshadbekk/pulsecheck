'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { selectCamera, release, cameraError, torch, isAppleMobile, mobilePlatform, type TorchStatus } from '../../lib/camera';
import { recoveryAction, MAX_CAMERA_REOPENS, shouldStopForVisibility, previewHasFrames } from '../../lib/cameraRecovery';
import { MotionVeto, requestMotionAccess, type MotionState } from '../../lib/ppg/deviceMotion';
import { ratesAgree } from '../../lib/ppg/consistency';
import { Sampler } from '../../lib/ppg/sampler';
import { AcquisitionGate, type Issue } from '../../lib/ppg/acquisition';
import { OpticalEpoch, ACQUISITION_WINDOW_MS } from '../../lib/ppg/opticalEpoch';
import { analyze, type Analysis, type Sample } from '../../lib/ppg/engine';
import { transition, type Phase } from './state';
import type { Result, Feedback } from './types';
import { active as ACTIVE } from './state';
import { SessionBudget } from './sessionBudget';
export function useMeasurement() {
    const [motionState, setMotionState] = useState<MotionState>('off');
    const motionPermission = useRef(false);
    const cleanupMotion = useRef<() => void>(() => {});
    const [phase, setPhase] = useState<Phase>('idle');
    const [reason, setReason] = useState('finger');
    const [analysis, setAnalysis] = useState<Analysis | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const [result, setResult] = useState<Result | null>(null);
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const [selected, setSelected] = useState('');
    const [torchStatus, setTorchStatus] = useState<TorchStatus | null>(null);
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const [cameraLabel, setCameraLabel] = useState('');
    const video = useRef<HTMLVideoElement>(null);
    const [cameraEvent, setCameraEvent] = useState('');
    const [cameraReopens, setCameraReopens] = useState(0);
    const [previewReady, setPreviewReady] = useState(false);
    const [lightStage, setLightStage] = useState<'waiting' | 'starting' | 'ready'>('ready');
    const lightAction = useRef<(withTorch: boolean) => void>(() => {});
    const enableLight = useCallback((withTorch = true) => lightAction.current(withTorch), []);
    const cameraTimeline = useRef<{ ms: number; event: string }[]>([]);
    const event = useCallback((name: string) => {
        setCameraEvent(name);
        cameraTimeline.current = [...cameraTimeline.current.slice(-79), { ms: Math.round(performance.now()), event: name }];
    }, []);
    const stream = useRef<MediaStream | null>(null);
    const phaseRef = useRef<Phase>('idle');
    const generation = useRef(0);
    const samples = useRef<Sample[]>([]);
    const diagnostics = useRef<Sample[]>([]);
    const worker = useRef<Worker | null>(null);
    const cleanupFrame = useRef<() => void>(() => {
    });
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const go = useCallback((to: Phase) => {
        const p = transition(phaseRef.current, to);
        phaseRef.current = p;
        setPhase(p);
    }, []);
    const stop = useCallback(() => {
        generation.current++;
        cleanupMotion.current();
        cleanupMotion.current = () => {};
        lightAction.current = () => {};
        cleanupFrame.current();
        cleanupFrame.current = () => {
        };
        if (timeout.current)
            clearTimeout(timeout.current);
        timeout.current = null;
        worker.current?.terminate();
        worker.current = null;
        release(stream.current);
        stream.current = null;
        if (video.current)
            video.current.srcObject = null;
        samples.current = [];
    }, []);
    const end = useCallback((p: 'failed' | 'cancelled', r: string) => {
        stop();
        setReason(r);
        go(p);
    }, [stop, go]);
    const cancel = useCallback(() => end('cancelled', 'cancelled'), [end]);
    const instructions = useCallback(() => {
        stop();
        setResult(null);
        setAnalysis(null);
        setElapsed(0);
        setTorchStatus(null);
        setFeedback(null);
        setReason('finger');
        diagnostics.current = [];
        go('instructions');
    }, [stop, go]);
    const enableMotion = useCallback(async () => {
        const gen = generation.current;
        setMotionState('waiting');
        const permission = await requestMotionAccess();
        if (generation.current !== gen) return;
        motionPermission.current = permission === 'granted';
        setMotionState(permission === 'granted' ? 'waiting' : permission);
    }, []);
    const home = useCallback(() => {
        if (ACTIVE.includes(phaseRef.current))
            cancel();
        go('idle');
    }, [cancel, go]);
    const start = useCallback(async function startSession(id?: string, recovery = 0, budget = new SessionBudget(performance.now())): Promise<void> {
        stop();
        go('initializing');
        if (phaseRef.current !== 'initializing')
            return;
        const gen = generation.current;
        const alive = () => gen === generation.current;
        setElapsed(0);
        setAnalysis(null);
        setFeedback(null);
        setTorchStatus(null);
        setCameraLabel('');
        setPreviewReady(false);
        const deferTorch = isAppleMobile(mobilePlatform());
        setLightStage(deferTorch ? 'waiting' : 'ready');
        setReason(recovery ? 'recovering' : 'finger');
        setCameraReopens(recovery);
        if (!recovery) { setCameraEvent(''); cameraTimeline.current = []; diagnostics.current = []; }
        const motionVeto = new MotionVeto();
        if (motionPermission.current) {
            setMotionState('waiting');
            const listen = (e: DeviceMotionEvent) => {
                if (!alive()) return;
                const a = e.acceleration, r = e.rotationRate;
                motionVeto.update(performance.now(), [a?.x, a?.y, a?.z], [r?.alpha, r?.beta, r?.gamma]);
            };
            window.addEventListener('devicemotion', listen);
            cleanupMotion.current = () => window.removeEventListener('devicemotion', listen);
        } else { setMotionState(old => old === 'denied' || old === 'unavailable' ? old : 'off'); }
        event('requesting-camera');
        // Search expiry follows validated pulse progress, not raw finger contact.
        // Keep the same budget across automatic camera recovery.
        const checkBudget = () => {
            if (!alive()) return;
            const now = performance.now();
            const limit = budget.expired(now);
            if (limit) {
                event('session-' + limit);
                end('failed', limit);
                return;
            }
            timeout.current = setTimeout(checkBudget, Math.min(500, budget.remaining(now)));
        };
        checkBudget();
        if (!alive()) return;
        const recover = (cause: string, device?: string) => {
            if (!alive()) return;
            event(cause);
            const limit = budget.expired(performance.now());
            if (limit) { event('session-' + limit); end('failed', limit); return; }
            if (recovery >= MAX_CAMERA_REOPENS) {
                end('failed', 'stream');
                return;
            }
            void startSession(device || id, recovery + 1, budget);
        };
        try {
            // Give Safari time to release the old capture pipeline and paint the live panel.
            if (recovery || id) await new Promise(resolve => setTimeout(resolve, 400));
            // The video stays mounted; request permission directly from the user action.
            if (!alive()) return;
            const v = video.current;
            if (!v)
                throw Error('camera');
            const chosen = await selectCamera(id, alive, s => {
                if (alive()) {
                    if (s && document.hidden) {
                        release(s);
                        end('cancelled', 'background');
                        throw Error('cancelled');
                    }
                    stream.current = s;
                    v.muted = true;
                    v.playsInline = true;
                    v.srcObject = s;
                    if (s) event('stream-attached');
                }
            }, async () => {
                // Do not let a stalled play promise consume the entire session.
                let timer: ReturnType<typeof setTimeout> | undefined;
                try {
                    event('video-play-requested');
                    await Promise.race([v.play(), new Promise<never>((_, reject) => {
                        timer = setTimeout(() => reject(Error('video-play-timeout')), 12000);
                    })]);
                } finally {
                    if (timer !== undefined) clearTimeout(timer);
                }
                if (alive()) event('video-playing');
            }, deferTorch);
            if (!alive()) {
                release(chosen.stream);
                return;
            }
            const { track, status, devices: all } = chosen;
            setDevices(all);
            setSelected(track.getSettings().deviceId || id || all.find(d => d.label === track.label)?.deviceId || '');
            setCameraLabel(track.label);
            setTorchStatus(deferTorch ? null : status);
            const chosenId = track.getSettings().deviceId || id;
            track.addEventListener('ended', () => recover('track-ended', chosenId), { once: true });
            if (track.readyState === 'ended') { recover('track-ended-before-first-frame', chosenId); return; }
            track.addEventListener('mute', () => { if (alive()) event('track-muted'); });
            track.addEventListener('unmute', () => { if (alive()) event('track-unmuted'); });
            if (!alive())
                return;
            go('positioning');
            setReason('finger');
            let sampler = new Sampler();
            let gate = new AcquisitionGate();
            let opticalEpoch = new OpticalEpoch();
            let lastMedia = -1;
            let lastCheck = -Infinity;
            let lastFeedback = -Infinity;
            let lastFrameWall = performance.now();
            let fallbackActive = typeof v.requestVideoFrameCallback !== 'function';
            let freshFrames = 0, firstFrameWall = 0;
            let previewConfirmed = false;
            let lightReady = !deferTorch;
            let lightStarting = false;
            let settleUntil = 0;
            let lightTimer: ReturnType<typeof setTimeout> | undefined;
            let lightRequest = 0;
            let resumeAttempted = false;
            let previewStalled = false;
            let stable = 0;
            let lastStableBpm: number | null = null;
            let epoch = 0;
            let request = 0;
            let frameId = 0;
            let raf = 0;
            let retries = 0;
            let acceptedMs = 0;
            let lastValidatedCredit = 0;
            let positionMs = 0;
            let measuringFrom = 0;
            let poor = 0;
            let qualityOkay = false;
            let stableRunMs = 0;
            const frameTimes: number[] = [];
            const debug = new URLSearchParams(location.search).get('diagnostics') === '1';
            let pending: {
                id: number;
                epoch: number;
                final: boolean;
                data: Sample[];
            } | null = null;
            try {
                worker.current = new Worker(new URL('../../workers/ppg.worker.ts', import.meta.url));
            }
            catch {
                worker.current = null;
            }
            const reset = (why: string) => {
                epoch++;
                pending = null;
                lastCheck = -Infinity;
                stable = 0;
                lastStableBpm = null;
                poor = 0;
                qualityOkay = false;
                acceptedMs = 0;
                lastValidatedCredit = 0;
                positionMs = 0;
                stableRunMs = 0;
                samples.current = [];
                setElapsed(0);
                setAnalysis(null);
                setReason(why);
                retries++;
                if (phaseRef.current === 'measuring')
                    go('interrupted');
                else if (phaseRef.current === 'stabilizing')
                    go('positioning');
            };
            lightAction.current = (withTorch: boolean) => {
                if (!alive() || !previewConfirmed || lightReady || lightStarting) return;
                lightStarting = true;
                setLightStage('starting');
                event(withTorch ? 'torch-requested-after-preview' : 'continue-without-torch');
                const requestId = ++lightRequest;
                // If a browser never resolves its constraint promise, release the track on recovery.
                lightTimer = setTimeout(() => {
                    if (alive() && requestId === lightRequest) recover('torch-constraint-timeout', chosenId);
                }, 12000);
                void (withTorch ? torch(track, true) : Promise.resolve<TorchStatus>('unavailable')).then(status => {
                    if (!alive() || requestId !== lightRequest) return;
                    clearTimeout(lightTimer);
                    lightStarting = false;
                    lightReady = true;
                    settleUntil = performance.now() + 1200;
                    lastFrameWall = performance.now();
                    resumeAttempted = false;
                    sampler = new Sampler();
                    gate = new AcquisitionGate();
                    opticalEpoch = new OpticalEpoch();
                    reset('finger');
                    setTorchStatus(status);
                    setLightStage('ready');
                    event('torch-stage-' + status);
                    void v.play().catch(() => {});
                });
            };
            const receive = (a: Analysis, job: NonNullable<typeof pending>) => {
                if (!alive() || job.epoch !== epoch || pending?.id !== job.id)
                    return;
                pending = null;
                const limit = budget.expired(performance.now());
                if (limit) { event('session-' + limit); end('failed', limit); return; }
                setAnalysis(a);
                if (phaseRef.current === 'positioning' || phaseRef.current === 'stabilizing') {
                    if (a.ok && a.bpm !== null) {
                        stable = lastStableBpm !== null && ratesAgree(lastStableBpm, a.bpm) ? stable + 1 : 1;
                        lastStableBpm = a.bpm;
                        go('stabilizing');
                        setReason('stabilizing');
                        if (stable >= 2) {
                            go('measuring');
                            measuringFrom = job.data.at(-1)!.t;
                            acceptedMs = 0;
                            qualityOkay = true;
                            lastValidatedCredit = 0;
                            budget.progress(performance.now());
                            setReason('good');
                        }
                    }
                    else {
                        stable = 0;
                        lastStableBpm = null;
                        go('positioning');
                        setReason(a.reason);
                    }
                }
                else if (phaseRef.current === 'measuring') {
                    if (!a.ok) {
                        qualityOkay = false;
                        poor++;
                        setReason(a.reason);
                        if (job.final || poor >= 2)
                            reset(a.reason);
                        return;
                    }
                    poor = 0;
                    qualityOkay = true;
                    if (acceptedMs > lastValidatedCredit) {
                        lastValidatedCredit = acceptedMs;
                        budget.progress(performance.now());
                    }
                    setReason('good');
                    if (job.final) {
                        setResult({ analysis: a, date: new Date().toISOString() });
                        if (new URLSearchParams(location.search).get('diagnostics') === '1')
                            diagnostics.current = [...job.data];
                        stop();
                        setElapsed(30);
                        go('completed');
                    }
                }
            };
            if (worker.current) {
                worker.current.onmessage = (e: MessageEvent<{
                    id: number;
                    analysis: Analysis;
                }>) => {
                    const job = pending;
                    if (job && e.data.id === job.id)
                        receive(e.data.analysis, job);
                };
                worker.current.onerror = () => {
                    worker.current?.terminate();
                    worker.current = null;
                    const job = pending;
                    if (job)
                        receive(analyze(job.data, job.final ? 30 : 7), job);
                };
            }
            const check = (data: Sample[], final: boolean) => {
                const job = { id: ++request, epoch, final, data };
                pending = job;
                if (worker.current)
                    worker.current.postMessage({ samples: data, min: final ? 30 : 7, id: job.id });
                else
                    receive(analyze(data, final ? 30 : 7), job);
            };
            const frame = (media: number) => {
                if (!alive() || v.paused || track.muted || track.readyState === 'ended' || v.readyState < 2 || !v.videoWidth || !v.videoHeight || !Number.isFinite(media))
                    return;
                const t = media * 1000;
                if (lastMedia >= 0 && t - lastMedia < 20 && t >= lastMedia)
                    return;
                if (t < lastMedia) {
                    frameTimes.length = 0;
                    lastFeedback = -Infinity;
                }

                let sample: Sample;
                try {
                    sample = sampler.read(v, t);
                }
                catch {
                    // A transient drawImage/readback failure is not a lost camera.
                    // The watchdog will recover if frames remain unavailable.
                    return;
                }
                lastMedia = t;
                lastFrameWall = performance.now();
                resumeAttempted = false;
                if (previewStalled) {
                    previewStalled = false;
                    freshFrames = 0;
                    previewConfirmed = false;
                    setReason('finger');
                    event('frames-resumed');
                }
                if (freshFrames === 0) {
                    firstFrameWall = lastFrameWall;
                    event('first-fresh-frame');
                }
                freshFrames++;
                if (!previewConfirmed && previewHasFrames(freshFrames, lastFrameWall - firstFrameWall)) {
                    previewConfirmed = true;
                    setPreviewReady(true);
                    event('preview-confirmed');
                }
                if (!lightReady || lightStarting || lastFrameWall < settleUntil) return;
                const moving = motionVeto.read(lastFrameWall);
                if (motionPermission.current) {
                    if (moving !== undefined) sample = { ...sample, deviceMoving: moving };
                }
                const optical = opticalEpoch.update(sample);
                if (optical.reset) {
                    gate = new AcquisitionGate();
                    reset('exposure');
                }
                const g = optical.blocked
                    ? { accepted: false, reset: false, creditMs: 0, issue: 'exposure' as Issue }
                    : gate.update(sample);
                frameTimes.push(t);
                while (frameTimes.length > 1 && frameTimes[0] < t - 2000)
                    frameTimes.shift();
                if (debug) {
                    diagnostics.current.push(sample);
                    if (diagnostics.current.length > 1000)
                        diagnostics.current.shift();
                }
                if (g.reset)
                    reset(g.issue || 'adjust');
                if (!g.accepted) {
                    stableRunMs = 0;
                    if (g.reset || samples.current.length === 0)
                        setReason(g.issue || 'adjust');
                }
                else {
                    if (phaseRef.current === 'interrupted')
                        go('positioning');
                    positionMs += g.creditMs;
                    stableRunMs += g.creditMs;
                    samples.current.push(sample);
                    if (samples.current.length > 4000) {
                        reset('frames');
                        return;
                    }
                    if (phaseRef.current === 'measuring') {
                        if (qualityOkay && sample.t > measuringFrom)
                            acceptedMs += g.creditMs;
                        setElapsed(Math.min(30, Math.floor(acceptedMs / 1000)));
                        if (acceptedMs >= 30000 && !pending) {
                            const data = samples.current.filter(x => x.t >= measuringFrom);
                            if (data.length > 1 && data.at(-1)!.t - data[0].t >= 30000) {
                                check(data, true);
                                return;
                            }
                        }
                    }
                    else if (positionMs >= 700 && positionMs < 7000)
                        setReason('collecting');
                    if (!pending && t - lastCheck >= 1000 && samples.current.length >= 50) {
                        const windowMs = phaseRef.current === 'measuring' ? 10000 : ACQUISITION_WINDOW_MS;
                        const data = samples.current.filter(x => x.t >= t - windowMs);
                        if (data.length > 1 && data.at(-1)!.t - data[0].t >= 7000) {
                            lastCheck = t;
                            check(data, false);
                        }
                    }
                }
                if (t - lastFeedback >= 250 || lastFeedback === -Infinity) {
                    lastFeedback = t;
                    if (motionPermission.current) setMotionState(moving === undefined ? 'waiting' : 'active');
                    const fps = frameTimes.length > 1 ? (frameTimes.length - 1) * 1000 / (frameTimes.at(-1)! - frameTimes[0]) : 0;
                    const recent = samples.current.filter(x => x.t >= t - 4000);
                    const channel = [1, 0, 2].find(c => sample.clip[c] < .55 && sample.rgb[c] >= 12 && sample.rgb[c] <= 246) ?? 0;
                    const raw = g.accepted ? recent.map(x => x.rgb[channel]) : [];
                    const mean = raw.reduce((sum, x) => sum + x, 0) / Math.max(1, raw.length);
                    const trace = raw.map(x => x - mean);
                    setFeedback({ rgb: sample.rgb, clip: sample.clip, spread: sample.spread, motion: sample.motion, deviceMoving: sample.deviceMoving, contact: g.accepted, issue: g.issue, stableSeconds: stableRunMs / 1000, fps, retries, acceptedSeconds: acceptedMs / 1000, trace });

                }
            };
            const tick: VideoFrameRequestCallback = (_now, meta) => {
                if (!alive())
                    return;
                frame(meta.mediaTime);
                if (alive() && !fallbackActive)
                    frameId = v.requestVideoFrameCallback(tick);
            };
            const fallback = () => {
                if (!alive())
                    return;
                frame(v.currentTime);
                if (alive())
                    raf = requestAnimationFrame(fallback);
            };
            const watchdog = setInterval(() => {
                if (!alive() || lightStarting || performance.now() < settleUntil) return;
                const action = recoveryAction(performance.now() - lastFrameWall, fallbackActive, resumeAttempted);
                if (action !== 'wait' && !previewStalled) {
                    previewStalled = true;
                    previewConfirmed = false;
                    setPreviewReady(false);
                }
                if (action === 'fallback') {
                    fallbackActive = true;
                    event('frame-callback-stalled');
                    setReason('recovering');
                    if (frameId) v.cancelVideoFrameCallback?.(frameId);
                    raf = requestAnimationFrame(fallback);
                } else if (action === 'resume') {
                    resumeAttempted = true;
                    event('video-resume');
                    setReason('recovering');
                    void v.play().catch(() => {});
                } else if (action === 'reopen') {
                    recover(track.muted ? 'track-muted-timeout' : 'no-fresh-frames', chosenId);
                }
            }, 500);
            cleanupFrame.current = () => {
                clearInterval(watchdog);
                clearTimeout(lightTimer);
                if (frameId)
                    v.cancelVideoFrameCallback?.(frameId);
                cancelAnimationFrame(raf);
            };
            if (!fallbackActive)
                frameId = v.requestVideoFrameCallback(tick);
            else
                raf = requestAnimationFrame(fallback);
        }
        catch (e) {
            if (!alive()) return;
            const reason = cameraError(e);
            if ((reason === 'busy' || reason === 'cameraerror') && recovery < MAX_CAMERA_REOPENS) {
                recover('camera-start-' + reason, id);
            } else {
                event('camera-start-' + reason + ':' + (e instanceof Error ? e.message : String(e)));
                end('failed', reason);
            }
        }
    }, [stop, go, end, event]);
    useEffect(() => {
        const hidden = () => {
            if (ACTIVE.includes(phaseRef.current) && shouldStopForVisibility(document.hidden, phaseRef.current === 'initializing', !!stream.current)) {
                event('document-hidden-with-camera');
                end('cancelled', 'background');
            } else if (document.hidden && phaseRef.current === 'initializing') {
                event('permission-sheet-or-hidden-before-stream');
            }
        };
        const page = () => {
            if (ACTIVE.includes(phaseRef.current)) {
                event('pagehide');
                end('cancelled', 'background');
            }
        };
        document.addEventListener('visibilitychange', hidden);
        window.addEventListener('pagehide', page);
        return () => {
            document.removeEventListener('visibilitychange', hidden);
            window.removeEventListener('pagehide', page);
            stop();
        };
    }, [end, stop, event]);
    return { motionState, enableMotion, phase, reason, analysis, elapsed, result, devices, selected, torchStatus, hasTorch: torchStatus === null ? null : torchStatus !== 'unavailable', video, feedback, cameraLabel, cameraEvent, cameraReopens, cameraTimeline, previewReady, lightStage, enableLight, instructions, start, cancel, home, diagnostics };
}
export type Measurement = ReturnType<typeof useMeasurement>;
