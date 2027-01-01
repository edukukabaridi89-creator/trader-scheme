import React from 'react';
import '@/nexus/nexus.scss';

import { APP_NAME } from './config';

const TEXT = `⚡ Welcome to ${APP_NAME}, your powerhouse for smarter trading · Ready-made bots and an AI market scanner · Live digit circles and Wide Eye across every volatility · Fast manual and bulk trading, smooth on phone and desktop · Copy trading, Signals and Bot Studio all in one place · Powered by Deriv API 🚀`;

/** Red scrolling strip under the header. The text is written twice so the loop has no gap. */
export const Ticker = () => (
    <div className='nx-ticker'>
        <div>
            <span>{TEXT}</span>
            <span aria-hidden='true'>{TEXT}</span>
        </div>
    </div>
);
