/**
 * The API's examples, from real engine output: an offline server run (no
 * network) of the request below. Every example in the OpenAPI document (and so
 * on the /docs page), in /llms.txt and in docs/api.md is taken from here, so
 * none is hand-written. examples.spec.ts re-runs the engine and checks the
 * snapshot is still what the core produces (refresh: `npx vitest run --project server
 * src/lib/server/examples.spec.ts -u`, the `-u` last: it takes a value).
 */
import raw from './examples.snapshot.txt?raw';

/** ERC-20 `approve(0x…a11cE, 2^256−1)` on mainnet USDC: an unlimited approve. */
export const EXAMPLE_REQUEST = {
	method: 'eth_sendTransaction',
	params: [
		{
			from: '0x72b29e75ff34751c9c5e50e0090ef2065b2675e2',
			to: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
			value: '0x0',
			data: '0x095ea7b300000000000000000000000000000000000000000000000000000000000a11ceffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
			chainId: '0x1'
		}
	]
};

export interface Examples {
	note: string;
	request: typeof EXAMPLE_REQUEST;
	overview: Record<string, unknown>;
	/** The facts layer, whole: a headline, groups (essential, more), generic. */
	layerFacts: Record<string, unknown>;
	/** Every layer's headline. */
	layerHeadlines: Record<string, unknown>;
	brief: Record<string, unknown>;
	briefLead: Record<string, unknown>;
	gist: Record<string, unknown>;
	gistItem: Record<string, unknown>;
	accounts: unknown[];
	evidence: unknown[];
}

export const EXAMPLES: Examples = JSON.parse(raw);

/** Builds the examples from one engine run's report and evidence (examples.spec.ts). */
export function examplesFrom(
	report: { value: Record<string, unknown> },
	evidence: unknown[]
): Examples {
	const brief = report.value.brief as Record<string, unknown> & { lead: Record<string, unknown> };
	const gist = report.value.gist as Record<string, unknown> & { items: Record<string, unknown>[] };
	const layers = report.value.layers as Record<string, { headline: unknown }>;
	return {
		note: 'An offline server run (no network) of an unlimited USDC approve: nothing was read on chain, so the lines rest on the calldata and the gaps say why.',
		request: EXAMPLE_REQUEST,
		overview: report.value.overview as Record<string, unknown>,
		layerFacts: layers.facts as unknown as Record<string, unknown>,
		layerHeadlines: Object.fromEntries(
			['facts', 'simulation', 'declarations', 'interpretation', 'unknown'].map((k) => [
				k,
				layers[k]?.headline ?? null
			])
		),
		brief,
		briefLead: brief.lead,
		gist,
		gistItem: gist.items[0],
		accounts: report.value.accounts as unknown[],
		evidence: evidence.slice(0, 3)
	};
}
