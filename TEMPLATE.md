# Using this project for a new client site

Copy the project, then change only these:

| What | Where |
| --- | --- |
| Deriv app ID, site name, sign-up (referral) link | `.env.production` |
| Site name used by the build | `brand.config.json` |
| Default name, welcome message, colours, demo accounts without a limit | `src/nexus/config.ts` |
| Demo accounts without a limit (build default) | `rsbuild.config.ts` |
| Logo (wide) and shield icon (phones, browser tab) | `public/logo.png`, `public/favicon.png` |
| Bot pictures | `public/bots/` |

Build with `npm ci` then `npm run build`; the site is in `dist/`.
Environment variables set on the host override the defaults in `config.ts`.

## Google Drive import (optional, per site)
Fill `GD_CLIENT_ID`, `GD_APP_ID` (the Google Cloud project number) and `GD_API_KEY` in `.env.production`, then rebuild.
In Google Cloud: enable the Google Drive API and Google Picker API, create a Web OAuth client with the site URL
as an authorised JavaScript origin, and restrict the API key to the site URL.

## Deriv branding
Keep the site's own logo as the favicon. The header strip (src/nexus/ticker.tsx) says it is powered by the Deriv API;
do not use Deriv's logo as the site icon.
