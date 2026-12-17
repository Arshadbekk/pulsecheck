import type { Sample } from './engine';
export type Issue = 'finger' | 'motion' | 'light' | 'clipped' | 'frames' | 'exposure';
// Conservative contact heuristic, not a medical quality score. A red channel may be saturated
// while green/blue still carry usable pulsatile information.
export function contactIssue(s: Sample): Issue | null {
    const [r, g, b] = s.rgb;
    const max = Math.max(r, g, b);
    if (max < 20)
        return 'light';
    if (!s.rgb.some((v, i) => v >= 12 && v <= 246 && s.clip[i] < .55))
        return 'clipped';
    // Static spatial variation is a positioning problem; motion is a temporal change.
    if (s.motion > .13 || s.deviceMoving === true)
        return 'motion';
    if (s.spread > .48)
        return 'finger';
    // Accept warm, red-dominant or nearly neutral but warm uniform contact; never a blue/green scene.
    // Weak warmth is only a candidate: the independent periodicity gate still must pass.
    if (r < g * .98 || r < b * 1.04 || (r < g * 1.04 && r < b * 1.10))
        return 'finger';
    return null;
}
export class AcquisitionGate {
    private lastFrame: number | null = null;
    private lastGood: number | null = null;
    private badSince: number | null = null;
    private badCount = 0;
    private resetSent = false;
    update(s: Sample): {
        accepted: boolean;
        reset: boolean;
        creditMs: number;
        issue: Issue | null;
    } {
        const gap = this.lastFrame === null ? 0 : s.t - this.lastFrame;
        this.lastFrame = s.t;
        const issue = gap > 450 || gap < 0 ? 'frames' : contactIssue(s);
        if (issue) {
            this.badSince ??= s.t;
            this.badCount++;
            this.lastGood = null;
            const reset = !this.resetSent && (issue === 'frames' || s.t - this.badSince >= 250 || this.badCount >= 9);
            if (reset)
                this.resetSent = true;
            return { accepted: false, reset, creditMs: 0, issue };
        }
        const reset = this.badSince !== null && !this.resetSent && (s.t - this.badSince >= 250 || this.badCount >= 9);
        const creditMs = this.lastGood === null || reset ? 0 : Math.min(100, Math.max(0, s.t - this.lastGood));
        this.lastGood = s.t;
        this.badSince = null;
        this.badCount = 0;
        this.resetSent = false;
        return { accepted: true, reset, creditMs, issue: null };
    }
}
