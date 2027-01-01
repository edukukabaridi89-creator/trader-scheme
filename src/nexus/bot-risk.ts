/** The four settings every bot has. In the XML they are the first blocks of "Run once at start". */
export type Risk = { stake: number; martingale: number; takeProfit: number; stopLoss: number };

const NAMES: Record<keyof Risk, string[]> = {
    stake: ['Stake', 'Initial Stake'],
    martingale: ['Martingale'],
    takeProfit: ['Take Profit'],
    stopLoss: ['Stop Loss'],
};

const numberOf = (name: string) => new RegExp(`(>${name}</field>\\s*<value name="VALUE">\\s*<block type="math_number"[^>]*>\\s*<field name="NUM">)([^<]*)`);

export const readRisk = (xml: string): Risk =>
    Object.fromEntries(Object.entries(NAMES).map(([key, [name]]) => [key, Number(xml.match(numberOf(name))?.[2] ?? NaN)])) as Risk;

export const writeRisk = (xml: string, risk: Risk): string =>
    (Object.keys(NAMES) as (keyof Risk)[]).reduce(
        (out, key) => NAMES[key].reduce((acc, name) => acc.replace(numberOf(name), (_m, head) => `${head}${risk[key]}`), out),
        xml
    );

/** Text for the first thing wrong with the settings, or '' when they are fine. */
export const riskProblem = (r: Risk): string => {
    if (!(r.stake >= 0.35)) return 'Stake must be at least 0.35.';
    if (!(r.martingale >= 1)) return 'Martingale must be 1 or more (1 keeps the stake the same).';
    if (!(r.takeProfit > 0)) return 'Take profit must be more than 0.';
    if (!(r.stopLoss > 0)) return 'Stop loss must be more than 0.';
    return '';
};
