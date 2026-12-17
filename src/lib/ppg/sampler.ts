import type { Sample } from './engine';
export class Sampler {
    private canvas = document.createElement('canvas');
    private ctx: CanvasRenderingContext2D;
    private previous: number[] | null = null;
    constructor() {
        this.canvas.width = 32;
        this.canvas.height = 32;
        const c = this.canvas.getContext('2d', { willReadFrequently: true });
        if (!c)
            throw Error('canvas');
        this.ctx = c;
    }
    preview(target: HTMLCanvasElement) {
        const ctx = target.getContext('2d');
        if (!ctx)
            return;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.canvas, 0, 0, target.width, target.height);
    }
    read(video: HTMLVideoElement, t: number): Sample {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (!w || !h)
            throw Error('frame');
        this.ctx.drawImage(video, w * .20, h * .20, w * .60, h * .60, 0, 0, 32, 32);
        const d = this.ctx.getImageData(0, 0, 32, 32).data;
        const n = d.length / 4;
        const s = [0, 0, 0];
        const cl = [0, 0, 0];
        const tiles = Array(16).fill(0) as number[];
        for (let i = 0; i < n; i++) {
            for (let c = 0; c < 3; c++) {
                const v = d[i * 4 + c];
                s[c] += v;
                if (v <= 3 || v >= 252)
                    cl[c]++;
            }
            const x = i % 32;
            const y = Math.floor(i / 32);
            tiles[Math.floor(y / 8) * 4 + Math.floor(x / 8)] += (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3 / 64;
        }
        const rgb = s.map(v => v / n) as Sample['rgb'];
        const avg = tiles.reduce((a, b) => a + b, 0) / 16;
        const normalized = tiles.map(v => v / Math.max(avg, 1));
        const spread = Math.sqrt(normalized.reduce((a, b) => a + (b - 1) ** 2, 0) / 16);
        const motion = this.previous ? Math.sqrt(normalized.reduce((a, b, i) => a + (b - this.previous![i]) ** 2, 0) / 16) : 0;
        this.previous = normalized;
        return { t, rgb, clip: cl.map(v => v / n) as Sample['clip'], spread, motion };
    }
}
