/**
 * Gist items in the shape of Contract 4, one per kind, for tests of the
 * templates and the summary. Values are illustrative, not from the core.
 */
import { GIST_KINDS, type GistItem, type GistKind } from './types.ts';

const ADDR = '0x00000000000000000000000000000000000a11ce';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';

/** Loose on purpose: a test names only what it is about (the rest reads as absent). */
export function item(kind: GistKind, extra: Record<string, unknown> = {}): GistItem {
	return {
		kind: { kind },
		asset: { symbol: 'USDC', address: USDC, native: false, token_id: null, symbol_is_claim: true },
		amount: {
			text: '1.5',
			unlimited: false,
			at_most: false,
			at_least: false,
			raw: false,
			increase: false
		},
		party: { address: ADDR, role: { kind: 'Spender' }, name: null },
		until: { text: '2026-12-01 00:00:00 UTC (1796083200)', never: false },
		counter: null,
		basis: { kind: 'Inference' },
		usable_until: null,
		account: null,
		source: { section: { kind: 'Risks' }, title: 'A statement title' },
		...extra
	} as unknown as GistItem;
}

export const EVERY_KIND: GistItem[] = GIST_KINDS.map((kind) =>
	kind === 'Order' || kind === 'Swap'
		? item(kind, {
				amount: { text: '100', unlimited: false, at_most: true },
				counter: {
					asset: {
						symbol: 'WETH',
						address: null,
						native: false,
						token_id: null,
						symbol_is_claim: true
					},
					amount: { text: '0.05', unlimited: false, at_most: false },
					party: null
				}
			})
		: kind === 'Hook'
			? item(kind, {
					asset: null,
					amount: null,
					until: null,
					party: { address: ADDR, role: { kind: 'Target' }, name: null },
					via: { phase: 'post', target: ADDR }
				})
			: kind === 'Control'
				? item(kind, {
						asset: null,
						amount: null,
						until: null,
						account: USDC,
						party: { address: ADDR, role: { kind: 'Controller' }, name: null }
					})
				: item(kind)
);
