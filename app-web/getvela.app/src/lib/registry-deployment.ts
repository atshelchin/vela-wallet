/**
 * Is a registry contract there at all, on a given chain?
 *
 * The passkey registry is deployed through the deterministic CREATE2
 * deployer, so it has the same address on every chain — which is exactly why
 * "is there code here?" has to be asked per chain before a list is read: an
 * empty answer from an address with no contract is not "no wallets".
 */
import type { ChainClient } from './evm';

export type Deployment = 'deployed' | 'not-deployed';

/**
 * Whether the contract at `address` has code on this client's chain. Only a
 * well-formed `"0x"` answer counts as "not deployed"; anything malformed (some
 * public nodes answer errors inside `result`) throws, so a broken RPC reads as
 * "couldn't check", never as "not deployed".
 */
export async function registryDeployment(
	client: ChainClient,
	address: `0x${string}`
): Promise<Deployment> {
	return (await hasCode(client, address)) ? 'deployed' : 'not-deployed';
}

/** Whether any contract lives at `address` on this chain. Only a well-formed
 *  `"0x"` answer is "no"; a malformed answer throws. */
export async function hasCode(client: ChainClient, address: `0x${string}`): Promise<boolean> {
	const code = await client.request({ method: 'eth_getCode', params: [address, 'latest'] });
	if (typeof code !== 'string' || !/^0x([0-9a-fA-F]{2})*$/.test(code)) {
		throw new Error('malformed eth_getCode answer');
	}
	return code !== '0x';
}
