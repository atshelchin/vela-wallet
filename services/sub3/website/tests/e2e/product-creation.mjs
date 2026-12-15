// Merchant and product setup with the CLI (examples/cli/sub3.mjs) against the local stack. Run the stack first
// (`cd website && npm run dev -- --anvil`) and `cd examples/cli && npm ci`, then from the repository root:
//   node website/tests/e2e/product-creation.mjs
// It writes only to the local Anvil chain. demos.mjs reuses setupMerchant().
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createPublicClient, createWalletClient, http, parseUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { main } from '../../../examples/cli/sub3.mjs';

export const site = process.env.SUB3_SITE ?? 'http://localhost:5317';
export const api = process.env.SUB3_API ?? 'http://127.0.0.1:8317';
export const rpc = process.env.ANVIL ?? 'http://127.0.0.1:8547';
// Anvil's well-known development keys (accounts 4 and 5); never funded outside a local chain.
export const KEYS = [
	'0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a',
	'0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba'
];

export async function localNetwork() {
	const network = await fetch(`${api}/v1/network`).then((r) => r.json());
	assert.equal(network.environment, 'local', 'These tests only run against the local stack');
	const client = createPublicClient({ transport: http(rpc) });
	assert.equal(await client.getChainId(), network.chainId);
	return { network, client };
}

/** Mints mock stablecoin dollars to `address` from Anvil's first (unlocked) account. */
export async function fund(client, network, address, dollars) {
	const token = JSON.parse(
		await readFile(
			new URL('../../../contracts/out/MockStablecoin.sol/MockStablecoin.json', import.meta.url),
			'utf8'
		)
	);
	const [minter] = await client.request({ method: 'eth_accounts' });
	const wallet = createWalletClient({ account: minter, transport: http(rpc) });
	const hash = await wallet.writeContract({
		address: network.token,
		abi: token.abi,
		functionName: 'mint',
		args: [address, parseUnits(String(dollars), network.decimals ?? 6)],
		chain: null
	});
	await client.waitForTransactionReceipt({ hash });
}

/** Runs one CLI command line; returns { code, output }. */
export async function cli(args, key) {
	const lines = [];
	const error = console.error;
	console.error = (line) => lines.push(String(line));
	try {
		const code = await main(args, {
			env: {
				SUB3_ENVIRONMENT: 'local',
				SUB3_API: api,
				SUB3_SITE: site,
				SUB3_RPC_URL: rpc,
				...(key && { SUB3_PRIVATE_KEY: key })
			},
			log: (line) => lines.push(String(line))
		});
		return { code, output: lines.join('\n') };
	} finally {
		console.error = error;
	}
}

/** Registers a fresh merchant and creates `<handle>/app` with the CLI. Returns { handle, product, owner }. */
export async function setupMerchant(key = KEYS[0], items = []) {
	const { network, client } = await localNetwork();
	const owner = privateKeyToAccount(key).address;
	await fund(client, network, owner, 100);
	const handle = `e2e-${Date.now().toString(36)}`;
	let r = await cli(
		['merchant', 'register', handle, '--url', 'https://example.com', '--pay-to', owner, '--send'],
		key
	);
	assert.equal(r.code, 0, r.output);
	r = await cli(
		['product', 'create', `${handle}/app`, '--name', 'E2E App', ...items, '--send'],
		key
	);
	assert.equal(r.code, 0, r.output);
	return { handle, product: `${handle}/app`, owner, network, client };
}

