// examples/node in a real browser against the local stack: the hosted /login and /checkout pages, the example
// backend and its SQLite ledger. Run the Anvil stack first (`cd website && npm run dev -- --anvil`), install the examples
// (`cd examples/node && npm ci`, `cd examples/cli && npm ci`) and Playwright Chromium, then from the root:
//   node website/tests/e2e/demos.mjs
// Writes only to the local Anvil chain.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import {
	createWalletClient,
	erc20Abi,
	http,
	keccak256,
	parseUnits,
	stringToHex,
	toHex
} from 'viem';
import abi from '../../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };
import { api, fund, rpc, setupMerchant, site } from './product-creation.mjs';
import { app } from '../../../examples/node/server.mjs';
import { configuration } from '../../../examples/node/config.mjs';

const dir = await mkdtemp(join(tmpdir(), 'sub3-demo-'));
let browser;
let demo;
try {
	console.log('Merchant and product through the CLI');
	const { product, network, client } = await setupMerchant(undefined, [
		...['--tier', 'basic:1:1:Basic', '--tier', 'pro:2:2:Pro'],
		...['--lifetime', 'forever:3:Forever', '--pack', 'credits:1:200:Credits']
	]);
	const accounts = await client.request({ method: 'eth_accounts' });
	const buyer = accounts[6]; // unlocked on Anvil; the injected wallet below signs with it
	await fund(client, network, buyer, 100);

	const port = 3900 + Math.floor(Math.random() * 90);
	const origin = `http://127.0.0.1:${port}`;
	const config = configuration({
		SUB3_ENVIRONMENT: 'local',
		SUB3_PRODUCT: product,
		SUB3_API: api,
		SUB3_SITE: site,
		APP_ORIGIN: origin,
		DATABASE: join(dir, 'demo.sqlite')
	});
	demo = app(config);
	await new Promise((done) => demo.server.listen(port, '127.0.0.1', done));

	browser = await chromium.launch({ headless: true });
	const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
	await context.exposeBinding('__wallet', async (_source, method, params) => {
		if (['eth_accounts', 'eth_requestAccounts'].includes(method)) return [buyer];
		if (method === 'wallet_getCapabilities') throw new Error('unsupported');
		if (method === 'wallet_switchEthereumChain') return null;
		return client.request({ method, params });
	});
	await context.addInitScript(() => {
		const provider = {
			request: ({ method, params }) => window.__wallet(method, params),
			on() {},
			removeListener() {}
		};
		window.ethereum = provider;
		const info = {
			uuid: crypto.randomUUID(),
			name: 'Test Wallet',
			icon: '',
			rdns: 'dev.sub3.test'
		};
		const announce = () =>
			window.dispatchEvent(
				new CustomEvent('eip6963:announceProvider', { detail: { info, provider } })
			);
		window.addEventListener('eip6963:requestProvider', announce);
		announce();
	});
	const errors = [];
	const page = await context.newPage();
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(origin);
	// The example redirects by default; this test drives the hosted pages as popups (its "popup" setting).
	await page.getByLabel('Open sub3 in a popup instead').check();

	console.log('Sign in through the hosted page; the backend verifies the JWT');
	const login = context.waitForEvent('page');
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
	await (await login).getByRole('button', { name: /Test Wallet/ }).click();
	await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor({ timeout: 30_000 });
	const token = await page.evaluate(() => sessionStorage.getItem('session'));
	assert(token);
	async function call(path, body) {
		const response = await fetch(origin + path, {
			method: body ? 'POST' : 'GET',
			headers: {
				authorization: `Bearer ${token}`,
				'content-type': 'application/json',
				'idempotency-key': crypto.randomUUID()
			},
			body: body && JSON.stringify(body)
		});
		return { status: response.status, body: await response.json() };
	}
	const account = async () => (await call('/api/account')).body;
	const idle = () => page.waitForFunction(() => !document.querySelector('#run').disabled);

	async function purchase(item, label, { upgrade = false } = {}) {
		const popup = context.waitForEvent('page');
		await page
			.locator('.item')
			.filter({ has: page.locator('strong', { hasText: item }) })
			.getByRole('button', { name: label, exact: true })
			.click();
		const checkout = await popup;
		await checkout.getByRole('button', { name: /Test Wallet/ }).click();
		const pay = checkout.getByRole('button', { name: /^Pay \$/ });
		if (upgrade) {
			await pay.waitFor();
			assert.equal(await pay.isDisabled(), true, 'an upgrade needs the acknowledgement first');
			await checkout.getByRole('checkbox', { name: /I understand/ }).check();
		}
		await pay.click();
		await checkout.waitForEvent('close', { timeout: 60_000 });
		await idle();
	}

	console.log('Basic for a month: allowance per cycle, no Pro feature');
	await purchase('Basic', 'Subscribe: 1 month');
	let state = await account();
	assert.equal(state.tier, 'basic');
	assert.equal(state.allowance, '10');
	const firstCycle = state.cycle;
	assert.equal((await call('/api/run', { text: 'a' })).status, 200);
	assert.equal((await call('/api/run', { text: 'b' })).status, 200);
	assert.equal((await call('/api/run', { text: 'c', premium: true })).status, 403);
	assert.equal((await account()).allowance, '8');

	console.log('A credit pack, then a 12-month renewal that keeps the cycle');
	await purchase('Credits', 'Buy');
	assert.equal((await account()).credits, '200');
	const endBefore = (await account()).end;
	await purchase('Basic', 'Renew: 12 months');
	state = await account();
	assert(state.end > endBefore);
	assert.equal(state.cycle, firstCycle);
	assert.equal(state.allowance, '8');

	console.log('Upgrade to Pro: new cycle, full allowance, credits kept');
	await purchase('Pro', 'Upgrade: 1 month', { upgrade: true });
	state = await account();
	assert.equal(state.tier, 'pro');
	assert.notEqual(state.cycle, firstCycle);
	assert.equal(state.allowance, '100');
	assert.equal(state.credits, '200');
	assert.equal((await call('/api/run', { text: 'pro', premium: true })).status, 200);
	const basicButton = page
		.locator('.item')
		.filter({ has: page.locator('strong', { hasText: 'Basic' }) })
		.getByRole('button')
		.first();
	assert.match(await basicButton.textContent(), /^After /);
	assert.equal(await basicButton.isDisabled(), true);

	console.log('Lifetime item');
	await purchase('Forever', 'Buy');
	assert.deepEqual((await account()).lifetime, ['forever']);

	console.log('A pack paid without the app (lost result) is recovered once by Refresh');
	const wallet = createWalletClient({ account: buyer, transport: http(rpc) });
	const price = parseUnits('1', network.decimals ?? 6);
	for (const [address, functionName, args, callAbi] of [
		[network.token, 'approve', [network.contract, price], erc20Abi],
		[
			network.contract,
			'buyPack',
			[
				keccak256(stringToHex(product)),
				keccak256(stringToHex('credits')),
				1,
				buyer,
				price,
				200n,
				toHex(Date.now(), { size: 32 })
			],
			abi
		]
	]) {
		const hash = await wallet.writeContract({
			address,
			abi: callAbi,
			functionName,
			args,
			chain: null
		});
		await client.waitForTransactionReceipt({ hash });
	}
	for (let i = 0; i < 3; i++) {
		await page.getByRole('button', { name: 'Refresh', exact: true }).click();
		await idle();
	}
	assert.equal((await account()).credits, '400');

	console.log('After Pro expires: no tier, credits and the lifetime item remain');
	await client.request({ method: 'evm_increaseTime', params: [toHex(31 * 86400)] });
	await client.request({ method: 'evm_mine', params: [] });
	state = (await call('/api/refresh', {})).body;
	assert.equal(state.tier, null);
	assert.equal(state.allowance, '0');
	assert.equal(state.credits, '400');
	assert.equal(state.premium, true);
	assert.equal((await call('/api/run', { text: 'credits' })).status, 200);
	assert.equal((await account()).credits, '399');

	assert.deepEqual(errors, []);
	await page.screenshot({ path: join(dir, 'demo.png'), fullPage: true });
	console.log(
		'PASS: hosted sign-in and checkout, access cache refresh, allowance cycles, renewal, upgrade, lifetime, packs once, recovery, expiry'
	);
} finally {
	await browser?.close();
	if (demo) await new Promise((done) => demo.server.close(done));
	await rm(dir, { recursive: true, force: true });
}
