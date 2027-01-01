import { observable, runInAction } from 'mobx';
import { symbolName } from './config';
import { dispatch } from './dispatcher';
import { SpeedGate } from './gate';
import { breaksStopLoss, limitHit, showLimit } from './limit-popup';
import type { Suggestion, TradeKind } from './signals';
import { speedState } from './speed';
import { nexus } from './store';
import { hub } from './ticks-hub';

/** What the user sets on the Signals page. */
export const signalSettings = observable({ stake: 0.5, mult: 2, takeProfit: 5, stopLoss: 20, waitAgain: false });

/** The one market the Signals page is trading. It waits for the entry digit, then keeps buying until TP, SL or Stop. */
export const signalRun = observable({
    on: false,
    symbol: '',
    label: '',
    type: 'DIGITOVER' as TradeKind,
    barrier: 0,
    trigger: 0,
    armed: false, // the entry point has been touched
    wins: 0,
    lost: 0,
    streak: 0, // losses in a row
    pnl: 0,
    status: '',
});

let session = 0;
let atRisk = 0; // stakes of trades that have not settled yet
let off: (() => void) | null = null;
let gate = new SpeedGate();

const money = () => nexus.root?.client?.currency || 'USD';

/** Turbo buys on every tick, so it stays on the starting stake. Otherwise the stake is multiplied after each loss. */
export const signalStake = () => {
    const steps = speedState.mode === 'TURBO' ? 0 : signalRun.streak;
    return Math.round(signalSettings.stake * Math.max(1, signalSettings.mult) ** steps * 100) / 100;
};

export const stopSignalRun = (status = 'Stopped.') => {
    off?.();
    off = null;
    runInAction(() => {
        if (signalRun.on) signalRun.status = status;
        signalRun.on = false;
    });
};

const place = async (mine: number, stake: number) => {
    atRisk += stake;
    const r = await dispatch({ symbol: signalRun.symbol, contract_type: signalRun.type, stake, duration: 1, barrier: signalRun.type === 'DIGITEVEN' || signalRun.type === 'DIGITODD' ? undefined : signalRun.barrier, source: 'signals' });
    if (mine !== session) return;
    atRisk -= stake;
    if (r.error) return stopSignalRun(r.error);
    runInAction(() => {
        signalRun.pnl += r.profit ?? 0;
        if (r.won) (signalRun.wins++, (signalRun.streak = 0));
        else (signalRun.lost++, signalRun.streak++);
        if (!r.won && signalSettings.waitAgain) signalRun.armed = false;
        signalRun.status = `${r.won ? 'Won' : 'Lost'} ${Math.abs(r.profit ?? 0).toFixed(2)} ${money()}`;
    });
    const hit = limitHit(signalRun.pnl, signalSettings);
    if (hit && signalRun.on) {
        stopSignalRun(hit.kind === 'profit' ? 'Target profit reached.' : 'Stop loss reached.');
        showLimit({ ...hit, bot: `Signals · ${symbolName(signalRun.symbol)}`, currency: money() });
    }
};

let lastSeq = 0;
const tick = (sym: string, seq: number) => {
    if (!signalRun.on || sym !== signalRun.symbol) return;
    lastSeq = seq;
    if (!signalRun.armed) {
        if (hub.feed(sym)?.digits.at(-1) !== signalRun.trigger) return;
        runInAction(() => (signalRun.armed = true));
    }
    if (!gate.can(sym, seq) || (speedState.mode !== 'TURBO' && gate.busy)) return;
    const stake = signalStake();
    if (breaksStopLoss(signalRun.pnl, atRisk + stake, signalSettings.stopLoss)) {
        if (gate.busy) return; // let the open trades settle first
        stopSignalRun(`Stopped: a ${stake.toFixed(2)} trade could pass your stop loss.`);
        showLimit({ kind: 'loss', total: Math.round(signalRun.pnl * 100) / 100, limit: signalSettings.stopLoss, bot: `Signals · ${symbolName(sym)}`, currency: money(), blocked: stake });
        return;
    }
    const mine = session;
    gate.run(sym, seq, () => place(mine, stake));
};

export const startSignalRun = (s: Suggestion) => {
    stopSignalRun();
    session++;
    atRisk = 0;
    gate = new SpeedGate();
    gate.onIdle = () => tick(s.symbol, lastSeq);
    runInAction(() =>
        Object.assign(signalRun, { on: true, symbol: s.symbol, label: s.label, type: s.type, barrier: s.barrier, trigger: s.trigger, armed: false, wins: 0, lost: 0, streak: 0, pnl: 0, status: '' })
    );
    hub.watch([s.symbol]);
    off = hub.onTick(tick);
};
