import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUILTIN_CHAINS, BUILT_IN_NETWORKS, SHOWN_NETWORKS, chainLogo } from './networks';
import { en } from './i18n/messages/en';
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from './i18n/locales';

/**
 * The landing page's network list must be the wallet's (spec 080, SC-002).
 * Read straight from vela-core so the two cannot disagree silently again.
 */
const CORE = join(process.cwd(), '../../rust/crates/vela-core/src/app/network_admin.rs');

/** Every row of the core's table, in order, with the fields the site mirrors. */
function coreChains() {
	const text = readFileSync(CORE, 'utf8');
	const start = text.indexOf('pub const BUILTIN_CHAINS');
	const end = text.indexOf('\n];', start);
	const field = (entry: string, name: string) =>
		new RegExp(`\\b${name}:\\s*("([^"]*)"|[^,]+),`).exec(entry);
	const text_ = (entry: string, name: string) => field(entry, name)?.[2] ?? null;
	return text
		.slice(start, end)
		.split('NetBuiltinChain {')
		.slice(1)
		.map((entry) => ({
			name: text_(entry, 'display_name'),
			chainId: Number(field(entry, 'chain_id')?.[1]),
			nativeSymbol: text_(entry, 'native_symbol'),
			rpcUrl: text_(entry, 'rpc_url'),
			explorerUrl: text_(entry, 'explorer_url'),
			testnet: /testnet:\s*true/.test(entry),
			shownByDefault: /shown_by_default:\s*true/.test(entry)
		}));
}

/** The core's mainnets, in order, each with whether it is in a fresh profile's lists. */
function coreMainnets(): { chainId: number; shownByDefault: boolean }[] {
	return coreChains().filter((chain) => !chain.testnet);
}

describe('built-in networks', () => {
	it('mirror every row and field of vela-core BUILTIN_CHAINS, in order', () => {
		const core = coreChains();
		// Spec 111 D14: six mainnets and their six public testnets.
		expect(core.length).toBe(12);
		expect(BUILTIN_CHAINS).toEqual(core);
	});

	it('draw a bundled logo where the wallet ships one, and nothing fetched', () => {
		expect(chainLogo(1)).toMatch(/eip155-1\.png/);
		expect(chainLogo(1)).not.toMatch(/^https?:/);
		// Sepolia has no bundled logo: drawn with its initial, not a remote picture.
		expect(chainLogo(11155111)).toBeNull();
	});

	it('match vela-core BUILTIN_CHAINS mainnets, in order', () => {
		expect(BUILT_IN_NETWORKS.map((n) => n.chainId)).toEqual(coreMainnets().map((n) => n.chainId));
	});

	it('are shown by default exactly where vela-core shows them', () => {
		expect(BUILT_IN_NETWORKS.map((n) => n.shownByDefault)).toEqual(
			coreMainnets().map((n) => n.shownByDefault)
		);
		expect(SHOWN_NETWORKS.length).toBe(6);
	});

	it('are counted correctly in the English heading', () => {
		const count = String(SHOWN_NETWORKS.length);
		expect(en.home.networks.heading).toContain(count);
	});

	for (const locale of SUPPORTED_LOCALES) {
		if (locale === DEFAULT_LOCALE) continue;
		it(`are counted correctly in the ${locale} heading`, () => {
			const file = join(process.cwd(), `src/lib/i18n/messages/${locale}.json`);
			const heading = JSON.parse(readFileSync(file, 'utf8'))?.home?.networks?.heading;
			// An untranslated page falls back to English, which is checked above.
			if (heading === undefined) return expect(heading).toBeUndefined();
			expect(heading).toContain(String(SHOWN_NETWORKS.length));
		});
	}
});
