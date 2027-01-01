// Dependency-free so the vendored trade engine can import it without circular imports.
export type SpeedMode = 'NORMAL' | 'FAST' | 'TURBO';
const saved = localStorage.getItem('nexus_speed_mode') as SpeedMode | null;
export const speedState: { mode: SpeedMode } = { mode: saved || 'FAST' };
export const SPEED_MODES: { id: SpeedMode; label: string; hint: string }[] = [
    { id: 'NORMAL', label: 'Normal', hint: 'Wait for each contract to settle before the next trade' },
    { id: 'FAST', label: 'Fast', hint: 'Show the result, then buy again straight away' },
    { id: 'TURBO', label: 'Turbo', hint: 'Trade on every tick at the same stake (no martingale)' },
];

export type RunStake = { base?: number; flat?: boolean };
/**
 * Turbo buys on every tick, before the last result is known, so it always uses the run's starting stake. A run that has
 * used Turbo stays flat until it is stopped: the bot's own martingale figure has been counting without real results.
 */
export const stakeFor = (run: RunStake, amount: number, mode: SpeedMode): number => {
    run.base ??= amount;
    if (mode === 'TURBO') run.flat = true;
    return run.flat ? run.base : amount;
};
