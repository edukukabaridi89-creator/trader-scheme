import React, { useEffect, useRef, useState } from 'react';
import { observer as bus } from '@/external/bot-skeleton';
import { useStore } from '@/hooks/useStore';
import './bot-setup.scss';

type Limits = { takeProfit: number; stopLoss: number };
export type Hit = { kind: 'profit' | 'loss'; total: number; limit: number };

const PROFIT_VAR = /^(take profit|.*:profitThreshold)$/i;
const LOSS_VAR = /^(stop loss|.*:lossThreshold)$/i;

/** Target profit / stop loss as set in the bot that is on the Bot Builder canvas. 0 = not set. */
export const workspaceLimits = (workspace: any): Limits => {
    const limits = { takeProfit: 0, stopLoss: 0 };
    workspace?.getAllBlocks?.().forEach((block: any) => {
        if (block.type !== 'variables_set') return;
        const name: string = block.getField('VAR')?.getText() ?? '';
        const value = Math.abs(Number(block.getInputTargetBlock('VALUE')?.getFieldValue('NUM')));
        if (!value) return;
        if (PROFIT_VAR.test(name)) limits.takeProfit = value;
        if (LOSS_VAR.test(name)) limits.stopLoss = value;
    });
    return limits;
};

export const limitHit = (total: number, { takeProfit, stopLoss }: Limits): Hit | null => {
    const t = Math.round(total * 100) / 100;
    if (takeProfit && t >= takeProfit) return { kind: 'profit', total: t, limit: takeProfit };
    if (stopLoss && t <= -stopLoss) return { kind: 'loss', total: t, limit: stopLoss };
    return null;
};

export type Notice = Hit & { bot: string; currency: string; blocked?: number };
let open: ((n: Notice) => void) | null = null;
/** Lets other traders on the site (AI Scanner, Auto Trader) use the same pop-up. */
export const showLimit = (notice: Notice) => open?.(notice);

/** True when losing this stake would take the session past the stop loss. */
export const breaksStopLoss = (total: number, stake: number, stopLoss: number) => !!stopLoss && Math.round((total - stake) * 100) / 100 < -stopLoss;

/** Adds up the profit of a bot run, stops the bot at its limits and says so. */
export const LimitPopup = () => {
    const root: any = useStore();
    const [hit, setHit] = useState<Notice | null>(null);
    const session = useRef({ total: 0, seen: new Set<number>(), done: false, running: false });
    const running = !!root?.run_panel?.is_running;

    useEffect(() => {
        if (running && !session.current.running) {
            session.current = { total: 0, seen: new Set(), done: false, running: true };
            setHit(null);
        }
        session.current.running = running;
    }, [running]);

    useEffect(() => {
        open = setHit;
        return () => {
            open = null;
        };
    }, []);

    useEffect(() => {
        const onContract = (c: any) => {
            const s = session.current;
            if (!root?.run_panel?.is_running || s.done || !c?.is_sold || s.seen.has(c.contract_id)) return;
            s.seen.add(c.contract_id);
            s.total += Number(c.profit) || 0;
            const result = limitHit(s.total, workspaceLimits((window as any).Blockly?.derivWorkspace));
            if (!result) return;
            s.done = true;
            const bot = (window as any).Blockly?.derivWorkspace?.current_strategy_name || 'Your bot';
            setHit({ ...result, bot, currency: c.currency || 'USD' });
            root.run_panel.onStopButtonClick?.();
        };
        bus.register('bot.contract', onContract);
        // asked by the bot engine before every purchase
        (window as any).__nexusLossGuard = (stake: number, atRisk = 0) => {
            const s = session.current;
            if (!root?.run_panel?.is_running) return false;
            const workspace = (window as any).Blockly?.derivWorkspace;
            const { stopLoss } = workspaceLimits(workspace);
            if (!breaksStopLoss(s.total, stake + atRisk, stopLoss)) return false;
            if (!s.done) {
                s.done = true;
                const currency = root.client?.currency || 'USD';
                setHit({ kind: 'loss', total: Math.round(s.total * 100) / 100, limit: stopLoss, bot: workspace?.current_strategy_name || 'Your bot', currency, blocked: stake });
                setTimeout(() => root.run_panel.onStopButtonClick?.(), 0);
            }
            return true;
        };
        return () => {
            bus.unregister('bot.contract', onContract);
            delete (window as any).__nexusLossGuard;
        };
    }, [root]);

    if (!hit) return null;
    const win = hit.kind === 'profit';
    const title = win ? 'Target profit hit' : 'Stop loss hit';
    return (
        <div className='pt-modal' role='alertdialog' aria-modal='true' aria-label={title}>
            <div className={`pt-card pt-card--hit${win ? '' : ' pt-card--loss'}`}>
                <div className='pt-icon' aria-hidden='true'>
                    {win ? '🎯' : '🛑'}
                </div>
                <h3>{title}</h3>
                <p>
                    {hit.blocked
                        ? `${hit.bot} stopped before placing a ${hit.blocked.toFixed(2)} ${hit.currency} trade that could have taken you past your stop loss.`
                        : `${hit.bot} stopped automatically after reaching your session limit.`}
                </p>
                <dl>
                    <dt>Session P/L</dt>
                    <dd>
                        {hit.total > 0 ? '+' : ''}
                        {hit.total.toFixed(2)} {hit.currency}
                    </dd>
                    <dt>{win ? 'Target profit' : 'Stop loss'}</dt>
                    <dd>
                        {hit.limit.toFixed(2)} {hit.currency}
                    </dd>
                </dl>
                <button type='button' className='pt-btn' onClick={() => setHit(null)}>
                    Got it
                </button>
            </div>
        </div>
    );
};
