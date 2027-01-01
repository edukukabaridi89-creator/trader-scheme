// @ts-nocheck
import React, { useState } from 'react';
import { BotSetup } from '@/nexus/bot-setup';
import { openXmlInBotBuilder } from '@/nexus/open-bot';
import { PREMIUM_BADGE, PREMIUM_NOTICE } from '@/nexus/config';
import { Panel } from '@/nexus/ui';
import { PREMIUM_BOTS } from './bots';

export const PremiumBots = () => {
    const [opening, setOpening] = useState<number | null>(null);
    const [setup, setSetup] = useState<{ title: string; xml: string } | null>(null);
    const open = async b => {
        setOpening(b.n);
        setSetup({ title: b.title, xml: (await b.load()).default });
        setOpening(null);
    };
    const load = async (xml: string) => {
        const { title } = setup;
        setSetup(null);
        await openXmlInBotBuilder(xml, title);
    };
    return (
        <>
            {setup && <BotSetup title={setup.title} xml={setup.xml} onCancel={() => setSetup(null)} onOpen={load} />}
            <div className='nx-premium-note'><b>{PREMIUM_BADGE}</b><span>{PREMIUM_NOTICE}</span></div>
            <div className='nx-grid nx-grid--bots'>
                {PREMIUM_BOTS.map(b => (
                    <Panel key={b.n} className='nx-bot nx-bot--premium'>
                        <div className='nx-bot__banner'>
                            <img src={`/bots/premium-${b.n}.webp`} alt='' loading='lazy' width='640' height='400' />
                            <span className='nx-bot__chip nx-bot__chip--gold'>PREMIUM</span>
                        </div>
                        <div className='nx-bot__body'>
                            <span className='nx-bot__open nx-bot__open--gold'>{PREMIUM_BADGE}</span>
                            <h4>{b.title}</h4>
                            <p className='nx-muted nx-bot__about'>{b.about}</p>
                            <div className='nx-tags'>{b.tags.map(t => <span key={t} className='nx-tag nx-tag--alt'>{t}</span>)}</div>
                        </div>
                        <button className='nx-btn nx-bot__btn nx-bot__btn--gold' disabled={opening !== null} onClick={() => open(b)}>{opening === b.n ? 'Opening…' : 'Open Bot'}</button>
                    </Panel>
                ))}
            </div>
            <p className='nx-muted nx-note'>Premium bots are offered free for a limited time. Stake, market, take profit and stop loss can all be changed once a bot is open. Every bot can lose money; test on a demo account first.</p>
        </>
    );
};
