/**
 * Caveats the core states for (nearly) every request: true, but not about this
 * one. They stay in the report and are counted in `Explanation.more`; the
 * writer is told to skip them, and a statement citing one is sent back.
 * Matched on the evidence item's label (evidence.ts keeps the core's titles).
 */
import type { EvidenceItem } from './types.ts';

export const GENERIC_LABELS: (string | RegExp)[] = [
	'Scope',
	'What a simulation cannot promise',
	"Events are the tokens' own account",
	'Fees, nonce and block',
	'The ERC-7730 registry could not be read',
	'Descriptor not attested',
	'Not compiled locally',
	'Transaction type: not stated',
	/^Heuristic: .*not a finding/i
];

export const isGeneric = (item: EvidenceItem): boolean =>
	GENERIC_LABELS.some((g) => (typeof g === 'string' ? item.label === g : g.test(item.label)));
