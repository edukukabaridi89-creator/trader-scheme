// @ts-nocheck
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { useStore } from '@/hooks/useStore';
import { SYMBOLS } from './config';
import { dispatch } from './dispatcher';
import { startRunner } from './gate';
import { nexus } from './store';
import { hub } from './ticks-hub';
import { useHub } from './ui';
import './quick-trade.scss';

/** One-screen trader: pick a pair of trade types, set market and stake, tap a digit, buy. Fits an upright phone. */
const GROUPS = [
    { id: 'eo', label: 'Even/Odd', digit: false, sides: [['DIGITEVEN', 'Even'], ['DIGITODD', 'Odd']] },
    { id: 'ou', label: 'Over/Under', digit: true, sides: [['DIGITOVER', 'Over'], ['DIGITUNDER', 'Under']] },
    { id: 'md', label: 'Match/Differ', digit: true, sides: [['DIGITMATCH', 'Matches'], ['DIGITDIFF', 'Differs']] },
    { id: 'rf', label: 'Rise/Fall', digit: false, sides: [['CALL', 'Rise'], ['PUT', 'Fall']] },
];
const MIN_STAKE = 0.35;
const MAX_BULK = 50;

/** Share of the last 1,000 ticks that fell on a side. History only: it says nothing about the next tick. */
const share = (type: string, digit: number, digits: number[], prices: number[]) => {
    if (type === 'CALL' || type === 'PUT') {
        let n = 0;
        for (let i = 1; i < prices.length; i++) if (type === 'CALL' ? prices[i] > prices[i - 1] : prices[i] < prices[i - 1]) n++;
        return prices.length > 1 ? (n / (prices.length - 1)) * 100 : null;
    }
    const test = {
        DIGITEVEN: d => d % 2 === 0, DIGITODD: d => d % 2 === 1,
        DIGITOVER: d => d > digit, DIGITUNDER: d => d < digit,
        DIGITMATCH: d => d === digit, DIGITDIFF: d => d !== digit,
    }[type];
    return digits.length ? (digits.filter(test).length / digits.length) * 100 : null;
};

/** Over 9 and Under 0 can never win, so the broker does not offer them. */
const impossible = (type: string, digit: number) => (type === 'DIGITOVER' && digit > 8) || (type === 'DIGITUNDER' && digit < 1);

const Box = ({ label, value, onChange, min, max, step, integer }: any) => {
    const [text, setText] = useState(String(value));
    useEffect(() => { if (Number(text) !== value) setText(String(value)); }, [value]);
    const fix = (n: number) => {
        const v = Math.min(max, Math.max(min, Number.isFinite(n) ? n : value));
        return integer ? Math.round(v) : Math.round(v * 100) / 100;
    };
    const bump = (dir: number) => { const v = fix(value + dir * step); onChange(v); setText(String(v)); };
    return (
        <div className='qt-box'>
            <span>{label}</span>
            <div>
                <button type='button' onClick={() => bump(-1)} aria-label={`Less ${label}`}>−</button>
                <input
                    inputMode={integer ? 'numeric' : 'decimal'}
                    value={text}
                    aria-label={label}
                    onChange={e => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value && n >= min && n <= max) onChange(fix(n)); }}
                    onBlur={() => { const v = fix(parseFloat(text)); setText(String(v)); onChange(v); }}
                />
                <button type='button' onClick={() => bump(1)} aria-label={`More ${label}`}>+</button>
            </div>
        </div>
    );
};

