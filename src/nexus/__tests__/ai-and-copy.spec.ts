import { stakeFor } from '../speed';
import { MODES, scan } from '../ai-logic';
import { copyParameters } from '../copy-params';

const market = (symbol: string, digit: (i: number) => number) => {
    const digits = Array.from({ length: 400 }, (_, i) => digit(i));
    return { symbol, digits, prices: digits.map((d, i) => 100 + i * 0.1 + d / 1000) };
};
const flat = market('R_10', i => i % 10);
const evens = market('R_25', i => (i % 5) * 2);

it('trades only when a market reaches the required share', () => {
    const quiet = scan('evenodd', [flat], 8);
    expect(quiet.pick).toBeNull();
    expect(quiet.closest).toMatchObject({ pct: 50, need: 58 });
    expect(scan('evenodd', [flat, evens], 8).pick).toMatchObject({ symbol: 'R_25', contract_type: 'DIGITEVEN', pct: 100 });
    MODES.forEach(m => expect(scan(m.id, [flat, evens], m.margin).board).toHaveLength(2));
});

it('keeps the current market unless the scan finds a clearly stronger one', () => {
    const also = market('R_50', i => (i % 5) * 2);
    expect(scan('evenodd', [evens, also], 8, 'R_50').pick?.symbol).toBe('R_50');
    expect(scan('evenodd', [flat, evens], 0, 'R_10').pick?.symbol).toBe('R_25');
});

it('uses the starting stake for every Turbo trade, and stays there for that run', () => {
    const run = {};
    expect([1, 2, 4].map(amount => stakeFor(run, amount, 'TURBO'))).toEqual([1, 1, 1]);
    expect(stakeFor(run, 8, 'NORMAL')).toBe(1);
    const normal = {};
    expect([1, 2, 4].map(amount => stakeFor(normal, amount, 'NORMAL'))).toEqual([1, 2, 4]);
});

it('sends followers a clean order, including martingale stakes and a new market', () => {
    expect(
        copyParameters({ amount: 0.35 * 2.1, contract_type: 'DIGITOVER', barrier: 4, selected_tick: 4, multiplier: undefined, underlying_symbol: 'R_50' }, 'USD')
    ).toEqual({ amount: 0.73, contract_type: 'DIGITOVER', barrier: '4', underlying_symbol: 'R_50', currency: 'USD' });
});
