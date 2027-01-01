import { speedState } from '../speed';
import { signalRun, signalSettings, startSignalRun, stopSignalRun } from '../signal-run';

const ticks: ((s: string, n: number) => void)[] = [];
let digit = 0;
const results: boolean[] = [];
const stakes: number[] = [];
jest.mock('../ticks-hub', () => ({
    hub: { watch: jest.fn(), feed: () => ({ digits: [digit] }), onTick: (f: any) => (ticks.push(f), () => ticks.splice(ticks.indexOf(f), 1)) },
}));
jest.mock('../dispatcher', () => ({
    dispatch: (r: any) => {
        stakes.push(r.stake);
        const won = results.shift() ?? true;
        return Promise.resolve({ won, profit: won ? r.stake : -r.stake });
    },
}));
jest.mock('../store', () => ({ nexus: { root: null } }));
jest.mock('../limit-popup', () => ({
    showLimit: jest.fn(),
    breaksStopLoss: (total: number, stake: number, sl: number) => !!sl && total - stake < -sl,
    limitHit: (total: number, l: any) => (total >= l.takeProfit ? { kind: 'profit' } : total <= -l.stopLoss ? { kind: 'loss' } : null),
}));

const suggestion = { symbol: 'R_100', label: 'Over 2', type: 'DIGITOVER', barrier: 2, trigger: 7 } as any;
let seq = 0;
const tick = async (d: number) => {
    digit = d;
    ticks.forEach(f => f('R_100', ++seq));
    await new Promise(r => setTimeout(r, 0));
};

describe('Signals run', () => {
    beforeEach(() => {
        speedState.mode = 'NORMAL';
        results.length = 0;
        stakes.length = 0;
        Object.assign(signalSettings, { stake: 1, mult: 2, takeProfit: 4, stopLoss: 10, waitAgain: false });
    });
    afterEach(() => stopSignalRun());

    it('waits for the entry digit once, then trades every tick until the target', async () => {
        startSignalRun(suggestion);
        await tick(1);
        expect(stakes).toEqual([]);
        await tick(7);
        results.push(false, true); // applies to the 2nd and 3rd trades
        for (const d of [1, 3, 5, 9, 2]) await tick(d);
        expect(stakes.slice(0, 4)).toEqual([1, 1, 2, 1]);
        expect(signalRun.on).toBe(false);
        expect(signalRun.pnl).toBe(4);
    });

    it('stops before a martingale stake could pass the stop loss', async () => {
        startSignalRun(suggestion);
        results.push(false, false, false, false, false);
        await tick(7);
        for (let i = 0; i < 6; i++) await tick(1);
        expect(stakes).toEqual([1, 2, 4]);
        expect(signalRun.on).toBe(false);
    });

    it('in Fast mode buys again as soon as the result is in, without waiting for a tick', async () => {
        speedState.mode = 'FAST';
        startSignalRun(suggestion);
        await tick(7);
        await new Promise(r => setTimeout(r, 0));
        expect(stakes).toEqual([1, 1, 1, 1]);
        expect(signalRun.on).toBe(false); // target of 4 reached
    });
});
