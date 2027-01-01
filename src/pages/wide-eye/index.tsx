// @ts-nocheck
import React, { useState } from 'react';
import { observer } from 'mobx-react-lite';
import { DBOT_TABS } from '@/constants/bot-contents';
import { SYMBOLS, symbolName } from '@/nexus/config';
import { nexus } from '@/nexus/store';
import { hub } from '@/nexus/ticks-hub';
import { DigitCircles, useHub } from '@/nexus/ui';

/** Every volatility side by side. Tapping one selects it for Bot Builder, DCircles and the traders. */
export const WideEye = observer(() => {
    useHub(SYMBOLS.map(m => m.id));
    const [said, setSaid] = useState(null);
    const pick = id => setSaid({ id, inBot: nexus.selectMarket(id) });
    return (
        <>
            <div className='nx-muted'>Tap a volatility to use it in Bot Builder. The same one shows in DCircles. It applies the next time you press Run.</div>
            <div className='nx-eye__note' role='status'>
                <span>
                    {said
                        ? said.inBot ? <><b>{symbolName(said.id)}</b> is set in Bot Builder ✓</> : <><b>{symbolName(said.id)}</b> is selected. Bot Builder has no market block to change yet.</>
                        : <>Selected: <b>{symbolName(nexus.symbol)}</b></>}
                </span>
                <button type='button' className='nx-btn nx-btn--sm' onClick={() => nexus.goTab(DBOT_TABS.BOT_BUILDER)}>Open Bot Builder</button>
            </div>
            <div className='nx-legend'>
                <span><i style={{ background: '#1faa59' }} />Most</span>
                <span><i style={{ background: '#2a7bf6' }} />2nd most</span>
                <span><i style={{ background: '#f5a623' }} />2nd least</span>
                <span><i style={{ background: '#e5484d' }} />Least</span>
            </div>
            <div className='nx-eye'>
                {SYMBOLS.filter(m => !hub.isUnavailable(m.id)).map(({ id, name }) => (
                    <button key={id} type='button' className={`nx-eye__card ${nexus.symbol === id ? 'is-picked' : ''}`} aria-pressed={nexus.symbol === id} onClick={() => pick(id)}>
                        <span className='nx-eye__head'><b>{name}</b><span>{hub.feed(id)?.last ?? '—'}</span></span>
                        <DigitCircles symbol={id} small />
                    </button>
                ))}
            </div>
        </>
    );
});
