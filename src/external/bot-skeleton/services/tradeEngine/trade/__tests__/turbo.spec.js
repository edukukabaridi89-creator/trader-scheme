import getBotInterface from '../../Interface/BotInterface';

const engine = () => ({ data: {}, init: () => {}, run_stake: { flat: true, base: 1 }, unread_profit: 0 });

it('does not report a loss before any Turbo trade has settled, then reports each profit once', () => {
    const e = engine();
    const bot = getBotInterface(e);
    expect(bot.isResult('loss')).toBe(false);
    expect(bot.isResult('win')).toBe(true);
    expect(bot.readDetails(4)).toBe(0);

    e.data.contract = { is_sold: 1, sell_price: 0, buy_price: 1, currency: 'USD', transaction_ids: { buy: 1 } };
    e.unread_profit = -2;
    expect(bot.isResult('loss')).toBe(true);
    expect(bot.readDetails(4)).toBe(-2);
    expect(bot.readDetails(4)).toBe(0);
});
