import React, { useState } from 'react';
import { readRisk, riskProblem, writeRisk, type Risk } from './bot-risk';
import './bot-setup.scss';

const FIELDS: { key: keyof Risk; label: string; step: string }[] = [
    { key: 'stake', label: 'Stake', step: '0.01' },
    { key: 'martingale', label: 'Martingale (x after a loss)', step: '0.1' },
    { key: 'takeProfit', label: 'Target profit', step: '0.5' },
    { key: 'stopLoss', label: 'Stop loss', step: '0.5' },
];

type Props = { title: string; xml: string; onCancel: () => void; onOpen: (xml: string) => void };

/** Asks for stake, martingale, target profit and stop loss before a bot opens in Bot Builder. */
export const BotSetup = ({ title, xml, onCancel, onOpen }: Props) => {
    const [values, setValues] = useState<Record<keyof Risk, string>>(() => {
        const r = readRisk(xml);
        return { stake: `${r.stake}`, martingale: `${r.martingale}`, takeProfit: `${r.takeProfit}`, stopLoss: `${r.stopLoss}` };
    });
    const risk: Risk = {
        stake: Number(values.stake),
        martingale: Number(values.martingale),
        takeProfit: Number(values.takeProfit),
        stopLoss: Number(values.stopLoss),
    };
    const problem = riskProblem(risk);

    return (
        <div className='pt-modal' role='dialog' aria-modal='true' aria-label={title}>
            <form
                className='pt-card'
                onSubmit={e => {
                    e.preventDefault();
                    if (!problem) onOpen(writeRisk(xml, risk));
                }}
            >
                <h3>{title}</h3>
                <div className='pt-fields'>
                    {FIELDS.map(f => (
                        <label key={f.key}>
                            <span>{f.label}</span>
                            <input
                                type='number'
                                inputMode='decimal'
                                step={f.step}
                                min='0'
                                value={values[f.key]}
                                onChange={e => setValues({ ...values, [f.key]: e.target.value })}
                            />
                        </label>
                    ))}
                </div>
                {problem && <p className='pt-error'>{problem}</p>}
                <div className='pt-actions'>
                    <button type='button' className='pt-btn pt-btn--ghost' onClick={onCancel}>
                        Cancel
                    </button>
                    <button type='submit' className='pt-btn' disabled={!!problem}>
                        Open bot
                    </button>
                </div>
            </form>
        </div>
    );
};
