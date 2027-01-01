import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { runInAction } from 'mobx';
import { ai, startAiRun, stopAi } from './ai-engine';
import { MODES, WINDOW, type Mode } from './ai-logic';
import { riskProblem, type Risk } from './bot-risk';
import { symbolName } from './config';
import { speedState } from './speed';
import { hub } from './ticks-hub';
import './bot-setup.scss';

const FIELDS: { key: keyof Risk; label: string }[] = [
    { key: 'stake', label: 'Stake' },
    { key: 'martingale', label: 'Martingale (x after a loss)' },
    { key: 'takeProfit', label: 'Target profit' },
    { key: 'stopLoss', label: 'Stop loss' },
];

/** Every market side by side: what the scanner sees right now. */
const Matrix = observer(() => (
    <div className='pt-matrix' aria-label='Market scan'>
        <span className='pt-sweep' key={ai.scans} />
        {ai.board.map(r => (
            <div key={r.symbol} className={`pt-cell${r.ready ? ' is-ready' : ''}${r.symbol === ai.trading ? ' is-trading' : ''}`}>
                <small>{symbolName(r.symbol).replace('Volatility ', 'V').replace(' Index', '')}</small>
                <b>{r.pct.toFixed(0)}%</b>
                <span>
                    {r.label} · {r.need}%
                </span>
                <i style={{ width: `${Math.min(100, (r.pct / r.need) * 100)}%` }} />
            </div>
        ))}
    </div>
));

/** Pop-up opened by the AI button: pick a trade type, set the limits, start. */
export const AiScanner = observer(({ onClose }: { onClose: () => void }) => {
    const [margin, setMargin] = useState('8');
    const [turbo, setTurbo] = useState(speedState.mode === 'TURBO');
    const [mode, setMode] = useState<Mode | null>(null);
    const [values, setValues] = useState({ stake: '1', martingale: '2', takeProfit: '5', stopLoss: '20' });
    const risk: Risk = { stake: Number(values.stake), martingale: Number(values.martingale), takeProfit: Number(values.takeProfit), stopLoss: Number(values.stopLoss) };
    const problem = riskProblem(risk);
    const chosen = MODES.find(m => m.id === mode);

    React.useEffect(() => {
        hub.watchAll(); // start loading ticks as soon as the pop-up opens
    }, []);

    return (
        <div className='pt-modal' role='dialog' aria-modal='true' aria-label='AI Scanner' onClick={e => e.target === e.currentTarget && onClose()}>
            <div className='pt-card'>
                <button type='button' className='pt-close' aria-label='Close' onClick={onClose}>
                    ×
                </button>
                <h3>AI Scanner</h3>
                {ai.running ? (
                    <>
                        <p>
                            <b>{ai.title}</b>: {ai.status}
                        </p>
                        <Matrix />
                        <dl>
                            <dt>Won / Lost</dt>
                            <dd>
                                {ai.wins} / {ai.losses}
                            </dd>
                            <dt>Session P/L</dt>
                            <dd>{ai.total.toFixed(2)}</dd>
                        </dl>
                        <button type='button' className='pt-btn pt-btn--stop' onClick={() => stopAi()}>
                            Stop
                        </button>
                    </>
                ) : !chosen ? (
                    <>
                        {ai.status && <p>{ai.status}</p>}
                        <div className='pt-modes'>
                            {MODES.map(m => (
                                <button key={m.id} type='button' onClick={() => (setMode(m.id), setMargin(`${m.margin}`))}>
                                    <b>{m.title}</b>
                                    <span>{m.note}</span>
                                </button>
                            ))}
                        </div>
                    </>
                ) : (
                    <form
                        onSubmit={e => {
                            e.preventDefault();
                            if (problem) return;
                            startAiRun(chosen.id, chosen.title, Math.max(0, Number(margin) || 0), risk, turbo);
                        }}
                    >
                        <p>
                            {chosen.title}: scans every volatility (last {WINDOW} ticks), then stays on the one it picks until a trade loses.
                        </p>
                        <div className='pt-fields'>
                            {FIELDS.map(f => (
                                <label key={f.key}>
                                    <span>{f.label}</span>
                                    <input type='number' inputMode='decimal' step='any' min='0' value={values[f.key]} onChange={e => setValues({ ...values, [f.key]: e.target.value })} />
                                </label>
                            ))}
                        </div>
                        <div className='pt-fields'>
                            <label>
                                <span>Enter only when this many % points above normal</span>
                                <input type='number' inputMode='numeric' min='0' max='40' value={margin} onChange={e => setMargin(e.target.value)} />
                            </label>
                        </div>
                        <p>Example: Even is normally 50%, so 8 means it waits for 58% or more.</p>
                        <label className='pt-check'>
                            <input type='checkbox' checked={turbo} onChange={e => setTurbo(e.target.checked)} />
                            <span>Turbo run: buy on every tick while it is winning</span>
                        </label>
                        {problem && <p className='pt-error'>{problem}</p>}
                        <p>These markets are random. Scanning cannot predict the next tick, and you can lose money.</p>
                        <div className='pt-actions'>
                            <button type='button' className='pt-btn pt-btn--ghost' onClick={() => setMode(null)}>
                                Back
                            </button>
                            <button type='submit' className='pt-btn' disabled={!!problem}>
                                Start trading
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
});

/** Small bar shown while the scanner is trading, so it can be stopped from anywhere. */
export const AiStatus = observer(() =>
    ai.running && !ai.open ? (
        <div className='pt-status'>
            <button type='button' className='pt-status__open' onClick={() => runInAction(() => (ai.open = true))}>
                {ai.status} · P/L {ai.total.toFixed(2)}
            </button>
            <button type='button' onClick={() => stopAi()}>
                Stop
            </button>
        </div>
    ) : null
);
