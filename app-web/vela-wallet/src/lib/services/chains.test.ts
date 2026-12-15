/**
 * The network table's names are the core's (spec 111): a built-in network is
 * named by `builtin_network_display_name`, and the table's `displayName`
 * stands in only for a frame drawn before the wasm has loaded — so the two
 * must say the same thing for every network Vela ships.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it } from 'vitest';
import { builtinNetworkDisplayName } from '#lib/core/kernels.ts';
import { CHAINS } from './chains';
import { namedChain } from './networks';

describe('built-in network names', () => {
	it('the table says what the core says, for every network', () => {
		for (const chain of CHAINS) {
			expect(chain.displayName, String(chain.chainId)).toBe(
				builtinNetworkDisplayName(chain.chainId)
			);
		}
	});

	it('a network is named by the core once it is loaded', () => {
		expect(namedChain(1)).toBe(builtinNetworkDisplayName(1));
		expect(namedChain(31_337)).toBeUndefined();
	});
});
