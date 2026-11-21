import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMEOUT, timeoutFor } from './timeouts.ts';

const A = `0x${'aB'.repeat(20)}`;

describe('timeoutFor', () => {
	it('gives every profile read the short wait', () => {
		for (const url of [
			`https://eth.blockscout.com/api/v2/addresses/${A}`,
			`https://eth.blockscout.com/api/v2/addresses/${A}/tokens?type=ERC-20`,
			`https://explorer.testnet.arc.io/api/v2/addresses/${A}/transactions?sort=block_number&order=asc`,
			`https://sourcify.dev/server/v2/contract/1/${A}?fields=deployment`,
			`https://api.gopluslabs.io/api/v1/address_security/${A}?chain_id=1`
		]) {
			expect(timeoutFor(url), url).toBe(5_000);
		}
	});

	it('keeps the long wait for sources, RPCs and everything else', () => {
		for (const url of [
			`https://sourcify.dev/server/v2/contract/1/${A}?fields=stdJsonInput,compilation,abi,proxyResolution`,
			`https://eth.blockscout.com/api/v2/smart-contracts/${A}`,
			'https://ethereum-rpc.publicnode.com',
			'https://raw.githubusercontent.com/ethereum/clear-signing-erc7730-registry/master/index.calldata.json'
		]) {
			expect(timeoutFor(url), url).toBe(DEFAULT_TIMEOUT);
		}
	});
});
