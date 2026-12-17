import type { Analysis, Sample } from '../../lib/ppg/engine';
export type Result = {
    analysis: Analysis;
    date: string;
};
export type Feedback = {
    rgb: Sample['rgb'];
    clip: Sample['clip'];
    spread: number;
    motion: number;
    deviceMoving?: boolean;
    contact: boolean;
    issue: string | null;
    stableSeconds: number;
    fps: number;
    retries: number;
    acceptedSeconds: number;
    trace: number[];
};