async function run() {
	const { network, client } = await localNetwork();
	const key = KEYS[0];
	const owner = privateKeyToAccount(key).address;
	await fund(client, network, owner, 100);
	const handle = `e2e-${Date.now().toString(36)}`;
	const nonce = () => client.getTransactionCount({ address: owner });

	console.log('Validation fails before any request or transaction');
	const before = await nonce();
	assert.equal(
		(await cli(['merchant', 'register', 'No', '--url', 'https://x.com', '--pay-to', owner], key))
			.code,
		2
	);
	assert.equal(
		(await cli(['product', 'create', 'acme/app', '--name', 'x', '--tier', 'pro:1:0.05'], key)).code,
		2
	);

	console.log('Register: simulation sends nothing; --send approves the fee and registers');
	const register = [
		'merchant',
		'register',
		handle,
		'--url',
		'https://example.com',
		'--pay-to',
		owner
	];
	let r = await cli(register, key);
	assert.equal(r.code, 0, r.output);
	assert.match(r.output, /Nothing was sent/);
	assert.equal(await nonce(), before);
	r = await cli([...register, '--send'], key);
	assert.equal(r.code, 0, r.output);
	const merchant = await fetch(`${api}/v1/merchants/${handle}`).then((res) => res.json());
	assert.equal(merchant.owner.toLowerCase(), owner.toLowerCase());
	assert.equal((await cli(register, key)).code, 1, 'a handle is registered once');

	console.log('Product with every kind of item');
	const create = [
		'product',
		'create',
		`${handle}/app`,
		'--name',
		'E2E App',
		'--tier',
		'basic:1:4.99:Basic',
		'--tier',
		'pro:2:20:Pro',
		'--lifetime',
		'forever:99:Forever',
		'--pack',
		'credits:5:1000:1000 credits'
	];
	r = await cli(create, key);
	assert.equal(r.code, 0, r.output);
	assert.match(r.output, /\$4\.99\/month, \$49\.90\/year/);
	r = await cli([...create, '--send'], key);
	assert.equal(r.code, 0, r.output);
	const product = await fetch(`${api}/v1/products/${handle}/app`).then((res) => res.json());
	const decimals = network.decimals ?? 6;
	assert.deepEqual(
		product.items.map((i) => [i.key, i.kind, i.level, i.priceUnits, i.credits, i.active]),
		[
			['basic', 'tier', 1, String(parseUnits('4.99', decimals)), '0', true],
			['pro', 'tier', 2, String(parseUnits('20', decimals)), '0', true],
			['forever', 'lifetime', 0, String(parseUnits('99', decimals)), '0', true],
			['credits', 'pack', 0, String(parseUnits('5', decimals)), '1000', true]
		]
	);
	assert.equal((await cli(create, key)).code, 1, 'a product key is created once');

	console.log('Items change, are disabled, never change kind; only the owner can');
	assert.equal(
		(await cli(['item', 'set', `${handle}/app`, 'tier', 'pro:2:25:Pro', '--send'], key)).code,
		0
	);
	assert.equal((await cli(['item', 'disable', `${handle}/app`, 'basic', '--send'], key)).code, 0);
	assert.equal((await cli(['item', 'set', `${handle}/app`, 'pack', 'pro:1:1'], key)).code, 1);
	assert.equal((await cli(['item', 'set', `${handle}/app`, 'tier', 'max:3:50'], KEYS[1])).code, 1);
	const items = (await fetch(`${api}/v1/products/${handle}/app`).then((res) => res.json())).items;
	assert.equal(items.find((i) => i.key === 'pro').priceUnits, String(parseUnits('25', decimals)));
	assert.equal(items.find((i) => i.key === 'basic').active, false);

	console.log('The site serves the CLI and the examples');
	const served = await fetch(`${site}/sub3.mjs`).then((res) => res.text());
	assert.match(served, /^const abi = \[/m);
	assert.match(served, /^const DEFAULT_ENVIRONMENT = 'local';$/m);
	const index = await fetch(`${site}/examples.txt`).then((res) => res.text());
	assert(index.includes('/examples/cli/sub3.mjs') && index.includes('/examples/node/sub3.mjs'));
	assert.equal((await fetch(`${site}/examples/node/.env`)).status, 404);
	assert((await fetch(`${site}/llms.txt`).then((res) => res.text())).includes('/v1/access'));

	console.log(
		'PASS: CLI validation, simulation, register/create/set/disable broadcast, ownership and served files'
	);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await run();
