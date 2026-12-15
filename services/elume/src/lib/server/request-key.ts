/**
 * Which request a run is, for "the same request is charged once per account
 * and 24 hours" (pricing.ts SAME_REQUEST_MS): a hash of the normalised request
 * as the core read it, its chain, and the state moment asked for. Never the
 * account: the ledger keeps the key beside the account it charged, so one
 * account's charge never makes another account's run free.
 *
 * - The normalised request is the core's own reading, not the text sent: the
 *   method and kind, the request envelope (from, to, value, chain, nonce,
 *   number of calls, data length) and the ERC-8213 digests computed from the
 *   request's bytes (each call's calldata, the typed data, the message). The
 *   same request pasted with other whitespace, key order or wrapping is the same
 *   request; any byte of calldata, typed data or message that differs is not.
 * - The state moment is what was asked for (`at`): the latest state, a block,
 *   or just before a transaction. "Latest" is one moment, so a reload is the
 *   same request; a pinned block or transaction is another.
 * - Nothing the run read from the chain (balances, the block it ran on, the
 *   simulation) is part of it.
 *
 * Null when the report carries no digest and no recipient (nothing that pins the
 * request down): such a run is charged as a new request.
 */
import { sha256Hex } from './api.ts';

/** `at` as asked: '' or "latest" → latest; a block number (decimal or 0x) → that block; a 32-byte hash → before that transaction. */
export function stateMomentOf(at: string | null | undefined): string | null {
	const value = (at ?? '').trim().toLowerCase();
	if (!value || value === 'latest') return 'latest';
	if (/^0x[0-9a-f]{64}$/.test(value)) return `tx:${value}`;
	if (/^(?:\d+|0x[0-9a-f]+)$/.test(value)) return `block:${BigInt(value).toString()}`;
	return null;
}

/** JSON with object keys sorted, so equal values hash equally. */
function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
	if (value && typeof value === 'object') {
		const entries = Object.entries(value as Record<string, unknown>)
			.filter(([, v]) => v !== undefined)
			.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
		return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
	}
	return JSON.stringify(value ?? null);
}

const isObject = (value: unknown): value is Record<string, unknown> =>
	!!value && typeof value === 'object' && !Array.isArray(value);

/**
 * The key of a classified report's request (`report.value`) at the moment `at`
 * asked for, or null when it cannot be pinned down.
 */
export async function requestKeyOf(
	value: unknown,
	at: string | null | undefined
): Promise<string | null> {
	if (!isObject(value)) return null;
	const moment = stateMomentOf(at);
	if (!moment) return null;
	const envelope = isObject(value.request) ? value.request : null;
	const digests = isObject(value.digests) ? value.digests : null;
	const rows = (Array.isArray(digests?.rows) ? digests.rows : [])
		.filter(isObject)
		.map((row) => ({ term: row.term, digest: row.digest, call: row.call ?? null }))
		.filter((row) => typeof row.term === 'string' && typeof row.digest === 'string');
	if (rows.length === 0 && !(typeof envelope?.to === 'string' && envelope.to)) return null;
	const chain = isObject(value.chain) ? (value.chain.id ?? null) : null;
	return sha256Hex(
		`elume.request.v1\n${canonical({
			method: value.method ?? null,
			kind: value.kind ?? null,
			envelope,
			chain: chain === null ? null : String(chain),
			digests: rows,
			moment
		})}`
	);
}
