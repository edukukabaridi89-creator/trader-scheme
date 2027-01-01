/**
 * What the AI Scanner looks for. Every market is measured over its last 50 ticks; a contract is "ready" when its winning
 * share is at least its normal (pure chance) share plus the margin the user chose.
 */
export type Mode = 'evenodd' | 'overunder' | 'differs' | 'risefall' | 'hotdigit' | 'signal';
export const MODES: { id: Mode; title: string; note: string; margin: number }[] = [
    { id: 'evenodd', title: 'Even / Odd', note: 'Scan for even or odd digits running high', margin: 8 },
    { id: 'overunder', title: 'Over / Under', note: 'Scan over and under barriers', margin: 8 },
    { id: 'differs', title: 'Differs', note: 'Trade against the digit seen least', margin: 6 },
    { id: 'risefall', title: 'Rise / Fall', note: 'Scan for upward or downward ticks', margin: 8 },
    { id: 'hotdigit', title: 'Hot Digit', note: 'Match the digit seen most', margin: 8 },
    { id: 'signal', title: 'Signal AI', note: 'Checks all of the above except Hot Digit', margin: 8 },
];

export const WINDOW = 50;
export type Market = { symbol: string; digits: number[]; prices: number[] };
export type Reading = {
    symbol: string;
    contract_type: string;
    barrier?: number;
    duration: number;
    label: string;
    pct: number; // winning share right now
    need: number; // share required before trading
    ready: boolean;
    score: number; // how unusual the share is, used to rank ready contracts
};

type Rule = { contract_type: string; barrier?: number; p: number; label: string; wins: (digit: number) => boolean };
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const RULES: Record<Exclude<Mode, 'signal' | 'risefall'>, Rule[]> = {
    evenodd: [
        { contract_type: 'DIGITEVEN', p: 0.5, label: 'Even', wins: d => d % 2 === 0 },
        { contract_type: 'DIGITODD', p: 0.5, label: 'Odd', wins: d => d % 2 === 1 },
    ],
    overunder: [1, 2, 3, 4].flatMap(n => [
        { contract_type: 'DIGITOVER', barrier: n, p: (9 - n) / 10, label: `Over ${n}`, wins: (d: number) => d > n },
        { contract_type: 'DIGITUNDER', barrier: 9 - n, p: (9 - n) / 10, label: `Under ${9 - n}`, wins: (d: number) => d < 9 - n },
    ]),
    differs: DIGITS.map(n => ({ contract_type: 'DIGITDIFF', barrier: n, p: 0.9, label: `Differs ${n}`, wins: d => d !== n })),
    hotdigit: DIGITS.map(n => ({ contract_type: 'DIGITMATCH', barrier: n, p: 0.1, label: `Matches ${n}`, wins: d => d === n })),
};

const reading = (base: Omit<Reading, 'pct' | 'need' | 'ready' | 'score'>, hits: number, n: number, p: number, margin: number): Reading => {
    const pct = (hits * 100) / n;
    const need = Math.min(100, Math.round(p * 100 + margin));
    return { ...base, pct, need, ready: pct >= need, score: (hits / n - p) / Math.sqrt((p * (1 - p)) / n) };
};

const readingsFor = (mode: Exclude<Mode, 'signal'>, m: Market, margin: number): Reading[] => {
    if (mode === 'risefall') {
        const prices = m.prices.slice(-WINDOW - 1);
        const n = prices.length - 1;
        const up = prices.filter((x, i) => i && x > prices[i - 1]).length;
        const down = prices.filter((x, i) => i && x < prices[i - 1]).length;
        return [
            reading({ symbol: m.symbol, contract_type: 'CALL', duration: 5, label: 'Rise' }, up, n, 0.5, margin),
            reading({ symbol: m.symbol, contract_type: 'PUT', duration: 5, label: 'Fall' }, down, n, 0.5, margin),
        ];
    }
    const digits = m.digits.slice(-WINDOW);
    return RULES[mode].map(r =>
        reading({ symbol: m.symbol, contract_type: r.contract_type, barrier: r.barrier, duration: 1, label: r.label }, digits.filter(r.wins).length, digits.length, r.p, margin)
    );
};

const strongest = (list: Reading[]) => list.reduce<Reading | null>((best, r) => (!best || r.score > best.score ? r : best), null);
const closest = (list: Reading[]) => list.reduce<Reading | null>((best, r) => (!best || r.pct - r.need > best.pct - best.need ? r : best), null);

/**
 * Scans every market. `pick` is what to trade now (null: nothing qualifies). The market in use is kept unless another
 * one is clearly stronger, so the market only changes because a scan found something better, never just after a loss.
 */
export const scan = (mode: Mode, markets: Market[], margin: number, current?: string) => {
    const modes = mode === 'signal' ? (['evenodd', 'overunder', 'differs', 'risefall'] as const) : [mode];
    const perMarket = markets
        .filter(m => m.digits.length >= WINDOW && m.prices.length > WINDOW)
        .map(m => modes.flatMap(x => readingsFor(x, m, margin)));
    const board = perMarket.map(list => strongest(list.filter(r => r.ready)) ?? closest(list)!);
    const best = strongest(board.filter(r => r.ready));
    const here = board.find(r => r.ready && r.symbol === current);
    const pick = here && best && best.score - here.score < 0.5 ? here : best;
    return { board, pick, closest: closest(board) };
};
