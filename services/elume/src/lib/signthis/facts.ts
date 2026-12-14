/**
 * The networks, tokens and coins SignThis's own table names (signthis.dev SPEC §4.2, TOKENS.md),
 * as the panel shows them: computed exactly as the signing page's card computes them
 * (signthis.dev src/page/card.ts `tokenAmount`, `wei`, `chainCell`), from what the vendored core
 * put in the view model (`CallView.token`, the `network` of an eip712 step, `Reading.coin`).
 *
 * This is SignThis's table, not Elume's token list (the engine report's): nothing here looks up
 * an address or a chain itself. Pure; no network, no storage.
 */
import { formatUnits } from '#lib/vendor/signthis/core/units.ts';
import type { TokenAmount } from '#lib/vendor/signthis/core/claims.ts';
import type { CallView } from '#lib/vendor/signthis/core/view-types.ts';
import type { Coin } from '#lib/vendor/signthis/page/reading.ts';

const ERC20 = new Set(['transfer', 'approve', 'transferFrom']);
const MAX_UINT256 = ((1n << 256n) - 1n).toString();

/** A recognised token's amount: `amount` in its units (formatUnits), null for the largest uint256 (no limit). */
export interface TokenFact {
	symbol: string;
	amount: string | null;
	/** The signed integer, in the token's smallest unit. */
	digits: string;
}

/**
 * The `amount` of an ERC-20 transfer, approve or transferFrom the page recognised, when the core
 * named its token (only on the chain of the SafeOp or SafeTx that executes it); null otherwise.
 */
export function tokenFact(call: CallView): TokenFact | null {
	if (call.token === undefined || call.function.source !== 'page') return null;
	const text = call.function.text;
	if (!ERC20.has(text.slice(0, text.indexOf('(')))) return null;
	const value = call.args.find((a) => a.name?.text === 'amount')?.value;
	if (value === undefined || value.kind !== 'leaf') return null;
	const digits = value.display;
	return {
		symbol: call.token.symbol,
		digits,
		amount: digits === MAX_UINT256 ? null : formatUnits(digits, call.token.decimals)
	};
}

/** Wei of the chain's coin in the coin's units ("0.001 ETH"), when the table names the coin. */
export function coinFact(wei: string, coin: Coin | null): string | null {
	return coin === null ? null : `${formatUnits(wei, coin.decimals)}\u00a0${coin.symbol}`;
}

/** "Base (8453)": a network the table names, with its signed chain id. */
export function networkText(name: string, chainId: string): string {
	return `${name} (${chainId})`;
}

/** An amount as the signing page writes it: "25 USDC", or the token with no limit. */
export function amountText(fact: TokenAmount | TokenFact, noLimit: string): string {
	return fact.amount === null ? `${fact.symbol} ${noLimit}` : `${fact.amount}\u00a0${fact.symbol}`;
}
