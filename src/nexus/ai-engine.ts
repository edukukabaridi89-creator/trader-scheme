import { observable, runInAction } from 'mobx';
import { scan, WINDOW, type Market, type Mode, type Reading } from './ai-logic';
import type { Risk } from './bot-risk';
import { SYMBOLS, symbolName } from './config';
import { dispatch } from './dispatcher';
import { limitHit, showLimit } from './limit-popup';
import { nexus } from './store';
import { hub } from './ticks-hub';

export const ai = observable({
    open: false,
    running: false,
    status: '',
    total: 0,
    wins: 0,
    losses: 0,
    title: '',
    board: [] as Reading[],
    trading: '', // market of the open trade
    scans: 0,
});

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const cents = (n: number) => Math.round(n * 100) / 100;
let session = 0;

const markets = (): Market[] =>
    SYMBOLS.filter(s => !hub.isUnavailable(s.id)).flatMap(s => {
        const f = hub.feed(s.id);
        return f ? [{ symbol: s.id, digits: f.digits, prices: f.prices }] : [];
    });

/** Writes to the Journal tab, and keeps the same line as the scanner's status. */
const journal = (message: string) => {
    runInAction(() => (ai.status = message));
    nexus.root?.journal?.pushMessage?.(`AI: ${message}`, 'notify', 'journal__text');
};
const describe = (r: Reading) => `${symbolName(r.symbol)} ${r.label} at ${r.pct.toFixed(0)}% (needs ${r.need}%)`;

export const stopAi = (status = 'Stopped') => {
    session++;
    runInAction(() => {
        ai.running = false;
        ai.trading = '';
        ai.status = status;
        nexus.autoOn = false;
    });
};

/** Resolves on the market's next tick (or after 5 s, so a quiet feed can't freeze the run). */
const nextTick = (symbol: string) =>
    new Promise<void>(resolve => {
        const done = () => {
            clearTimeout(timer);
            off();
            resolve();
        };
        const off = hub.onTick(sym => sym === symbol && done());
        const timer = setTimeout(done, 5000);
    });

/**
 * Scans every market and enters only when one qualifies. It then stays on that market and contract, trade after trade,
 * until one loses; after a loss the stake is multiplied and the markets are scanned again. With `turbo`, the winning run
 * buys on every tick without waiting for results (a raised martingale stake is always placed one at a time).
 */
export const startAiRun = async (mode: Mode, title: string, margin: number, risk: Risk, turbo = false) => {
    if (ai.running) return;
    const mine = ++session;
    runInAction(() => {
        Object.assign(ai, { running: true, status: 'Reading the markets…', total: 0, wins: 0, losses: 0, title, board: [], trading: '', scans: 0 });
        nexus.autoOn = true;
    });
    hub.watchAll();
    nexus.root?.run_panel?.setActiveTabIndex?.(1); // Transactions

    let stake = risk.stake;
    let market: string | undefined;
    let atRisk = 0; // stakes of trades still waiting for their result
    const alive = () => mine === session;
    const look = () => {
        const result = scan(mode, markets(), margin, market);
        runInAction(() => {
            ai.board = result.board;
            ai.scans++;
        });
        return result;
    };
    const finish = (kind: 'profit' | 'loss') => {
        const total = ai.total;
        journal(`${kind === 'profit' ? 'Target profit' : 'Stop loss'} hit. Session ${total.toFixed(2)}. Stopped.`);
        stopAi(kind === 'profit' ? 'Target profit hit' : 'Stop loss hit');
        showLimit({ kind, total, limit: kind === 'profit' ? risk.takeProfit : risk.stopLoss, bot: `AI Scanner (${title})`, currency: nexus.root?.client?.currency || 'USD' });
    };

    /** One run on one market: ends at the first loss, a limit, an error or Stop. Returns the losing stake, if any. */
    const ride = async (pick: Reading) => {
        let lostStake = 0;
        const open = new Set<Promise<void>>();
        const buy = (amount: number) => {
            atRisk = cents(atRisk + amount);
            const trade = dispatch({ symbol: pick.symbol, contract_type: pick.contract_type, barrier: pick.barrier, duration: pick.duration, stake: amount, source: 'ai' }).then(r => {
                atRisk = cents(atRisk - amount);
                if (r.error) {
                    if (alive()) {
                        journal(r.error);
                        stopAi(r.error);
                    }
                    return;
                }
                const profit = r.profit ?? 0;
                runInAction(() => {
                    ai.total = cents(ai.total + profit);
                    if (r.won) ai.wins++;
                    else ai.losses++;
                });
                if (!r.won) lostStake = Math.max(lostStake, amount);
                // a recovery that wins goes straight back to the starting stake
                else if (amount === stake) stake = risk.stake;
                if (!alive()) return;
                journal(
                    `${r.won ? 'Won' : 'Lost'} ${Math.abs(profit).toFixed(2)}. Session ${ai.total.toFixed(2)}. ` +
                        (lostStake ? 'Run over, scanning again.' : `Staying on ${symbolName(pick.symbol)} ${pick.label}.`)
                );
                const hit = limitHit(ai.total, risk);
                if (hit) finish(hit.kind);
            });
            open.add(trade);
            trade.finally(() => open.delete(trade));
            return trade;
        };

        while (alive() && !lostStake) {
            // never place a stake that could carry the session past the stop loss
            if (cents(ai.total - atRisk - stake) < -risk.stopLoss) {
                await Promise.all(open);
                if (alive() && !lostStake) finish('loss');
                break;
            }
            if (turbo && stake === risk.stake) {
                buy(stake);
                await nextTick(pick.symbol);
            } else {
                await buy(stake);
            }
        }
        await Promise.all(open); // let every open trade settle before deciding the next stake
        return lostStake;
    };

    let empty = 0;
    let noted = 0;
    while (alive()) {
        const { board, pick, closest } = look();
        if (!board.length) {
            if (++empty > 40) return stopAi('Market ticks did not load. Check your connection and try again.');
            await sleep(750);
            continue;
        }
        if (!pick) {
            if (Date.now() - noted > 4000) {
                noted = Date.now();
                journal(`Scanned ${board.length} markets (last ${WINDOW} ticks). Closest: ${describe(closest!)}. Not trading yet.`);
            }
            await sleep(750);
            continue;
        }
        const moved = market && market !== pick.symbol ? `Moving from ${symbolName(market)} after the scan. ` : '';
        market = pick.symbol;
        runInAction(() => (ai.trading = pick.symbol));
        journal(`${moved}Entering ${describe(pick)}, stake ${stake.toFixed(2)}. Staying until a loss.`);

        const watching = setInterval(() => alive() && look(), 750); // the scan goes on while it trades
        const lost = await ride(pick);
        clearInterval(watching);
        if (!alive()) return;
        runInAction(() => (ai.trading = ''));
        stake = cents(lost * risk.martingale);
        journal(`Loss on ${symbolName(pick.symbol)}. Next stake ${stake.toFixed(2)}. Scanning all markets.`);
        if (cents(ai.total - stake) < -risk.stopLoss) return finish('loss');
        await sleep(1000);
    }
};
