type TTabsTitle = {
    [key: string]: string | number;
};

type TDashboardTabIndex = {
    [key: string]: number;
};

export const tabs_title: TTabsTitle = Object.freeze({
    WORKSPACE: 'Workspace',
    CHART: 'Chart',
});

export const DBOT_TABS: TDashboardTabIndex = Object.freeze({
    DASHBOARD: 0,
    BOT_BUILDER: 1,
    CHART: 2,
    FREE_BOTS: 3,
    PREMIUM_BOTS: 4,
    BOT_STUDIO: 5,
    MY_BOTS: 6,
    DCIRCLES: 7,
    WIDE_EYE: 8,
    SIGNALS: 9,
    HEDGE_HUB: 10,
    BULK_TRADER: 11,
    MANUAL_TRADER: 12,
    TRADINGVIEW: 13,
    AUTO_TRADER: 14,
    COPY_TRADING: 15,
    RISK_CALC: 16,
});

export const MAX_STRATEGIES = 10;

export const TAB_IDS = [
    'id-dbot-dashboard',
    'id-bot-builder',
    'id-charts',
    'id-free-bots',
    'id-premium-bots',
    'id-bot-studio',
    'id-my-bots',
    'id-dcircles',
    'id-wide-eye',
    'id-signals',
    'id-hedge-hub',
    'id-bulk-trader',
    'id-manual-trader',
    'id-tradingview',
    'id-auto-trader',
    'id-copy-trading',
    'id-risk-calc',
];

export const DEBOUNCE_INTERVAL_TIME = 500;
