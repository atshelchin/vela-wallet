/**
 * Where the requester's words plainly contradict what is signed (signthis.dev SPEC §4.3), found
 * exactly as the signing page finds them. The page's own assembly (src/page/render.ts
 * `requestScreen`) is two lines over vendored code:
 *
 *   const signed = signedTokens(reading);           // page/reading.ts: the facts, and when to compare
 *   const mismatches = signed === null ? [] : claimMismatches(p.claims, signed);   // core/claims.ts
 *
 * with `reading = readingOf(p.view)` and `p` the prepared request. They are replicated here, over
 * the same `Prepared` and `Reading` read.ts holds (`readingOf(prepared.view)`), so the condition
 * ("every execution the first screen shows is a known token move or a coin send, and nothing else
 * moves value") is the vendored `signedTokens` itself, not a copy of it. An empty list never means
 * that a claim is true. Pure; no network, no storage.
 */
import {
	claimMismatches,
	type ClaimMismatch,
	type TokenAmount
} from '#lib/vendor/signthis/core/claims.ts';
import { signedTokens } from '#lib/vendor/signthis/page/reading.ts';
import type { SignThisRead } from './read.ts';

/** The claims that contradict what is signed, in the order of the request's claims. */
export function claimDifferences(
	read: Pick<SignThisRead, 'prepared' | 'reading'>
): ClaimMismatch[] {
	if (read.prepared === null || read.reading === null) return [];
	const signed = signedTokens(read.reading);
	return signed === null ? [] : claimMismatches(read.prepared.claims, signed);
}

/**
 * The two sides of the line under the claims, as the page states them (render.ts `mismatchNode`):
 * what the requester says (a token named in place of another by its symbol, an amount as
 * written), and what is signed (the facts the words were compared with, each once, in order).
 */
export function differenceWords(mismatches: readonly ClaimMismatch[]): {
	said: string[];
	signed: TokenAmount[];
} {
	const said = [...new Set(mismatches.map((m) => (m.kind === 'symbol' ? m.symbol : m.words)))];
	const signed: TokenAmount[] = [];
	for (const m of mismatches)
		for (const fact of m.signed) if (!signed.includes(fact)) signed.push(fact);
	return { said, signed };
}
