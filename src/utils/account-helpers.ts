// Account and device utility functions
// Moved from src/analytics/utils.ts during analytics cleanup

export const MAX_MOBILE_WIDTH = 926;
export const ACCOUNT_TYPE_KEY = 'account_type';
export const isDemoAccount = (loginid: string): boolean => {
    if (!loginid) return false;
    return (
        loginid.startsWith('VRTC') ||
        loginid.startsWith('VRW') ||
        loginid.startsWith('DEM') ||
        loginid.startsWith('DOT')
    );
};

export const getAccountType = (loginid?: string): string | undefined => {
    try {
        if (loginid) {
            return isDemoAccount(loginid) ? 'demo' : 'real';
        }
        return 'public';
    } catch (error) {
        return 'public';
    }
};

export const getAccountId = (): string | null => {
    const urlParams = new URLSearchParams(window.location.search);
    const accountIdFromUrl = urlParams.get('account_id');

    const tokenFromUrl = urlParams.get('token');
    if (tokenFromUrl) {
        removeUrlParameter('token');
    }

    if (accountIdFromUrl) {
        localStorage.setItem('active_loginid', accountIdFromUrl);
        removeUrlParameter('account_id');
        return accountIdFromUrl;
    }

    return localStorage.getItem('active_loginid');
};

export const isVirtualAccount = (loginid: string): boolean => {
    if (loginid) {
        return isDemoAccount(loginid);
    }

    try {
        const savedAccountType = localStorage.getItem(ACCOUNT_TYPE_KEY);
        return savedAccountType === 'demo';
    } catch (error) {
        return false;
    }
};

export const getDeviceType = () => {
    if (typeof window === 'undefined') return 'desktop';
    return window.innerWidth <= MAX_MOBILE_WIDTH ? 'mobile' : 'desktop';
};

export const removeUrlParameter = (paramName: string): void => {
    const url = new URL(window.location.href);
    url.searchParams.delete(paramName);
    window.history.replaceState({}, document.title, url.toString());
};
