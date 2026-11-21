// Security headers on every server response (pages and API). Static and
// prerendered files get the same from `_headers` (project root).
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Handle } from '@sveltejs/kit/hooks';
import { withSecurityHeaders } from '#lib/server/headers.ts';
import { DEFAULT_LOCALE, type LocaleCode } from '#lib/ui/i18n/locales.ts';

// Each request renders in its own interface language (see `i18n`'s `perRequest`):
// concurrent renders must not share one module-wide value.
const locale = new AsyncLocalStorage<{ code: LocaleCode }>();
(globalThis as { __elumeLocale?: unknown }).__elumeLocale = locale;

export const handle: Handle = async ({ event, resolve }) =>
	withSecurityHeaders(
		await locale.run({ code: DEFAULT_LOCALE }, () => resolve(event)),
		event.url.pathname
	);
