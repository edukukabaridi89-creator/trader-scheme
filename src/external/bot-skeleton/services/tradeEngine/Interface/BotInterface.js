import { observer as globalObserver } from '../../../utils/observer';
import { createDetails } from '../utils/helpers';

const getBotInterface = tradeEngine => {
    const getDetail = i => createDetails(tradeEngine.data.contract)[i];

    return {
        init: (...args) => {
            tradeEngine.run_stake = {};
            tradeEngine.unread_profit = 0;
            return tradeEngine.init(...args);
        },
        start: (...args) => tradeEngine.start(...args),
        stop: (...args) => tradeEngine.stop(...args),
        purchase: contract_type => tradeEngine.purchase(contract_type),
        getAskPrice: contract_type => Number(getProposal(contract_type, tradeEngine).ask_price),
        getPayout: contract_type => Number(getProposal(contract_type, tradeEngine).payout),
        getPurchaseReference: () => tradeEngine.getPurchaseReference(),
        isSellAvailable: () => tradeEngine.isSellAtMarketAvailable(),
        sellAtMarket: () => tradeEngine.sellAtMarket(),
        getSellPrice: () => getSellPrice(tradeEngine),
        // before the first Turbo trade has settled there is no result: report "win", so nothing reacts to a loss that hasn't happened
        isResult: result => (tradeEngine.run_stake?.flat && !tradeEngine.data.contract?.is_sold ? result === 'win' : getDetail(10) === result),
        isTradeAgain: result => globalObserver.emit('bot.trade_again', result),
        readDetails: i => {
            if (i !== 4 || !tradeEngine.run_stake?.flat) return getDetail(i - 1);
            const profit = Math.round((tradeEngine.unread_profit || 0) * 100) / 100;
            tradeEngine.unread_profit = 0;
            return profit;
        },
    };
};

const getProposal = (contract_type, tradeEngine) => {
    return tradeEngine.data.proposals.find(
        proposal =>
            proposal.contract_type === contract_type &&
            proposal.purchase_reference === tradeEngine.getPurchaseReference()
    );
};

const getSellPrice = tradeEngine => {
    return tradeEngine.getSellPrice();
};

export default getBotInterface;
