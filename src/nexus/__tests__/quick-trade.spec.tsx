import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { QuickTrade } from '../quick-trade';

const mockDispatch = jest.fn(() => Promise.resolve({ profit: 0.42, won: true }));
const mockClient = { is_logged_in: true, currency: 'USD' };
jest.mock('../dispatcher', () => ({ dispatch: (...a: unknown[]) => (mockDispatch as any)(...a) }));
jest.mock('@/hooks/useStore', () => ({ useStore: () => ({ client: mockClient }) }));
jest.mock('../gate', () => ({ startRunner: jest.fn(() => () => {}) }));
jest.mock('../config', () => ({ SYMBOLS: [{ id: 'R_100', name: 'Volatility 100' }] }));
jest.mock('../store', () => ({ nexus: { symbol: 'R_100', setSymbol: jest.fn() } }));
jest.mock('../ui', () => ({ useHub: () => {} }));
jest.mock('../ticks-hub', () => ({
    hub: {
        status: 'Live',
        feed: () => ({ digits: [1, 2, 3, 4], prices: [1, 2, 3, 2], last: 2 }),
        distribution: () => [0, 25, 25, 25, 25, 0, 0, 0, 0, 0],
        isUnavailable: () => false,
    },
}));

const tap = async (name: RegExp) => {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name }));
    });
};
const pick = (group: string) => fireEvent.click(screen.getByRole('tab', { name: group }));

describe('QuickTrade', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockDispatch.mockClear();
        mockClient.is_logged_in = true;
    });
    afterEach(() => jest.useRealTimers());

    it('buys Even with no barrier', async () => {
        render(<QuickTrade />);
        await tap(/^Even/);
        expect(mockDispatch).toHaveBeenCalledTimes(1);
        expect(mockDispatch).toHaveBeenCalledWith({ symbol: 'R_100', contract_type: 'DIGITEVEN', stake: 0.5, duration: 1, barrier: undefined, source: 'manual' });
        expect(screen.getByRole('status').textContent).toContain('Won: +0.42 USD');
    });

    it('uses the tapped circle as the barrier digit', async () => {
        render(<QuickTrade />);
        pick('Over/Under');
        fireEvent.click(screen.getByRole('button', { name: 'Use 7 as barrier digit' }));
        await tap(/^Under 7/);
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ contract_type: 'DIGITUNDER', barrier: 7 }));
    });

    it('will not offer Over 9 or Under 0', () => {
        render(<QuickTrade />);
        pick('Over/Under');
        fireEvent.click(screen.getByRole('button', { name: 'Use 9 as barrier digit' }));
        expect(screen.getByRole('button', { name: /^Over 9/ })).toHaveProperty('disabled', true);
        fireEvent.click(screen.getByRole('button', { name: 'Use 0 as barrier digit' }));
        expect(screen.getByRole('button', { name: /^Under 0/ })).toHaveProperty('disabled', true);
    });

    it('sends Rise as CALL', async () => {
        render(<QuickTrade />);
        pick('Rise/Fall');
        await tap(/^Rise/);
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ contract_type: 'CALL', barrier: undefined }));
    });

    it('buys once on a double tap', async () => {
        render(<QuickTrade />);
        await tap(/^Odd/);
        await tap(/^Odd/);
        expect(mockDispatch).toHaveBeenCalledTimes(1);
    });

    it('places the chosen number of trades in the bulk trader', async () => {
        render(<QuickTrade bulk />);
        pick('Match/Differ');
        await tap(/^Differs 5/);
        expect(mockDispatch).toHaveBeenCalledTimes(5);
        expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ contract_type: 'DIGITDIFF', barrier: 5, source: 'bulk' }));
    });

    it('places nothing when logged out', async () => {
        mockClient.is_logged_in = false;
        render(<QuickTrade />);
        await tap(/^Even/);
        expect(mockDispatch).not.toHaveBeenCalled();
    });
});
