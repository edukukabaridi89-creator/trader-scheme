import fs from 'fs';
import path from 'path';
import { readRisk, riskProblem, writeRisk } from '../bot-risk';
import { breaksStopLoss, limitHit } from '../limit-popup';
import { buildPowerPalXml } from '../power-pal';

jest.mock('@/external/bot-skeleton', () => ({ observer: {} }));
jest.mock('@/hooks/useStore', () => ({ useStore: () => ({}) }));

const files = ['free-bots', 'premium-bots'].flatMap(dir => {
    const folder = path.join(__dirname, '../../pages', dir, 'bots');
    return fs.readdirSync(folder).map(f => [f, fs.readFileSync(path.join(folder, f), 'utf8')]);
});
const pals = (['over', 'under', 'switcher'] as const).map(k => [`power-pal-${k}`, buildPowerPalXml(k)]);

describe('every bot has stake, martingale, target profit and stop loss', () => {
    it.each([...files, ...pals])('%s', (_name, xml) => {
        const doc = new DOMParser().parseFromString(xml, 'text/xml');
        expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
        expect(riskProblem(readRisk(xml))).toBe('');
        const next = { stake: 3, martingale: 2.5, takeProfit: 7, stopLoss: 9 };
        expect(readRisk(writeRisk(xml, next))).toEqual(next);
    });
});

it('detects when a limit is reached', () => {
    const limits = { takeProfit: 0.5, stopLoss: 2 };
    expect(limitHit(0.49, limits)).toBeNull();
    expect(limitHit(0.1 + 0.4, limits)?.kind).toBe('profit');
    expect(limitHit(-2, limits)?.kind).toBe('loss');
});

it('refuses a stake that would go past the stop loss', () => {
    expect(breaksStopLoss(-29.82, 75.03, 30)).toBe(true);
    expect(breaksStopLoss(-15, 15, 30)).toBe(false);
    expect(breaksStopLoss(-15, 15.01, 30)).toBe(true);
});
