import React from 'react';
import { observer } from 'mobx-react-lite';
import { symbolName } from './config';
import { signalRun, stopSignalRun } from './signal-run';

/** Shown on every page while Signals is trading, so Stop is always one tap away. */
export const SignalRunBar = observer(() => {
    if (!signalRun.on) return null;
    return (
        <div className='pt-run' role='status'>
            <span>
                <b>{symbolName(signalRun.symbol)} · {signalRun.label}</b>
                <small>
                    {signalRun.armed ? 'Trading' : `Waiting for digit ${signalRun.trigger}`} · {signalRun.wins}W {signalRun.lost}L · {signalRun.pnl >= 0 ? '+' : ''}{signalRun.pnl.toFixed(2)}
                </small>
            </span>
            <button type='button' onClick={() => stopSignalRun()}>STOP</button>
        </div>
    );
});
