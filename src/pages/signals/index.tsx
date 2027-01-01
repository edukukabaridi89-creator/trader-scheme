// @ts-nocheck
import React from 'react';
import { observer } from 'mobx-react-lite';
import { runInAction } from 'mobx';
import { useStore } from '@/hooks/useStore';
import { DBOT_TABS } from '@/constants/bot-contents';
import { ApiHelpers } from '@/external/bot-skeleton';
import { auto, loadSuggestion } from '@/nexus/auto-engine';
import { SYMBOLS, symbolName } from '@/nexus/config';
import { signalRun, signalSettings, startSignalRun, stopSignalRun } from '@/nexus/signal-run';
import { suggest } from '@/nexus/signals';
import { nexus } from '@/nexus/store';
import { hub } from '@/nexus/ticks-hub';
import { DigitCircles, Field, Num, Panel, useHub } from '@/nexus/ui';

/** Loads the suggestion into Auto Trader: type, barrier and entry digit are filled, just press START AI / RUN NOW. */
const toAutoTrader = s => {
    loadSuggestion(s);
    nexus.goTab(DBOT_TABS.AUTO_TRADER);
};

/** Loads the suggestion into Bot Builder using the app's own Martingale quick-strategy template. */
const toBotBuilder = async s => {
    const qs = nexus.root?.quick_strategy;
    if (!qs || !ApiHelpers?.instance?.contracts_for) return nexus.log('Log in first so the app can load market data, then try again.');
    nexus.goTab(DBOT_TABS.BOT_BUILDER);
    qs.setSelectedStrategy('MARTINGALE');
    const stake = auto.stake;
    await qs.onSubmit({
        symbol: s.symbol,
        tradetype: s.type === 'DIGITEVEN' || s.type === 'DIGITODD' ? 'evenodd' : 'overunder',
        durationtype: 't',
        duration: 1,
        stake,
        profit: +(stake * 10).toFixed(2), // target profit and max loss are just starting values, editable in Bot Builder
        loss: +(stake * 20).toFixed(2),
        size: auto.mg.mult,
        last_digit_prediction: s.barrier,
        type: s.type,
        action: 'EDIT',
    });
    nexus.pullSymbol();
};

const Settings = observer(() => {
    const s = signalSettings;
    const set = (k, v) => runInAction(() => (s[k] = v));
    return (
        <Panel title='Run settings'>
            <fieldset className='nx-run-set' disabled={signalRun.on}>
                <Field label='Stake'><Num min={0.35} step={0.1} value={s.stake} onChange={v => set('stake', v)} /></Field>
                <Field label='Martingale (1 = off)'><Num min={1} step={0.1} value={s.mult} onChange={v => set('mult', v)} /></Field>
                <Field label='Target profit'><Num min={0.5} step={0.5} value={s.takeProfit} onChange={v => set('takeProfit', v)} /></Field>
                <Field label='Stop loss'><Num min={0.5} step={0.5} value={s.stopLoss} onChange={v => set('stopLoss', v)} /></Field>
            </fieldset>
            <label className='nx-check'>
                <input type='checkbox' checked={s.waitAgain} disabled={signalRun.on} onChange={e => set('waitAgain', e.target.checked)} />
                <span>After a loss, wait for the entry point again<small>Off: it keeps buying straight on.</small></span>
            </label>
            <div className='nx-muted'>
                Press RUN on a market. It waits for the entry digit, then trades again and again on that market until your target profit, your stop loss, or STOP. In Turbo the stake stays the same on every tick.
            </div>
            {signalRun.status && <div className='nx-muted' role='status'>{symbolName(signalRun.symbol)}: <b>{signalRun.status}</b></div>}
        </Panel>
    );
});

export const Signals = observer(() => {
    const { client } = useStore();
    const run = s => (client.is_logged_in ? startSignalRun(s) : nexus.log('Log in to place trades.'));
    useHub(SYMBOLS.map(m => m.id));
    const rows = SYMBOLS.filter(m => !hub.isUnavailable(m.id)).map(m => ({ id: m.id, sug: suggest(m.id) }));
    const rank = [...rows].filter(r => r.sug).sort((a, b) => b.sug.z - a.sug.z).map(r => r.id);
    return (
        <>
            <div className='nx-muted'>
                Every volatility with its last-1,000-tick digit circles and the trade type whose winning digits currently stand out the most. Digit frequencies describe the past, they don't guarantee the next result.
            </div>
            <Settings />
            <div className='nx-grid nx-grid--signals'>
                {rows.map(({ id, sug }) => {
                    const pos = rank.indexOf(id);
                    return (
                        <Panel key={id} className='nx-signal'>
                            <div className='nx-signal__head'>
                                <b>{symbolName(id)}</b>
                                {pos >= 0 && pos < 3 && sug.z >= 2 && <span className='nx-pill ok'>★ #{pos + 1} signal</span>}
                            </div>
                            <DigitCircles symbol={id} small trigger={signalRun.on && signalRun.symbol === id ? signalRun.trigger : (sug?.trigger ?? null)} />
                            {sug ? (
                                <div className='nx-signal__tip'>
                                    <span>Suggested: <b>{sug.label}</b> <span className={`nx-pill ${sug.z >= 2 ? 'ok' : ''}`}>{sug.z >= 3 ? 'Strong' : sug.z >= 2 ? 'Moderate' : 'Weak · looks like noise'}</span></span>
                                    <span className='nx-muted'>edge {sug.edge >= 0 ? '+' : ''}{sug.edge.toFixed(1)}% · enter when the cursor lands on <b>{sug.trigger}</b></span>
                                </div>
                            ) : (
                                <div className='nx-muted'>Loading ticks…</div>
                            )}
                            {signalRun.on && signalRun.symbol === id ? (
                                <button className='nx-btn nx-btn--stop' onClick={() => stopSignalRun()}>STOP {signalRun.label}</button>
                            ) : (
                                <button className='nx-btn nx-btn--go' disabled={!sug || signalRun.on} onClick={() => run(sug)}>RUN {sug?.label ?? ''}</button>
                            )}
                            <div className='nx-row'>
                                <button className='nx-btn nx-btn--sm' disabled={!sug} onClick={() => toAutoTrader(sug)}>Load in Auto Trader</button>
                                <button className='nx-btn nx-btn--sm' disabled={!sug} onClick={() => toBotBuilder(sug)}>Open in Bot Builder</button>
                            </div>
                        </Panel>
                    );
                })}
            </div>
        </>
    );
});
