/**
 * Bots and the trade pages build their orders slightly differently. Followers get one clean form of both:
 * no empty fields, the barrier as text, no `selected_tick` on digit trades, and the stake in whole cents (a martingale
 * such as 0.35 x 2.1 can otherwise carry more decimals than the API accepts).
 */
export const copyParameters = (parameters: Record<string, unknown>, currency: string) => {
    const out: Record<string, unknown> = Object.fromEntries(Object.entries(parameters).filter(([, v]) => v !== undefined && v !== null && v !== ''));
    if (String(out.contract_type).startsWith('DIGIT')) delete out.selected_tick;
    if (out.barrier !== undefined) out.barrier = String(out.barrier);
    const decimals = ['USD', 'AUD', 'EUR', 'GBP', 'USDT', 'eUSDT', 'UST'].includes(currency) ? 2 : 8;
    if (out.amount !== undefined) out.amount = Number(Number(out.amount).toFixed(decimals));
    out.currency = currency;
    return out;
};
