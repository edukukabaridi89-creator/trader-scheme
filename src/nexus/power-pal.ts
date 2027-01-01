/**
 * The Scheme Pal bots. Before every trade they compare how often each contract has won over the last 100 ticks with how often
 * it would win by pure chance, and buy the one that is furthest above it:
 *   over     - Over 0, Over 1 or Over 2
 *   under    - Under 9, Under 8 or Under 7
 *   switcher - any of those six, or Differs on the digit that has appeared least
 * After a loss all three recover with Even or Odd (whichever has appeared more) until a win, then go back to their own picks.
 */
import { xmlKit } from './studio/advanced';

const { Vars, chain, ifElse, compare, arith, notify, switchTrade, chance, num, shadowNum, id, reset } = xmlKit;

export type PalKind = 'over' | 'under' | 'switcher';
const WINDOW = 100;

type Option = { side: 'DIGITOVER' | 'DIGITUNDER' | 'DIGITDIFF'; digit: number };
const OVER: Option[] = [0, 1, 2].map(digit => ({ side: 'DIGITOVER', digit }));
const UNDER: Option[] = [9, 8, 7].map(digit => ({ side: 'DIGITUNDER', digit }));
const DIFFERS: Option[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit => ({ side: 'DIGITDIFF', digit }));
const OPTIONS: Record<PalKind, Option[]> = { over: OVER, under: UNDER, switcher: [...OVER, ...UNDER, ...DIFFERS] };

export const buildPowerPalXml = (kind: PalKind): string => {
    reset();
    const v = new Vars();
    const options = OPTIONS[kind];
    const main = options[0];

    /** Percentage points above (or below) pure chance. */
    const edge = ({ side, digit }: Option) => {
        if (side === 'DIGITDIFF') return arith('MINUS', num(10), chance({ side: 'DIGITMATCH', barrier: digit }, WINDOW));
        const expected = side === 'DIGITOVER' ? (9 - digit) * 10 : digit * 10;
        return arith('MINUS', chance({ side, barrier: digit }, WINDOW), num(expected));
    };
    const measure = options.flatMap((option, i) => [
        v.set('Edge', edge(option)),
        ...(i === 0
            ? [v.set('Best Edge', v.get('Edge')), v.set('Pick', num(0))]
            : [ifElse(compare('GT', v.get('Edge'), v.get('Best Edge')), chain([v.set('Best Edge', v.get('Edge')), v.set('Pick', num(i))]))]),
    ]);
    const nameOf = ({ side, digit }: Option) => `${side === 'DIGITOVER' ? 'Over' : side === 'DIGITUNDER' ? 'Under' : 'Differs'} ${digit}`;
    const buy = ({ side, digit }: Option, i: number) =>
        chain([
            notify('success', `Checked ${options.length} choices on recent ticks. Strongest: ${nameOf({ side, digit })}. Buying it.`),
            switchTrade('', String(digit)),
            i === 0 ? `<block type="purchase"><field name="PURCHASE_LIST">${side}</field></block>` : `<block type="nx_purchase_any"><field name="CONTRACT">${side}</field></block>`,
        ]);
    const pick = options.reduceRight((rest, option, i) => (rest ? ifElse(compare('EQ', v.get('Pick'), num(i)), buy(option, i), rest) : buy(option, i)), '');

    const init = chain([
        v.set('Stake', num(1)),
        v.set('Martingale', num(2)),
        v.set('Take Profit', num(5)),
        v.set('Stop Loss', num(20)),
        v.set('Next Stake', v.get('Stake')),
        v.set('Total', num(0)),
        v.set('Recovering', num(0)),
    ]);

    // digit 'null' clears the barrier, which Even and Odd do not have
    const recover = (side: 'DIGITEVEN' | 'DIGITODD') =>
        chain([
            notify('warn', `Recovering with ${side === 'DIGITEVEN' ? 'Even' : 'Odd'}.`),
            switchTrade('', 'null'),
            `<block type="nx_purchase_any"><field name="CONTRACT">${side}</field></block>`,
        ]);
    const recovery = ifElse(
        compare('GTE', chance({ side: 'DIGITEVEN' }, WINDOW), chance({ side: 'DIGITODD' }, WINDOW)),
        recover('DIGITEVEN'),
        recover('DIGITODD')
    );
    const decide = ifElse(compare('EQ', v.get('Recovering'), num(1)), recovery, chain([...measure, pick]));
    const after = chain([
        v.change('Total', '<block type="read_details"><field name="DETAIL_INDEX">4</field></block>'),
        ifElse(
            '<block type="contract_check_result"><field name="CHECK_RESULT">win</field></block>',
            chain([v.set('Recovering', num(0)), v.set('Next Stake', v.get('Stake'))]),
            chain([v.set('Recovering', num(1)), v.set('Next Stake', arith('MULTIPLY', v.get('Next Stake'), v.get('Martingale')))])
        ),
        ifElse(
            compare('GTE', v.get('Total'), v.get('Take Profit')),
            notify('success', 'Take profit reached. Bot stopped.'),
            ifElse(
                compare('LTE', v.get('Total'), arith('MINUS', num(0), v.get('Stop Loss'))),
                notify('warn', 'Stop loss reached. Bot stopped.'),
                '<block type="trade_again"></block>'
            )
        ),
    ]);

    const tradetype = main.side === 'DIGITDIFF' ? 'matchesdiffers' : 'overunder';
    const body = `<block type="trade_definition" id="${id()}" deletable="false" x="0" y="0">
<statement name="TRADE_OPTIONS"><block type="trade_definition_market" deletable="false" movable="false"><field name="MARKET_LIST">synthetic_index</field><field name="SUBMARKET_LIST">random_index</field><field name="SYMBOL_LIST">R_100</field><next>
<block type="trade_definition_tradetype" deletable="false" movable="false"><field name="TRADETYPECAT_LIST">digits</field><field name="TRADETYPE_LIST">${tradetype}</field><next>
<block type="trade_definition_contracttype" deletable="false" movable="false"><field name="TYPE_LIST">both</field><next>
<block type="trade_definition_candleinterval" deletable="false" movable="false"><field name="CANDLEINTERVAL_LIST">60</field><next>
<block type="trade_definition_restartbuysell" deletable="false" movable="false"><field name="TIME_MACHINE_ENABLED">FALSE</field><next>
<block type="trade_definition_restartonerror" deletable="false" movable="false"><field name="RESTARTONERROR">TRUE</field></block>
</next></block></next></block></next></block></next></block></next></block></statement>
<statement name="INITIALIZATION">${init}</statement>
<statement name="SUBMARKET"><block type="trade_definition_tradeoptions"><mutation has_first_barrier="false" has_second_barrier="false" has_prediction="true"></mutation><field name="DURATIONTYPE_LIST">t</field><field name="CURRENCY_LIST">USD</field>
<value name="DURATION">${shadowNum(1)}</value>
<value name="AMOUNT">${shadowNum(1)}${v.get('Next Stake')}</value><value name="PREDICTION"><shadow type="math_number_positive"><field name="NUM">${main.digit}</field></shadow></value></block></statement>
</block>
<block type="before_purchase" x="0" y="420"><statement name="BEFOREPURCHASE_STACK">${decide}</statement></block>
<block type="after_purchase" x="640" y="0"><statement name="AFTERPURCHASE_STACK">${after}</statement></block>`;
    return `<xml xmlns="http://www.w3.org/1999/xhtml" is_dbot="true" collection="false">${v.declarations()}${body}</xml>`;
};
