import { localeEntries } from '#lib/i18n/locales.ts';

// Live numbers read from the chain in the browser; the page itself is a static shell.
export const ssr = false;
export const prerender = true;
export const entries = localeEntries;
