import type { Result } from '../measurement/types';
import type { Lang } from '../../lib/i18n';
export async function card(result: Result, includeDate: boolean, lang: Lang) {
    await document.fonts.ready;
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1920;
    const x = c.getContext('2d');
    if (!x)
        throw Error('canvas');
    const accent = '#ff5263';
    x.fillStyle = '#0a090b';
    x.fillRect(0, 0, 1080, 1920);
    x.strokeStyle = '#2d252a';
    for (let i = 0; i < 1080; i += 60) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i, 1920);
        x.stroke();
    }
    const font = lang === 'ml' ? '"Noto Sans Malayalam",sans-serif' : '"Space Grotesk Variable",sans-serif';
    function text(s: string, y: number, size: number, color = '#F5F5F5', weight = 500) {
        x!.fillStyle = color;
        x!.font = `${weight} ${size}px ${font}`;
        x!.textAlign = 'center';
        x!.fillText(s, 540, y, 960);
    }
    text('PULSECHECK / OPTICAL EXPERIMENT', 150, 30, accent, 700);
    text(lang === 'ml' ? 'ഫോൺ ക്യാമറ മാത്രം ഉപയോഗിച്ച്' : 'Measured with just my', 270, 54);
    text(lang === 'ml' ? 'പൾസ് അളന്നു.' : 'phone camera.', 340, 54);
    for (const [r, color, width] of [[324, '#2d252a', 2], [300, accent, 5], [276, '#2d252a', 2]] as const) {
        x.strokeStyle = color;
        x.lineWidth = width;
        x.beginPath();
        x.arc(540, 805, r, 0, Math.PI * 2);
        x.stroke();
    }
    text(String(result.analysis.bpm), 865, 240, '#F5F5F5', 700);
    text('BPM', 950, 43, accent);
    const d = result.analysis.waveform.slice(-300);
    const max = Math.max(1, ...d.map(Math.abs));
    x.strokeStyle = accent;
    x.lineWidth = 4;
    x.beginPath();
    d.forEach((v, i) => {
        const a = 80 + i / Math.max(1, d.length - 1) * 920;
        const b = 1260 - v / max * 85;
        i ? x.lineTo(a, b) : x.moveTo(a, b);
    });
    x.stroke();
    text('OPTICAL PPG SIGNAL', 1410, 28, '#a39ba0');
    if (includeDate)
        text(new Date(result.date).toLocaleDateString(lang === 'ml' ? 'ml-IN' : 'en'), 1510, 35);
    text('@arshadbekk', 1660, 42, accent);
    text(lang === 'ml' ? 'പഠനപരമായ പരീക്ഷണം · മെഡിക്കൽ ഉപകരണമല്ല' : 'Educational experiment · Not a medical device', 1790, 30, '#a39ba0');
    return new Promise<Blob>((resolve, reject) => c.toBlob(b => b ? resolve(b) : reject(Error('image')), 'image/png'));
}
export async function shareCard(r: Result, d: boolean, l: Lang) {
    const blob = await card(r, d, l);
    const f = new File([blob], 'pulsecheck-story.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) {
        try {
            await navigator.share({ files: [f], title: 'PulseCheck' });
            return;
        }
        catch (e) {
            if (e instanceof Error && e.name === 'AbortError')
                return;
        }
    }
    download(blob, f.name);
}
import { download } from '../../lib/download';
