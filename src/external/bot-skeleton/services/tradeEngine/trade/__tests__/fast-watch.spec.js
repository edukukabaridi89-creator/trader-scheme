import { createStore } from 'redux';
import { speedState } from '../../../../../../nexus/speed';
import TradeEngine from '..';
import * as constants from '../state/constants';

jest.mock('../../../api/api-base', () => ({ api_base: {} }));
jest.mock('@/nexus/speed', () => jest.requireActual('../../../../../../nexus/speed'), { virtual: true });

const engine = initial => {
    const store = createStore((state = initial, action) => (action.type === 'set' ? { ...state, ...action.state } : state));
    return { store, set: state => store.dispatch({ type: 'set', state }) };
};
const settled = promise => {
    let value = 'pending';
    promise.then(v => (value = v));
    return () => new Promise(r => setTimeout(r, 0)).then(() => value);
};

describe('Fast execution', () => {
    beforeEach(() => (speedState.mode = 'FAST'));

    it('moves on as soon as the contract is sold, then buys once without waiting for a tick', async () => {
        const e = engine({ scope: constants.DURING_PURCHASE, openContract: true, proposalsReady: false, newTick: 1 });
        const self = { store: e.store };
        const watch = TradeEngine.prototype.watch.bind(self);
        const during = settled(watch('during'));
        e.set({ scope: constants.STOP, openContract: false }); // sold, same tick
        expect(await during()).toBe(false);
        e.set({ scope: constants.BEFORE_PURCHASE, proposalsReady: true });
        expect(await settled(watch('before'))()).toBe(true);
        expect(await settled(watch('before'))()).toBe('pending'); // an entry not met waits for the next tick
    });
});
