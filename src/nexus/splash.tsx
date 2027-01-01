// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { APP_NAME, TAGLINE } from './config';

import { applyTheme } from './theme';
import { mountWelcome } from './welcome';
import { mountEntryGate } from './entry-gate';
import { mountRisk } from './risk-disclaimer';
import { hub } from './ticks-hub';
import './nexus.scss';

/** [x, body top, body bottom, up candle (1) or down (0)] on a 1920 x 1080 canvas. */
const CANDLES = [
    [57,380,444,0],[107,439,588,1],[156,498,732,1],[206,557,636,0],[256,617,780,1],[305,404,652,1],[355,463,556,0],[405,522,700,1],[454,581,844,1],[504,641,748,0],
    [553,428,620,1],[603,487,764,1],[653,546,668,0],[702,605,812,1],[752,393,684,1],[801,452,590,0],[851,511,732,1],[901,570,636,1],[950,629,780,0],[1000,417,652,1],
    [1050,475,556,1],[1099,534,700,0],[1149,594,844,1],[1198,381,470,1],[1248,440,620,0],[1297,500,764,1],[1347,558,668,1],[1397,618,812,0],[1446,406,684,1],[1496,465,588,1],
    [1545,524,732,0],[1595,583,876,1],[1645,642,780,1],[1694,430,652,0],[1744,489,556,1],[1793,548,700,1],[1843,607,844,0],[1893,394,476,1],
];

export const Splash = ({ onDone }: { onDone: () => void }) => {
    const [out, setOut] = useState(false);
    const [, tick] = useState(0);
    const t0 = useRef(Date.now());
    useEffect(() => {
        // pre-warm the market feed, then leave when ready (never before 2.8s, never after 6s)
        hub.watch(['R_100']);
        const poll = setInterval(() => {
            tick(x => x + 1);
            const el = Date.now() - t0.current;
            const ready = hub.status === 'Live' && !!(window as any).Blockly?.derivWorkspace;
            if (el >= 2800 && (ready || el >= 6000)) setOut(true);
        }, 250);
        return () => clearInterval(poll);
    }, []);
    useEffect(() => {
        if (!out) return;
        const t = setTimeout(onDone, 700);
        return () => clearTimeout(t);
    }, [out]);

    const engine = !!(window as any).Blockly?.derivWorkspace;
    const pct = out ? 100 : Math.min(95, ((Date.now() - t0.current) / 2800) * 70 + (hub.status === 'Live' ? 10 : 0) + (engine ? 15 : 0));
    return (
        <div className={`ts-splash ${out ? 'is-out' : ''}`} role='status'>
            <svg viewBox='0 0 1920 1080' preserveAspectRatio='xMidYMid slice' aria-hidden='true'>
                {CANDLES.map(([x, top, bottom, up]) => (
                    <g key={x} className={up ? 'up' : 'down'}>
                        <rect className='wick' x={x - 1} y={top - 42} width='2.4' height={bottom - top + 84} />
                        <rect className='body' x={x - 9.5} y={top} width='19' height={bottom - top} rx='3' />
                    </g>
                ))}
                <path d='M0 652C60 615 130 592 220 592C390 592 530 666 660 666C880 666 1060 430 1320 430C1520 430 1730 525 1920 620' />
            </svg>
            <div className='ts-splash__card'>
                <h1>{APP_NAME}</h1>
                <p>{TAGLINE}</p>
                <div className='ts-splash__dots'><i /><i /><i /></div>
                <b>Initializing D-Bot...</b>
                <div className='ts-splash__bar'><i style={{ width: `${pct}%` }} /></div>
                <div className='ts-splash__foot'><span>Preparing workspace</span><span>Please wait</span></div>
            </div>
        </div>
    );
};

/** Shown the moment the site opens, in its own React root so it appears before the app finishes loading. */
export const mountSplash = () => {
    applyTheme(); // theme colours first, so the splash draws in them
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = ReactDOM.createRoot(el);
    root.render(<Splash onDone={() => (root.unmount(), el.remove(), mountRisk(), mountEntryGate(mountWelcome))} />);
};
