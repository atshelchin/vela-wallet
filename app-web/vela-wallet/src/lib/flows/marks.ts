/**
 * Token and network marks — every circle the wallet draws for a coin or a
 * chain, on every screen: the asset rows, the send picker, the token card,
 * the fee row and its coins, the notices, the confirm and detail facts, the
 * receive rows and the QR centre, the token screen, the share card, the
 * signing sheet's fee coins.
 *
 * Which logo a mark wears is the CORE's rule (`remote_mark::token_mark` /
 * `chain_mark` / `chain_logo_asset`), the one the phones and the desktop ask
 * too. Logos ship in the build (spec 111 B3): the core names one by a path
 * relative to the repo's `assets/` folder (`logos/chains/eip155-1.png`),
 * which `scripts/sync-wasm.mjs` mirrors into `static/`, so the page serves it
 * from its own origin under the same path. Nothing is fetched from a data
 * service. The core's vectors (`tests/vectors/marks.json`) are replayed
 * through these functions in `marks.test.ts`.
 *
 * The kind rule: anything that names a NETWORK (a network row or fact, a
 * notice that locks a chain, a receive row, the QR centre, a chip) wears
 * `chainMark`; anything that names a COIN wears `tokenMarkFor`. ETH sent on
 * Base has a Base network row, never Ethereum's logo beside "Base".
 */
import type { BalanceToken } from '#lib/core/generated/BalanceToken.ts';
import type { MarkView } from '#lib/core/generated/MarkView.ts';
import {
	chainLogoAsset as coreChainLogoAsset,
	chainMark as coreChainMark,
	tokenMark as coreTokenMark
} from '#lib/core/kernels.ts';
import { nativeSymbol } from '#lib/services/networks.ts';
import { chainColor } from '#lib/wallet/fixtures.ts';
import type { TokenMarkModel } from './model';

/**
 * A bundled logo's address on this page: the core's bundle-relative path
 * from the origin's root, where `static/` is served — on the hosted site and
 * inside the extension alike.
 */
export function bundledLogoUrl(asset: string): string {
	return `/${asset.replace(/^\/+/, '')}`;
}

let aboard = false;

/**
 * Has the core been loaded (by `loadCore()`, or a server or test `initSync`)?
 * A list can be drawn a frame before it is — the custom networks the filter
 * lists are in storage before the wasm has arrived — and until then there is
 * nobody to ask: the mark is its glyph alone, as in the fixtures, rather than
 * a URL invented here. Once true it stays true; a real error after that is
 * not swallowed.
 */
function coreAboard(): boolean {
	if (aboard) return true;
	try {
		coreChainLogoAsset(1);
		aboard = true;
	} catch {
		// Not loaded yet: ask again next time.
	}
	return aboard;
}

/** A COIN's mark as the core answers it; `null` before the core is aboard. */
export function tokenMarkView(
	chainId: number,
	symbol: string,
	tokenAddress: string | null
): MarkView | null {
	if (!coreAboard()) return null;
	return coreTokenMark(chainId, symbol, tokenAddress);
}

/** A NETWORK's mark as the core answers it; `null` before the core is aboard. */
export function chainMarkView(chainId: number, nativeTicker: string): MarkView | null {
	if (!coreAboard()) return null;
	return coreChainMark(chainId, nativeTicker);
}

/**
 * A chain's own logo, for the surfaces that draw a network with something
 * other than a token circle (the filter rows, the activity badge, the
 * settings network marks, the signing chip, the receive rows). None for a
 * network without one shipped, and none before the core is aboard.
 */
export function chainLogoURL(chainId: number): string | undefined {
	if (!coreAboard()) return undefined;
	const asset = coreChainLogoAsset(chainId);
	return asset === undefined ? undefined : bundledLogoUrl(asset);
}

/**
 * The core's answer as the drawing model. The badge dot keeps the shell's
 * colour for the chain the core names; no badge at all when it names none.
 */
export function drawnMark(view: MarkView, ticker: string, chainId: number): TokenMarkModel {
	return {
		ticker,
		badgeColor: chainColor(view.badge_chain_id ?? chainId),
		logoUrls: view.logo_asset === null ? undefined : [bundledLogoUrl(view.logo_asset)],
		badgeLogoUrl:
			view.badge_logo_asset === null ? undefined : bundledLogoUrl(view.badge_logo_asset),
		badgeHidden: view.badge_chain_id === null
	};
}

/** Before the core is aboard: the glyph on the sunken disc, nothing claimed. */
function glyphOnly(ticker: string, chainId: number): TokenMarkModel {
	return { ticker, badgeColor: chainColor(chainId), badgeHidden: true };
}

/** A chain drawn as itself: its logo, no badge (`chain_mark`). */
export function chainMark(chainId: number): TokenMarkModel {
	const ticker = nativeSymbol(chainId);
	const view = chainMarkView(chainId, ticker);
	return view === null ? glyphOnly(ticker, chainId) : drawnMark(view, ticker, chainId);
}

/**
 * A coin's mark from what every token shape carries: its chain, symbol and
 * contract (`null` = the chain's native coin).
 */
export function tokenMarkFor(
	chainId: number,
	symbol: string,
	tokenAddress: string | null
): TokenMarkModel {
	const view = tokenMarkView(chainId, symbol, tokenAddress);
	return view === null ? glyphOnly(symbol, chainId) : drawnMark(view, symbol, chainId);
}

/** A held token's mark — the asset rows', on the flow screens too. */
export function balanceTokenMark(token: BalanceToken): TokenMarkModel {
	return tokenMarkFor(token.chain_id, token.symbol, token.token_address);
}
