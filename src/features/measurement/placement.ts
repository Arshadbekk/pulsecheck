/** Placement advice is deliberately probabilistic: the camera cannot sense pressure. */
export type PlacementState = 'cover' | 'adjust' | 'gentle' | 'still' | 'settling' | 'contact' | 'locked';
export function placementState({ issue, contact, stableSeconds, reason, locked }: {
    issue?: string | null; contact?: boolean; stableSeconds?: number; reason: string; locked: boolean;
}): PlacementState {
    if (locked && contact) return 'locked';
    if (issue === 'motion' || reason === 'motion') return 'still';
    if (issue === 'exposure' || reason === 'exposure') return 'settling';
    if (issue === 'clipped' || issue === 'light') return 'adjust';
    if (!contact) return 'cover';
    if (reason === 'periodicity' && (stableSeconds ?? 0) >= 2) return 'gentle';
    return 'contact';
}
