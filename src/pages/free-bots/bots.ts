import { buildPowerPalXml, type PalKind } from '@/nexus/power-pal';
import { openXmlInBotBuilder } from '@/nexus/open-bot';

/** Tier by power index (structure only: strategy depth, stake scaling, digit statistics; not a profit forecast). */
const TIERS = [
    { min: 75, name: 'SURGE', c1: '#ff8a4c', c2: '#e6702f' },
    { min: 55, name: 'CURRENT', c1: '#86d9a8', c2: '#34d399' },
    { min: 38, name: 'RIPPLE', c1: '#8fb8ff', c2: '#0e9fc0' },
    { min: 0, name: 'DRIP', c1: '#7fd0ff', c2: '#0e9fc0' },
];

/**
 * The bot files are large, so they load only when a bot is opened. Type and power were worked out from each file
 * once (power = strategy depth + stake-scaling + digit-statistics logic, 0-100); update them if you edit a bot.
 */
const palXml = async (kind: PalKind) => ({ default: buildPowerPalXml(kind) });

const SOURCES = [
    { img: 'pal-over', title: 'Scheme Pal Over', about: 'Before each trade it checks Over 0, Over 1 and Over 2 on recent ticks and buys the one running furthest above its normal rate. After a loss it recovers with Even or Odd until a win.', types: ['Over', 'Even', 'Odd'], power: 82, load: () => palXml('over') },
    { img: 'pal-under', title: 'Scheme Pal Under', about: 'Before each trade it checks Under 9, Under 8 and Under 7 on recent ticks and buys the one running furthest above its normal rate. After a loss it recovers with Even or Odd until a win.', types: ['Under', 'Even', 'Odd'], power: 82, load: () => palXml('under') },
    { img: 'pal-switcher', title: 'Scheme Pal Switcher', about: 'Picks by itself between Over 0, 1, 2, Under 9, 8, 7 and Differs, whichever stands out most on recent ticks. After a loss it recovers with Even or Odd until a win.', types: ['Over', 'Under', 'Differs', 'Even', 'Odd'], power: 96, load: () => palXml('switcher') },
    { img: 'free-1', title: 'Bank Hunter', about: 'Over bot that scales its stake as it trades. Open it to see and tweak the rules.', types: ['Over'], power: 35, load: () => import('./bots/dollar-hunter.xml') },
    { img: 'free-2', title: 'Tick Vault', about: 'Over bot built around last-digit statistics. Open it to see and tweak the rules.', types: ['Over'], power: 35, load: () => import('./bots/nexus.xml') },
    { img: 'free-3', title: 'Over 2 Mint', about: 'Over bot with stake scaling and digit-statistics logic. Open it to see and tweak the rules.', types: ['Over'], power: 99, load: () => import('./bots/over-2.xml') },
    { img: 'free-4', title: 'Under 8 Teller (recovery Under 5)', about: 'Trades Under 8 and, after a loss, recovers with Under 5 until it wins.', types: ['Under'], power: 46, load: () => import('./bots/under-8-pro.xml') },
    // Smart bots: they change what they trade while running (need the Switch trade / Purchase any / Digit chance blocks)
    { img: 'free-5', title: 'Even, rescue with Odd', about: 'Trades Even. After a loss it switches to Odd until a win, then goes back to Even. Stake grows after losses and resets on a win.', types: ['Even'], power: 58, load: () => import('./bots/even-recover-odd.xml') },
    { img: 'free-6', title: 'Over 3 Rescue (Even or Odd by probability)', about: 'Trades Over 3. After a loss it looks at recent ticks and recovers with Even or Odd, whichever has been appearing more.', types: ['Over'], power: 72, load: () => import('./bots/over-3-smart-recovery.xml') },
    { img: 'free-7', title: 'Cash Picker (Even / Odd)', about: 'Before every trade it checks the last 100 ticks and buys Even or Odd, whichever has appeared more often.', types: ['Even'], power: 62, load: () => import('./bots/probability-picker.xml') },
    { img: 'free-8', title: 'Volatility Shuffle (changes volatility on loss)', about: 'Trades Even and recovers with Odd. After a loss it also moves to the next volatility in its list, cycling round.', types: ['Even'], power: 78, load: () => import('./bots/volatility-hopper.xml') },
    { img: 'free-9', title: 'Under 7, rescue Over / Under 4 by probability', about: 'Trades Under 7. After a loss it recovers with Over 4 or Under 4, whichever has appeared more in recent ticks.', types: ['Under'], power: 74, load: () => import('./bots/under-7-over-under.xml') },
    { img: 'free-10', title: 'Cash Adaptive (picks, recovers and hops)', about: 'Picks Even or Odd by recent frequency, recovers with Over/Under by probability, and changes volatility after repeated losses.', types: ['Even'], power: 92, load: () => import('./bots/apex-adaptive.xml') },
];

export const FREE_BOTS = SOURCES.map((s, i) => ({ n: i + 1, ...s, tier: TIERS.find(t => s.power >= t.min)! }));
export type FreeBot = (typeof FREE_BOTS)[number];

