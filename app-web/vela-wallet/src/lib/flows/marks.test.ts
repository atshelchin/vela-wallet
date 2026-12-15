/**
 * The core's mark vectors (`rust/crates/vela-core/tests/vectors/marks.json`),
 * replayed through THIS shell's Marks module: the core asked, its answer
 * drawn, its bundle-relative logo served from the page's own origin. The
 * core's conformance test, the wasm verifier and the Kotlin and Swift
 * harnesses replay the same file, so a mark that differs between two
 * platforms fails somewhere.
 */
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initSync } from '../../../../../rust/pkg-web/vela_core.js';
import { WASM_URL } from '../../../../../rust/pkg-web/vela_core_wasm_url.js';
import type { MarkView } from '#lib/core/generated/MarkView.ts';
import { nativeSymbol } from '#lib/services/networks.ts';
import { chainColor } from '#lib/wallet/fixtures.ts';
import { tokenGlyph } from '#lib/wallet/token-glyph.ts';
import {
	bundledLogoUrl,
	chainLogoURL,
	chainMark,
	chainMarkView,
	tokenMarkFor,
	tokenMarkView
} from './marks';
import type { TokenMarkModel } from './model';

type Case =
	| {
			name: string;
			fn: 'token_mark';
			input: { chain_id: number; symbol: string; token_address: string | null };
			expect: MarkView;
	  }
	| {
			name: string;
			fn: 'chain_mark';
			input: { chain_id: number; native_symbol: string };
			expect: MarkView;
	  }
	| {
			name: string;
			fn: 'chain_logo_asset';
			input: { chain_id: number };
			expect: { value: string | null };
	  };

const VECTORS = JSON.parse(
	readFileSync('../../rust/crates/vela-core/tests/vectors/marks.json', 'utf8')
) as { suite: string; cases: Case[] };

beforeAll(() => {
	initSync({ module: readFileSync(`../../assets/wasm${WASM_URL}`) });
});

/** What the circle is told to draw for the core's answer. */
function drawn(view: MarkView, ticker: string, chainId: number): TokenMarkModel {
	return {
		ticker,
		badgeColor: chainColor(view.badge_chain_id ?? chainId),
		logoUrls: view.logo_asset === null ? undefined : [`/${view.logo_asset}`],
		badgeLogoUrl: view.badge_logo_asset === null ? undefined : `/${view.badge_logo_asset}`,
		badgeHidden: view.badge_chain_id === null
	};
}

describe('marks.json, through the web shell', () => {
	it('is the core\'s "marks" suite, and every case has an arm here', () => {
		expect(VECTORS.suite).toBe('marks');
		expect(VECTORS.cases.length).toBeGreaterThanOrEqual(36);
		const arms = new Set(['token_mark', 'chain_mark', 'chain_logo_asset']);
		expect(VECTORS.cases.filter((c) => !arms.has(c.fn)).map((c) => c.name)).toEqual([]);
	});

	for (const c of VECTORS.cases) {
		it(c.name, () => {
			if (c.fn === 'token_mark') {
				const { chain_id, symbol, token_address } = c.input;
				expect(tokenMarkView(chain_id, symbol, token_address)).toEqual(c.expect);
				expect(tokenMarkFor(chain_id, symbol, token_address)).toEqual(
					drawn(c.expect, symbol, chain_id)
				);
				// The circle draws its own letters (fixtures ask the core nothing);
				// they are the core's.
				expect(tokenGlyph(symbol)).toBe(c.expect.glyph);
			} else if (c.fn === 'chain_mark') {
				const { chain_id, native_symbol } = c.input;
				expect(chainMarkView(chain_id, native_symbol)).toEqual(c.expect);
				// The screens name the coin from the network list; the logo and
				// the absent badge are the network's either way.
				expect(chainMark(chain_id)).toEqual(drawn(c.expect, nativeSymbol(chain_id), chain_id));
				expect(tokenGlyph(native_symbol)).toBe(c.expect.glyph);
			} else {
				const value = c.expect.value;
				expect(chainLogoURL(c.input.chain_id)).toBe(value === null ? undefined : `/${value}`);
			}
		});
	}
});

describe('the bundled logos', () => {
	it('every logo the core names ships in the build (assets/logos, mirrored into static/)', () => {
		const named = new Set<string>();
		for (const c of VECTORS.cases) {
			if (c.fn === 'chain_logo_asset') {
				if (c.expect.value !== null) named.add(c.expect.value);
			} else {
				if (c.expect.logo_asset !== null) named.add(c.expect.logo_asset);
				if (c.expect.badge_logo_asset !== null) named.add(c.expect.badge_logo_asset);
			}
		}
		expect(named.size).toBeGreaterThan(0);
		for (const asset of named) expect(existsSync(`../../assets/${asset}`), asset).toBe(true);
	});

	it('is served from the page’s own origin, never a data service', () => {
		expect(bundledLogoUrl('logos/chains/eip155-1.png')).toBe('/logos/chains/eip155-1.png');
		expect(chainLogoURL(56)).toBe('/logos/chains/eip155-56.png');
	});
});

describe('the kind rule', () => {
	it('a network wears its own logo, never its coin’s: Base is Base, ETH on Base is Ethereum', () => {
		const network = chainMark(8453);
		expect(network.logoUrls).toEqual(['/logos/chains/eip155-8453.png']);
		expect(network.badgeHidden).toBe(true);
		const coin = tokenMarkFor(8453, 'ETH', null);
		expect(coin.logoUrls).toEqual(['/logos/chains/eip155-1.png']);
		expect(coin.badgeHidden).toBe(false);
	});

	it('chain 0 asks for nothing', () => {
		expect(chainLogoURL(0)).toBeUndefined();
		expect(chainMark(0).logoUrls).toBeUndefined();
	});
});
