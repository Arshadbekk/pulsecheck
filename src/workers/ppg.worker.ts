import { analyze, type Sample } from '../lib/ppg/engine';
self.onmessage = (e: MessageEvent<{
    samples: Sample[];
    min: number;
    id: number;
}>) => {
    const { samples, min, id } = e.data;
    self.postMessage({ id, analysis: analyze(samples, min) });
};
