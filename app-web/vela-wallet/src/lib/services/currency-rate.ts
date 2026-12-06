/**
 * The display-currency RATE (research D13), spec 111 B5: US$1 in `code`
 * comes only from that currency's Chainlink fiat/USD feed on Ethereum
 * mainnet, as the core judges its round (`chainlink-feeds.ts`). USD is 1.
 * A code the core does not list, or a missing or stale round, is `null` —
 * NOT 1: the core's `rate_resolved { rate: null }` keeps the shell
 * formatting in USD and refusing conversion. No other rate source exists.
 */
import type { FiatRateQuote } from './fiat-rate-quote';
import { resolveDisplayRate } from './chainlink-feeds';

export async function resolveRate(code: string): Promise<number | null> {
	try {
		const rate = await resolveDisplayRate(code);
		return rate !== null && Number.isFinite(rate) && rate > 0 ? rate : null;
	} catch {
		return null;
	}
}

/**
 * `resolveRate`, with the answer carrying the currency it is about — the one
 * way anything that CONVERTS money should ask (unwrapped by `convertibleRate`).
 */
export async function resolveQuote(code: string): Promise<FiatRateQuote | null> {
	const rate = await resolveRate(code);
	return rate === null ? null : { code, rate };
}
