// End to end: a request simulated in revm (in the browser's wasm core)
// against state a stubbed node serves at one block.
import { expect, test } from '@playwright/test';
import { inspect, network, rpc } from './e2e-helpers.ts';

const SIGNER = '0x1111111111111111111111111111111111111111';
const RECIPIENT = '0x2222222222222222222222222222222222222222';
const ONE_ETH = '0xde0b6b3a7640000';

const node = rpc(
	() => '0x',
	(call) => {
		switch (call.method) {
			case 'eth_getBlockByNumber':
				return {
					number: '0x100',
					hash: `0x${'01'.repeat(32)}`,
					parentHash: `0x${'02'.repeat(32)}`,
					baseFeePerGas: '0x1',
					timestamp: '0x6b49d200',
					gasLimit: '0x2aea540',
					miner: `0x${'00'.repeat(20)}`,
					mixHash: `0x${'00'.repeat(32)}`
				} as unknown as string;
			case 'eth_getBalance':
				return String(call.params[0]).toLowerCase() === SIGNER ? '0x1bc16d674ec80000' : '0x0';
			case 'eth_getTransactionCount':
				return String(call.params[0]).toLowerCase() === SIGNER ? '0x5' : '0x0';
			default:
				return undefined;
		}
	}
);

test('a transfer is simulated: who loses and gains what, and what that rests on', async ({
	page
}) => {
	await network(page, { 'ethereum-rpc.publicnode.com': node });
	await page.goto('/inspect');
	await inspect(page, {
		method: 'eth_sendTransaction',
		params: [{ from: SIGNER, to: RECIPIENT, value: ONE_ETH, chainId: '0x1' }]
	});

	const sim = page.getByTestId('simulation');
	const changes = sim.getByTestId('observed');
	await expect(changes.locator('tbody tr').first()).toContainText('(you)');
	await expect(changes.locator('tbody tr').first()).toContainText('-1');
	await expect(changes.locator('tbody tr').nth(1)).toContainText('+1');
	// Each value says how it is known.
	await expect(changes.locator('tbody tr').first().getByTestId('basis')).toContainText(
		"simulated: the account's balance, on the state of block 256"
	);
	await expect(sim.getByTestId('facts').getByTestId('basis').first()).toContainText(
		'RPC, not proven'
	);
	await expect(sim.getByTestId('facts')).toContainText('every read is pinned to that hash');
	await expect(sim.getByTestId('facts')).toContainText('block 257');
	await expect(sim.getByTestId('risks')).toContainText('None observed');
	await expect(sim.getByTestId('heuristics')).toContainText(
		'Assets leave your account and nothing comes back'
	);
	await expect(sim.getByTestId('unsupported')).toContainText('Fees, nonce and block');
	await expect(sim.getByTestId('inferences')).toContainText('What a simulation cannot promise');
});

test('without a sender, the simulation says why it did not run', async ({ page }) => {
	await network(page, { 'ethereum-rpc.publicnode.com': node });
	await page.goto('/inspect');
	await inspect(page, {
		method: 'eth_sendTransaction',
		params: [{ to: RECIPIENT, value: ONE_ETH, chainId: '0x1' }]
	});
	await expect(page.getByTestId('simulation').getByTestId('skipped')).toHaveText(
		'Not simulated: the transaction names no sender (from), and a simulation needs one.'
	);
});

test('a deployment shows its contract, and its address is computed from the nonce', async ({
	page
}) => {
	await network(page, { 'ethereum-rpc.publicnode.com': node });
	await page.goto('/inspect');
	await inspect(page, {
		method: 'eth_sendTransaction',
		// Init code deploying 10 bytes; the node reports nonce 5 for the signer.
		params: [
			{
				from: SIGNER,
				data: '0x69602a60005260206000f3600052600a6016f3',
				nonce: '0x5',
				chainId: '0x1'
			}
		]
	});
	const sim = page.getByTestId('simulation');
	const created = sim.getByTestId('created');
	const row = created.locator('tbody tr').first();
	await expect(row).toContainText('0xa0bcb2140dce5cf8dd708c6c2174248b8e4279c0');
	await expect(row).toContainText('CREATE by the transaction itself');
	await expect(row).toContainText('created: 10 bytes of code');
	await expect(row.getByTestId('basis')).toContainText('simulated');
	await expect(sim.getByTestId('facts')).toContainText(
		'0xa0bcb2140dce5cf8dd708c6c2174248b8e4279c0 (if the transaction is included)'
	);
	await expect(sim.getByTestId('facts')).toContainText(
		"computed here from the sender and the request's nonce 5"
	);
});
