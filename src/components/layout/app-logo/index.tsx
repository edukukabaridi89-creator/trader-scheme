// Header logo (and app name) shown on desktop and mobile; links to the home page.
import { localize } from '@deriv-com/translations';
import { LogoMark } from './LogoMark';
import './app-logo.scss';

export const AppLogo = () => (
    <a href='/' className='app-header__logo' aria-label={localize('Home')}>
        <LogoMark height={36} />
    </a>
);
