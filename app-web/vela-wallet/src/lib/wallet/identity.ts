/**
 * Whose wallet this is — swapped into the fixture model at runtime (spec 019).
 *
 * The wallet body is still the spec-015 fixture layer. Two things in it are
 * NOT allowed to be fixtures once somebody is signed in: the address, because
 * it is the one value on the page a person acts on, and the name, because it
 * is the line they read as "this is mine". The other three clients do exactly
 * this swap (`withAddress`/`withName` on the phones, `Identity` on the
 * desktop); this is the web's copy of it.
 *
 * Blank identity is a real state, not a bug: the page is prerendered before
 * anyone is signed in, and a prerendered fixture address would flash a
 * stranger's wallet at the person for one frame after hydration. So the
 * server ships an EMPTY header and the browser fills it.
 */
import type { WalletDesktopModel, WalletHeaderModel, WalletHomeModel } from './model';
import { IDENTICON_PLACEHOLDER_SVG } from './identicon-placeholder';
import { shortAddress } from '#lib/core/kernels.ts';

export interface WalletIdentity {
	name: string;
	address: string;
	identiconSvg: string;
}

/** The header a page carries before the session has answered. */
export const EMPTY_HEADER: WalletHeaderModel = {
	name: '',
	addressDisplay: '',
	addressFull: '',
	identiconSvg: IDENTICON_PLACEHOLDER_SVG
};

/**
 * `0x14fB1f…D1eA5c` — THE short form, the core's (`primitives::short_address`,
 * r11-6): EIP-55, `0x` and six, `…`, six, on every shell. Before the core is
 * loaded (a frame drawn ahead of the wasm, a gallery fixture) the text is cut
 * at the same places, unchecksummed — the core's own rule for any text it
 * cannot checksum — and the core says it from the next frame on.
 */
export function shortenAddress(address: string): string {
	try {
		return shortAddress(address);
	} catch {
		return address.length <= 14 ? address : `${address.slice(0, 8)}…${address.slice(-6)}`;
	}
}

/** The wallet header for an identity. */
export function identityHeader(identity: WalletIdentity): WalletHeaderModel {
	return {
		name: identity.name,
		addressDisplay: shortenAddress(identity.address),
		addressFull: identity.address,
		identiconSvg: identity.identiconSvg
	};
}

/** What the header line under an unsynced wallet says (ob-2). */
export interface SyncWords {
	syncing: string;
	syncStalled: string;
	syncRetry: string;
}

/**
 * ob-2: the line for the wallet at `address` when the session core names it
 * unsynced (`SessionView.unsynced`) — "syncing…" while the session is still
 * trying on its own and has not failed for a while (`stalledRounds` of its
 * widening retries), then "not synced yet" with a retry. A wallet the
 * session cannot finish on its own says so, with no retry to offer.
 */
export function syncLine(
	unsynced: readonly { address: string; retrying: boolean }[],
	address: string,
	words: SyncWords,
	failedRounds: number,
	stalledRounds = 2
): WalletHeaderModel['sync'] {
	const owed = unsynced.find(
		(wallet) => wallet.address !== '' && wallet.address.toLowerCase() === address.toLowerCase()
	);
	if (!owed) return undefined;
	if (!owed.retrying) return { text: words.syncStalled, stalled: true };
	if (failedRounds < stalledRounds) return { text: words.syncing, stalled: false };
	return { text: words.syncStalled, stalled: true, retry: words.syncRetry };
}

/** The mobile home model, wearing the signed-in wallet's identity. */
export function homeWithIdentity(
	model: WalletHomeModel,
	identity: WalletIdentity
): WalletHomeModel {
	return { ...model, header: identityHeader(identity) };
}

/** The home's header with its sync line (ob-2), when there is one. */
export function homeWithSync(
	model: WalletHomeModel,
	sync: WalletHeaderModel['sync']
): WalletHomeModel {
	return sync ? { ...model, header: { ...model.header, sync } } : model;
}

/** The desktop sidebar's header with its sync line (ob-2). */
export function desktopWithSync(
	model: WalletDesktopModel,
	sync: WalletHeaderModel['sync']
): WalletDesktopModel {
	return sync
		? { ...model, sidebar: { ...model.sidebar, header: { ...model.sidebar.header, sync } } }
		: model;
}

/** The desktop model, whose header lives in the sidebar. */
export function desktopWithIdentity(
	model: WalletDesktopModel,
	identity: WalletIdentity
): WalletDesktopModel {
	return { ...model, sidebar: { ...model.sidebar, header: identityHeader(identity) } };
}
