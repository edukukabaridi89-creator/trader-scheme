// @ts-nocheck
import React, { useState } from 'react';
import { BotSetup } from '@/nexus/bot-setup';
import { openXmlInBotBuilder } from '@/nexus/open-bot';
import { Panel } from '@/nexus/ui';
import { FREE_BOTS, openBot } from './bots';

export const FreeBots = () => {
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
            <div className='nx-grid nx-grid--bots'>
                {FREE_BOTS.map(b => (
                    <Panel key={b.n} className='nx-bot'>
                        <div className='nx-bot__banner'>
                            <img src={`/bots/${b.img}.webp`} alt='' loading='lazy' width='640' height='400' />
                            <span className='nx-bot__chip'>#{String(b.n).padStart(2, '0')} · {b.types.join(' / ').toUpperCase()}</span>
                        </div>
                        <div className='nx-bot__body'>
                            <span className='nx-bot__open'>OPEN ACCESS</span>
                            <h4>{b.title}</h4>
                            <p className='nx-muted nx-bot__about'>{b.about}</p>
                            <div className='nx-tags'>
                                {b.types.map(t => <span key={t} className='nx-tag nx-tag--alt'>{t}</span>)}
                            </div>
                            <span className='nx-tier' style={{ color: b.tier.c1 }}>{b.tier.name} · power {b.power}</span>
                            <div className='nx-pbar' style={{ '--accent': b.tier.c1 }}><i style={{ width: `${b.power}%` }} /></div>
                        </div>
                        <button className='nx-btn nx-bot__btn' style={{ background: `linear-gradient(135deg, ${b.tier.c1}, ${b.tier.c2})`, color: '#0b1230' }} disabled={opening !== null} onClick={() => open(b)}>{opening === b.n ? 'Opening…' : 'Open Bot'}</button>
                    </Panel>
                ))}
            </div>
            <p className='nx-muted nx-note'>Power index reflects strategy depth, stake-scaling and digit-statistics logic in each bot, not expected profit. Stake, market and limits can all be changed once the bot is open. Every bot can lose money; test on a demo account first.</p>
        </>
    );
};
