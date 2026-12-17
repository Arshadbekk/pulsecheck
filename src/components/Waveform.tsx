'use client';
import { useEffect, useRef } from 'react';
export function Wave({ data = [], peaks = [], label, illustration = false }: {
    data?: number[];
    peaks?: number[];
    label: string;
    illustration?: boolean;
}) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const canvas = ref.current;
        if (!canvas)
            return;
        const draw = () => {
            const ctx = canvas.getContext('2d');
            if (!ctx)
                return;
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            const dpr = Math.min(devicePixelRatio, 2);
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.scale(dpr, dpr);
            ctx.strokeStyle = '#30252b';
            ctx.lineWidth = .6;
            for (let x = 0; x < w; x += 24) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }
            for (let y = 0; y < h; y += 24) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
            if (data.length < 2)
                return;
            const max = Math.max(1, ...data.map(Math.abs));
            ctx.strokeStyle = '#ff5263';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            data.forEach((v, i) => {
                const x = i / (data.length - 1) * w;
                const y = h / 2 - v / max * h * .41;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            });
            ctx.stroke();
            ctx.fillStyle = '#ff5263';
            for (const p of peaks) {
                if (p < 0 || p >= data.length)
                    continue;
                ctx.beginPath();
                ctx.arc(p / (data.length - 1) * w, h / 2 - data[p] / max * h * .41, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        };
        draw();
        const observer = new ResizeObserver(draw);
        observer.observe(canvas);
        return () => observer.disconnect();
    }, [data, peaks]);
    return <div className="wave-box">
    <div className="wave-head">
      <span>{label}</span>
      <span className="micro">{illustration ? 'ILLUSTRATION' : 'PPG / OPTICAL'}</span>
    </div>
    <canvas ref={ref} aria-label={label}/>
  </div>;
}
