import { hub } from './ticks-hub';
import { speedState } from './speed';

/** Applies the global Execution Speed Mode to one automated module. Mode is read live on every tick. */
export class SpeedGate {
    private pending = 0;
    /** FAST mode: called as soon as the last open trade has its result, so the next one need not wait for a tick. */
    onIdle: (() => void) | null = null;
    /** Trades still waiting for their result. */
    get open() {
        return this.pending;
    }
    get busy() {
        return this.pending > 0;
    }
    can(_symbol: string, _seq: number) {
        if (speedState.mode === 'TURBO') return true; // every tick, no waiting
        return this.pending === 0; // previous contracts must have settled
    }
    async run<T>(_symbol: string, _seq: number, fire: () => Promise<T>) {
        this.pending++;
        try {
            return await fire();
        } finally {
            this.pending--;
            if (!this.pending && speedState.mode === 'FAST') this.onIdle?.();
        }
    }
}

/** Tick-driven repeat runner (used by Hedge Hub / Bulk Trader auto-repeat). Returns a stop function. */
export const startRunner = (symbol: () => string, fire: () => Promise<unknown>) => {
    const gate = new SpeedGate();
    hub.watch([symbol()]);
    return hub.onTick((sym, seq) => {
        if (sym !== symbol() || !gate.can(sym, seq)) return;
        gate.run(sym, seq, fire);
    });
};
