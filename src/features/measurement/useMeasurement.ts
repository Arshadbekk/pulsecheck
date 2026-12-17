'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { selectCamera, release, cameraError, type TorchStatus } from '../../lib/camera';
import { Sampler } from '../../lib/ppg/sampler';
import { AcquisitionGate } from '../../lib/ppg/acquisition';
import { analyze, type Analysis, type Sample } from '../../lib/ppg/engine';
import { transition, type Phase } from './state';
import type { Result, Feedback } from './types';
import { active as ACTIVE } from './state';
const SESSION_MS = 100000;
export function useMeasurement() {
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
    const preview = useRef<HTMLCanvasElement>(null);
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
        const canvas = preview.current;
        canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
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
    const home = useCallback(() => {
        if (ACTIVE.includes(phaseRef.current))
            cancel();
        go('idle');
    }, [cancel, go]);
    const start = useCallback(async (id?: string) => {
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
        setReason('finger');
        diagnostics.current = [];
        timeout.current = setTimeout(() => {
            if (alive())
                end('failed', 'timeout');
        }, SESSION_MS);
        try {
            const v = video.current;
            if (!v)
                throw Error('camera');
            const chosen = await selectCamera(id, alive, s => {
                if (alive()) {
                    stream.current = s;
                    v.srcObject = s;
                }
            }, async () => {
                await v.play();
            });
            if (!alive()) {
                release(chosen.stream);
                return;
            }
            const { track, status, devices: all } = chosen;
            setDevices(all);
            setSelected(track.getSettings().deviceId || id || all.find(d => d.label === track.label)?.deviceId || '');
            setCameraLabel(track.label);
            setTorchStatus(status);
            track.addEventListener('ended', () => {
                if (alive())
                    end('failed', 'stream');
            }, { once: true });
            if (!alive())
                return;
            go('positioning');
            const sampler = new Sampler();
            const gate = new AcquisitionGate();
            let lastMedia = -1;
            let lastCheck = -Infinity;
            let lastFeedback = -Infinity;
            let lastFrameWall = performance.now();
            let stable = 0;
            let epoch = 0;
            let request = 0;
            let frameId = 0;
            let raf = 0;
            let retries = 0;
            let acceptedMs = 0;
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
                poor = 0;
                qualityOkay = false;
                acceptedMs = 0;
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
            const receive = (a: Analysis, job: NonNullable<typeof pending>) => {
                if (!alive() || job.epoch !== epoch || pending?.id !== job.id)
                    return;
                pending = null;
                setAnalysis(a);
                if (phaseRef.current === 'positioning' || phaseRef.current === 'stabilizing') {
                    if (a.ok) {
                        stable++;
                        go('stabilizing');
                        setReason('stabilizing');
                        if (stable >= 2) {
                            go('measuring');
                            measuringFrom = job.data.at(-1)!.t;
                            acceptedMs = 0;
                            qualityOkay = true;
                            setReason('good');
                        }
                    }
                    else {
                        stable = 0;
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
                if (!alive() || v.readyState < 2 || !v.videoWidth || !v.videoHeight || !Number.isFinite(media))
                    return;
                const t = media * 1000;
                if (lastMedia >= 0 && t - lastMedia < 20 && t >= lastMedia)
                    return;
                if (t < lastMedia) {
                    frameTimes.length = 0;
                    lastFeedback = -Infinity;
                }
                lastMedia = t;
                lastFrameWall = performance.now();
                let sample: Sample;
                try {
                    sample = sampler.read(v, t);
                }
                catch {
                    end('failed', 'stream');
                    return;
                }
                const g = gate.update(sample);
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
                        const data = samples.current.filter(x => x.t >= t - 10000);
                        if (data.length > 1 && data.at(-1)!.t - data[0].t >= 7000) {
                            lastCheck = t;
                            check(data, false);
                        }
                    }
                }
                if (t - lastFeedback >= 250 || lastFeedback === -Infinity) {
                    lastFeedback = t;
                    const fps = frameTimes.length > 1 ? (frameTimes.length - 1) * 1000 / (frameTimes.at(-1)! - frameTimes[0]) : 0;
                    const recent = samples.current.filter(x => x.t >= t - 4000);
                    const channel = [1, 0, 2].find(c => sample.clip[c] < .55 && sample.rgb[c] >= 12 && sample.rgb[c] <= 246) ?? 0;
                    const raw = g.accepted ? recent.map(x => x.rgb[channel]) : [];
                    const mean = raw.reduce((sum, x) => sum + x, 0) / Math.max(1, raw.length);
                    const trace = raw.map(x => x - mean);
                    setFeedback({ rgb: sample.rgb, clip: sample.clip, spread: sample.spread, motion: sample.motion, contact: g.accepted, issue: g.issue, stableSeconds: stableRunMs / 1000, fps, retries, acceptedSeconds: acceptedMs / 1000, trace });
                    if (preview.current)
                        sampler.preview(preview.current);
                }
            };
            const tick: VideoFrameRequestCallback = (_now, meta) => {
                if (!alive())
                    return;
                frame(meta.mediaTime);
                if (alive())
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
                if (alive() && performance.now() - lastFrameWall > 2500)
                    end('failed', 'stream');
            }, 1000);
            cleanupFrame.current = () => {
                clearInterval(watchdog);
                if (frameId)
                    v.cancelVideoFrameCallback?.(frameId);
                cancelAnimationFrame(raf);
            };
            if (typeof v.requestVideoFrameCallback === 'function')
                frameId = v.requestVideoFrameCallback(tick);
            else
                raf = requestAnimationFrame(fallback);
        }
        catch (e) {
            if (alive())
                end('failed', cameraError(e));
        }
    }, [stop, go, end]);
    useEffect(() => {
        const hidden = () => {
            if (document.hidden && ACTIVE.includes(phaseRef.current))
                end('cancelled', 'background');
        };
        const page = () => {
            if (ACTIVE.includes(phaseRef.current))
                end('cancelled', 'background');
        };
        document.addEventListener('visibilitychange', hidden);
        window.addEventListener('pagehide', page);
        return () => {
            document.removeEventListener('visibilitychange', hidden);
            window.removeEventListener('pagehide', page);
            stop();
        };
    }, [end, stop]);
    return { phase, reason, analysis, elapsed, result, devices, selected, torchStatus, hasTorch: torchStatus === null ? null : torchStatus !== 'unavailable', video, preview, feedback, cameraLabel, instructions, start, cancel, home, diagnostics };
}
export type Measurement = ReturnType<typeof useMeasurement>;
