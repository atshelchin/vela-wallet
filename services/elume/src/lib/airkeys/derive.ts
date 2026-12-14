/**
 * From an AirKeys `evm-sign` request to the request Elume's engine reads, as derive.ts does for a
 * SignThis request:
 *
 * | AirKeys request        | Engine request                                      |
 * | ---------------------- | --------------------------------------------------- |
 * | `typedData`            | `eth_signTypedData_v4` [from.address, the typedData] |
 * | `message` (hex bytes)  | `personal_sign` [the message, from.address]          |
 *
 * The typed data is handed over as received (parsed and written again: every JSON number in it is
 * one JSON holds exactly, or read.ts refused it). Then the derivation is checked, not trusted:
 * the engine request's own text (as the page hands it over, with the envelope's chainId) is read
 * back and its digest computed again by the same code; it
 * must equal the digest the phone shows (`checks`), and its signer must be `from.address`.
 */
import { hexToBytes } from '#lib/vendor/signthis/core/bytes.ts';
import { withWalletChain } from '#lib/ui/deeplink.ts';
import type { AirKeysRead } from './read.ts';
import { personalDigest, typedDataDigest } from './typed-data.ts';

export type AirKeysShape = 'safe-tx' | 'typed-data' | 'message';

export interface AirKeysDerived {
	kind: 'derived';
	shape: AirKeysShape;
	/** The engine request, as JSON text (what `/inspect` is given). */
	request: string;
	/** The signed chain (the domain's chainId), decimal; null for a message or a domain naming none. */
	chain: string | null;
	/** The digest of `request`, computed again from its text. */
	rebuilt: string | null;
	/** `rebuilt` equals the digest shown, and the request's signer is `from.address`. */
	checks: boolean;
}

export type AirKeysDerivation = AirKeysDerived | { kind: 'none' };

/** The digest of an engine request's text, read as the engine reads it; null when it has none. */
export function digestOfRequest(text: string, signer: string): string | null {
	try {
		const r = JSON.parse(text) as { method?: unknown; params?: unknown };
		if (!Array.isArray(r.params) || r.params.length !== 2) return null;
		const [a, b] = r.params as unknown[];
		if (r.method === 'eth_signTypedData_v4')
			return typeof a === 'string' && a.toLowerCase() === signer.toLowerCase()
				? typedDataDigest(typeof b === 'string' ? JSON.parse(b) : b).digest
				: null;
		if (r.method === 'personal_sign')
			return typeof a === 'string' &&
				typeof b === 'string' &&
				b.toLowerCase() === signer.toLowerCase()
				? personalDigest(hexToBytes(a))
				: null;
		return null;
	} catch {
		return null;
	}
}

export function deriveAirKeys(read: AirKeysRead): AirKeysDerivation {
	if (read.stopped || !read.from || !read.digest) return { kind: 'none' };
	const from = read.from.address;
	const done = (shape: AirKeysShape, request: unknown, chain: string | null): AirKeysDerived => {
		const text = JSON.stringify(request, null, 2);
		// What the page hands the engine: a link's typed data gets the signed chain as its envelope's chainId.
		const rebuilt = digestOfRequest(withWalletChain(text, chain ?? undefined), from);
		return {
			kind: 'derived',
			shape,
			request: text,
			chain,
			rebuilt,
			checks: rebuilt === read.digest
		};
	};
	if (read.kind === 'message' && read.message !== null)
		return done('message', { method: 'personal_sign', params: [read.message, from] }, null);
	if (read.kind === 'typed' && read.typedData)
		return done(
			read.safeTx ? 'safe-tx' : 'typed-data',
			{ method: 'eth_signTypedData_v4', params: [from, read.typedData] },
			read.domain?.chainId ?? null
		);
	return { kind: 'none' };
}
