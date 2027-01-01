import { ai, startAiRun, stopAi } from '../ai-engine';
import { dispatch } from '../dispatcher';

jest.mock('../dispatcher', () => ({ dispatch: jest.fn() }));
jest.mock('../limit-popup', () => ({ ...jest.requireActual('../limit-popup'), showLimit: jest.fn() }));
jest.mock('@/external/bot-skeleton', () => ({ observer: {} }));
jest.mock('@/hooks/useStore', () => ({ useStore: () => ({}) }));
jest.mock('../store', () => ({ nexus: { autoOn: false, root: null } }));
jest.mock('../ticks-hub', () => {
    const digits = Array.from({ length: 400 }, (_, i) => (i % 5) * 2); // all even
    const feed = { digits, prices: digits.map((_, i) => 100 + i) };
    return {
        hub: {
            watchAll: () => {},
            isUnavailable: () => false,
            feed: (id: string) => (id === 'R_25' ? feed : undefined),
            onTick: (fn: (s: string) => void) => {
                const t = setTimeout(() => fn('R_25'), 1000);
                return () => clearTimeout(t);
            },
        },
    };
});

const place = dispatch as jest.Mock;
const results = (list: boolean[], delay = 0) =>
    place.mockImplementation(({ stake }) => {
        const won = list.length ? list.shift()! : true;
        const result = { won, profit: won ? stake : -stake };
        return delay ? new Promise(r => setTimeout(() => r(result), delay)) : Promise.resolve(result);
    });
const stakes = () => place.mock.calls.map(c => c[0].stake);
const risk = { stake: 1, martingale: 2, takeProfit: 6, stopLoss: 20 };

beforeEach(() => {
    jest.useFakeTimers();
    place.mockReset();
});
afterEach(() => {
    stopAi();
    jest.useRealTimers();
});

it('stays on the market until a loss, then raises the stake, and returns to it after the recovery wins', async () => {
    results([true, true, false, true, true, true, true]);
    startAiRun('evenodd', 'Even / Odd', 8, risk);
    await jest.advanceTimersByTimeAsync(5000);
    expect(stakes()).toEqual([1, 1, 1, 2, 1, 1, 1]);
    expect(ai.total).toBe(6);
    expect(ai.running).toBe(false); // target profit
});

it('in turbo buys every tick without waiting, then waits out open trades before the martingale trade', async () => {
    results([true, false], 2500);
    startAiRun('evenodd', 'Even / Odd', 8, { ...risk, takeProfit: 50 }, true);
    await jest.advanceTimersByTimeAsync(2100);
    expect(stakes()).toEqual([1, 1, 1]); // three bought before any result
    await jest.advanceTimersByTimeAsync(8000);
    expect(stakes().filter(s => s === 2)).toHaveLength(1);
});

it('does not buy past the stop loss', async () => {
    results([false, false, false, false, false]);
    startAiRun('evenodd', 'Even / Odd', 8, { ...risk, stopLoss: 5 });
    await jest.advanceTimersByTimeAsync(10000);
    expect(stakes()).toEqual([1, 2]);
    expect(ai.running).toBe(false);
});
