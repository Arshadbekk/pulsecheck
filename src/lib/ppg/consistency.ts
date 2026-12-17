/** Cross-channel and consecutive-window disagreement guard. No averaging of contradictory rates. */
export function ratesAgree(a: number, b: number): boolean {
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= Math.max(6, Math.min(a, b) * .10);
}
export function conflictingChannels(rates: number[]): boolean {
    return rates.some((a, i) => rates.slice(i + 1).some(b => !ratesAgree(a, b)));
}
