export type TorchCapability = MediaTrackCapabilities & {
    torch?: boolean;
};
export type TorchStatus = 'on' | 'requested' | 'unavailable';
export type CameraChoice = {
    deviceId: string;
    label: string;
    kind?: string;
};
export function cameraRank(label: string) {
    const l = label.toLowerCase();
    if (/front|selfie|facetime/.test(l))
        return -100;
    if (/back.*wide angle|rear.*wide angle|main camera/.test(l) && !/ultra|triple|dual/.test(l))
        return 100;
    if (/back|rear|environment/.test(l)) {
        if (/ultra/.test(l))
            return 65;
        if (/telephoto/.test(l))
            return 40;
        if (/triple|dual/.test(l))
            return 55;
        return 80;
    }
    return 0;
}
export function rankCameras<T extends CameraChoice>(devices: T[]): T[] {
    return devices.filter(d => cameraRank(d.label) >= 0).sort((a, b) => cameraRank(b.label) - cameraRank(a.label));
}
export function isAppleMobile(platform: string) {
    return /iPhone|iPad|iPod|MacIntel.*touch/i.test(platform);
}
export function mobilePlatform() {
    return (navigator.userAgent || "") + (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || "") ? " MacIntel touch" : "");
}
export async function openCamera(deviceId?: string) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
        throw Error('unsupported');
    if (isAppleMobile(mobilePlatform())) {
        // Let AVFoundation negotiate the native format before any torch constraint.
        return navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } } });
    }
    return navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } });
}
export async function torch(track: MediaStreamTrack, on: boolean): Promise<TorchStatus> {
    try {
        const cap = track.getCapabilities?.() as TorchCapability | undefined;
        if (!cap?.torch)
            return 'unavailable';
        await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
        const reported = (track.getSettings() as MediaTrackSettings & {
            torch?: boolean;
        }).torch;
        return on ? (reported === true ? 'on' : reported === false ? 'unavailable' : 'requested') : 'unavailable';
    }
    catch {
        return 'unavailable';
    }
}
export function release(stream: MediaStream | null) {
    if (!stream)
        return;
    for (const t of stream.getTracks()) {
        // Stopping the capture track releases the camera and torch. Do not race
        // asynchronous torch constraints against opening the next stream.
        t.stop();
    }
}
// Probe at most two alternative rear cameras; never hold two streams open together.
export function retainInitialCamera(label: string, status: TorchStatus, platform: string) {
    return /iPhone|iPad|iPod|MacIntel.*touch/i.test(platform) && cameraRank(label) > 0 && status !== 'unavailable';
}
export async function selectCamera(id: string | undefined, alive: () => boolean, onStream: (s: MediaStream | null) => void, prepare: (s: MediaStream) => Promise<void> = async () => {
}, deferTorch = false) {
    let s: MediaStream | null = null;
    let devices: MediaDeviceInfo[] = [];
    const close = () => {
        release(s);
        s = null;
        onStream(null);
    };
    const acquire = async (device?: string) => {
        const candidate = await openCamera(device);
        if (!alive()) {
            release(candidate);
            throw Error('cancelled');
        }
        s = candidate;
        onStream(s);
        const track = candidate.getVideoTracks()[0];
        if (!track) {
            close();
            throw Error('camera');
        }
        await prepare(candidate);
        if (!alive()) {
            close();
            throw Error('cancelled');
        }
        const status: TorchStatus = deferTorch ? "unavailable" : await torch(track, true);
        if (!alive()) {
            close();
            throw Error('cancelled');
        }
        return { stream: candidate, track, status };
    };
    try {
        let chosen = await acquire(id);
        try {
            devices = rankCameras((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'));
        }
        catch {
        }
        if (!alive())
            throw Error('cancelled');
        const platform = (navigator.userAgent || '') + (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || '') ? ' MacIntel touch' : '');
        if (id || deferTorch || retainInitialCamera(chosen.track.label, chosen.status, platform))
            return { ...chosen, devices };
        const original = chosen.track.getSettings().deviceId || devices.find(d => d.label === chosen.track.label)?.deviceId;
        const rank = cameraRank(chosen.track.label);
        const better = devices.filter(d => d.deviceId && d.deviceId !== original && cameraRank(d.label) > 0 && (chosen.status === 'unavailable' || cameraRank(d.label) > rank)).slice(0, 2);
        if (!better.length)
            return { ...chosen, devices };
        close();
        for (const d of better) {
            try {
                await new Promise(resolve => setTimeout(resolve, 350));
                if (!alive()) throw Error('cancelled');
                chosen = await acquire(d.deviceId);
                if (chosen.status !== 'unavailable')
                    return { ...chosen, devices };
                close();
            }
            catch {
                close();
                if (!alive())
                    throw Error('cancelled');
            }
        }
        await new Promise(resolve => setTimeout(resolve, 350));
        if (!alive()) throw Error('cancelled');
        chosen = await acquire(original);
        return { ...chosen, devices };
    }
    catch (e) {
        close();
        throw e;
    }
}
export function cameraError(e: unknown) {
    const n = e instanceof Error ? e.name : '';
    if (e instanceof Error && e.message === 'unsupported')
        return 'unsupported';
    if (n === 'NotAllowedError' || n === 'SecurityError')
        return 'permission';
    if (n === 'NotFoundError' || n === 'OverconstrainedError')
        return 'nocamera';
    if (n === 'NotReadableError' || n === 'AbortError')
        return 'busy';
    return 'cameraerror';
}
