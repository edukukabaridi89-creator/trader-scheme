import { step } from '../conversation';
import { extract } from '../nlu';

describe('Bot Studio plain language', () => {
    it('reads everyday wording with spelling mistakes', () => {
        const d = extract('pls i wana bot for volatilty 50 ova 3, put 1 dolar, dubble when i loose, i want to make 10 dollars and i dont want to lose more than 20');
        expect(d).toMatchObject({ symbol: 'R_50', side: 'DIGITOVER', barrier: 3, stake: 1, progression: 'martingale', multiplier: 2, takeProfit: 10, stopLoss: 20 });
    });
    it('reads more short forms', () => {
        expect(extract('evn vol100 stak 0.5 tp10 sl20 1 tik')).toMatchObject({ side: 'DIGITEVEN', symbol: 'R_100', stake: 0.5, takeProfit: 10, stopLoss: 20, duration: 1 });
        expect(extract('digit bigger than 2, start with 2')).toMatchObject({ side: 'DIGITOVER', barrier: 2, stake: 2 });
        expect(extract('market go down, use 3, if i lose 15 stop')).toMatchObject({ side: 'PUT', stake: 3, stopLoss: 15 });
    });
    it('does not turn ordinary words into trade words', () => {
        expect(extract('i have never done this before, make me one').side).toBeUndefined();
    });
    it('picks a value when the user is not sure', () => {
        const t = step({ symbol: 'R_100', side: 'DIGITEVEN' }, { text: 'i dont know' }, 'stake');
        expect(t.draft.stake).toBe(0.5);
    });
    it('fills in the rest when asked', () => {
        const t = step({}, { text: 'odd on vol 25, just make it' }, 'symbol');
        expect(t.complete).toBe(true);
        expect(t.draft).toMatchObject({ side: 'DIGITODD', symbol: 'R_25' });
    });
});