export const QuickTrade = observer(({ bulk = false }: { bulk?: boolean }) => {
    const { client } = useStore();
    const [groupId, setGroupId] = useState('eo');
    const [stake, setStake] = useState(0.5);
    const [ticks, setTicks] = useState(1);
    const [count, setCount] = useState(5);
    const [digit, setDigit] = useState(5);
    const [status, setStatus] = useState<{ text: string; tone?: string }>({ text: '' });
    const [repeat, setRepeat] = useState<string | null>(null);
    const [lastSide, setLastSide] = useState<string | null>(null);
    const lock = useRef(false);

    const sym = nexus.symbol;
    useHub([sym]);
    const feed = hub.feed(sym);
    const digits = feed?.digits ?? [];
    const prices = feed?.prices ?? [];
    const dist = hub.distribution(sym);
    const last = digits.at(-1);
    const group = GROUPS.find(g => g.id === groupId)!;
    const currency = (client.is_logged_in && client.currency) || 'USD';
    const runs = bulk ? count : 1;
    // 1st and 2nd highest, 2nd lowest and lowest share: green, blue, yellow, red
    const order = dist.map((_, d) => d).sort((a, b) => dist[b] - dist[a] || a - b);
    const rank = (d: number) =>
        !digits.length ? '' : d === order[0] ? 'is-most' : d === order[1] ? 'is-second' : d === order[8] ? 'is-low' : d === order[9] ? 'is-least' : '';

    // same downward cursor as DCircles: it slides above whichever digit the latest tick ended on
    const circles = useRef<HTMLDivElement>(null);
    const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
    useLayoutEffect(() => {
        const place = () => {
            const el = last === undefined ? null : (circles.current?.children[last] as HTMLElement | undefined);
            const next = el ? { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop } : null;
            setCursor(old => (old?.x === next?.x && old?.y === next?.y ? old : next));
        };
        place();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
    });

    const buy = async (type: string) => {
        if (!client.is_logged_in) return setStatus({ text: 'Log in to place trades.', tone: 'bad' });
        setStatus({ text: runs > 1 ? `Buying ${runs} trades…` : 'Buying…' });
        const req = { symbol: nexus.symbol, contract_type: type, stake, duration: ticks, barrier: group.digit ? digit : undefined, source: bulk ? 'bulk' : 'manual' };
        const results = await Promise.all(Array.from({ length: runs }, () => dispatch(req)));
        const done = results.filter(r => !r.error);
        const error = results.find(r => r.error)?.error;
        if (!done.length) return setStatus({ text: error, tone: 'bad' });
        const profit = done.reduce((a, r) => a + (r.profit || 0), 0);
        const won = done.filter(r => r.won).length;
        const head = runs > 1 ? `${won} of ${done.length} won` : won ? 'Won' : 'Lost';
        setStatus({ text: `${head}: ${profit >= 0 ? '+' : ''}${profit.toFixed(2)} ${currency}${error ? ` · ${results.length - done.length} not placed: ${error}` : ''}`, tone: profit >= 0 ? 'good' : 'bad' });
    };
    const tap = (type: string) => {
        if (lock.current) return; // a double tap must not buy twice
        lock.current = true;
        setTimeout(() => (lock.current = false), 700);
        setLastSide(type);
        buy(type);
    };

    // auto-repeat (bulk only) re-buys the last side tapped; any change of settings market aside stops it
    const fire = useRef(buy);
    fire.current = buy;
    useEffect(() => (repeat ? startRunner(() => nexus.symbol, () => fire.current(repeat)) : undefined), [repeat]);
    useEffect(() => { setRepeat(null); setLastSide(null); setStatus({ text: '' }); }, [groupId]);

    const lastLabel = group.sides.find(s => s[0] === lastSide)?.[1];

    return (
        <div className='qt'>
            <div className='qt-groups' role='tablist' aria-label='Trade type'>
                {GROUPS.map(g => (
                    <button key={g.id} role='tab' aria-selected={g.id === groupId} className={g.id === groupId ? 'on' : ''} onClick={() => setGroupId(g.id)}>{g.label}</button>
                ))}
            </div>
            <select className='qt-market' value={sym} onChange={e => nexus.setSymbol(e.target.value)} aria-label='Volatility index'>
                {SYMBOLS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className={`qt-row ${bulk ? 'qt-row--3' : ''}`}>
                <Box label={`Stake (${currency})`} value={stake} onChange={setStake} min={MIN_STAKE} max={50000} step={0.5} />
                <Box label='Ticks' value={ticks} onChange={setTicks} min={1} max={10} step={1} integer />
                {bulk && <Box label='Trades' value={count} onChange={setCount} min={1} max={MAX_BULK} step={1} integer />}
            </div>

            <div className='qt-price'>
                <b>{feed?.last ?? '—'}</b>
                <span>{hub.isUnavailable(sym) ? 'Market unavailable' : digits.length ? `last ${digits.length} ticks` : hub.status}</span>
            </div>

            {groupId !== 'rf' ? (
                <>
                    <div className='qt-circles' ref={circles}>
                        {dist.map((p, d) => (
                            <button
                                key={d}
                                type='button'
                                className={`qt-circle ${rank(d)} ${d === last ? 'is-last' : ''} ${group.digit && d === digit ? 'is-picked' : ''}`}
                                onClick={() => group.digit && setDigit(d)}
                                aria-label={group.digit ? `Use ${d} as barrier digit` : `Digit ${d}`}
                                aria-pressed={group.digit ? d === digit : undefined}
                            >
                                <b>{d}</b>
                                <small>{digits.length ? p.toFixed(1) : '--'}%</small>
                            </button>
                        ))}
                        {cursor && <span className='qt-cursor' style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }} aria-hidden='true'>▼</span>}
                    </div>
                    <p className='qt-key'>
                        <span className='is-most'>Most</span>
                        <span className='is-second'>2nd most</span>
                        <span className='is-low'>2nd least</span>
                        <span className='is-least'>Least</span>
                    </p>
                    <p className='qt-hint'>{group.digit ? <>Tap a circle to set the barrier digit: <b>{digit}</b></> : `Last digit: ${last ?? '—'}`}</p>
                </>
            ) : (
                <div className='qt-moves' aria-label='Recent price moves'>
                    {prices.slice(-21).slice(1).map((p, i) => {
                        const prev = prices.slice(-21)[i];
                        return <span key={i} className={p > prev ? 'up' : p < prev ? 'down' : ''}>{p > prev ? '▲' : p < prev ? '▼' : '•'}</span>;
                    })}
                </div>
            )}

            <div className='qt-buys'>
                {group.sides.map(([type, label], i) => {
                    const pct = share(type, digit, digits, prices);
                    return (
                        <button key={type} className={`qt-buy ${i ? 'qt-buy--down' : 'qt-buy--up'}`} disabled={(group.digit && impossible(type, digit)) || hub.isUnavailable(sym)} onClick={() => tap(type)}>
                            <span>{label}{group.digit ? ` ${digit}` : ''}{runs > 1 ? ` ×${runs}` : ''}</span>
                            <small>{pct === null ? '--' : pct.toFixed(1)}% of past ticks</small>
                        </button>
                    );
                })}
            </div>
            {bulk && (
                <button className={`qt-repeat ${repeat ? 'on' : ''}`} disabled={!repeat && !lastSide} onClick={() => setRepeat(repeat ? null : lastSide)}>
                    {repeat ? 'Stop auto-repeat' : lastLabel ? `Auto-repeat ${lastLabel}` : 'Auto-repeat (buy once first)'}
                </button>
            )}
            <p className={`qt-status ${status.tone ?? ''}`} role='status'>{status.text || (bulk ? `Total stake ${(stake * runs).toFixed(2)} ${currency}` : client.is_logged_in ? '' : 'Log in to place trades. Prices are live.')}</p>
        </div>
    );
});
