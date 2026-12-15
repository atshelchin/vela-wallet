/**
 * The display currencies a person can choose (spec 028 Phase 9, T491; spec
 * 111 B5).
 *
 * Exactly the core's list (`app::price_feeds`'s `display_currencies`): USD
 * and every fiat currency with a Chainlink feed on Ethereum mainnet — a
 * currency the wallet cannot price from a feed is not offered. Read from the
 * core, so the wasm is loaded first.
 *
 * Names come from the browser's own currency display names, in the page's
 * locale: a wallet that ships fifteen locales does not want fifteen copies of
 * "US Dollar" in its corpus when every browser already carries them.
 */
import { loadCore } from '#lib/core/client.ts';
import { displayCurrencyCodes } from '#lib/services/chainlink-feeds.ts';

/** USD first, then the rest of the core's list, alphabetically. */
export async function loadCurrencyCodes(): Promise<string[]> {
	await loadCore();
	const codes = new Set(displayCurrencyCodes().map((code) => code.toUpperCase()));
	codes.delete('USD');
	return ['USD', ...[...codes].sort()];
}

/** The browser's name for a currency in this locale, or nothing worth showing. */
export function currencyDisplayName(code: string, locale: string): string | undefined {
	try {
		const name = new Intl.DisplayNames([locale], { type: 'currency' }).of(code);
		return name === undefined || name === code ? undefined : name;
	} catch {
		return undefined;
	}
}
