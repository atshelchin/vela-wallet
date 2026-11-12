// Isolated local integration test: forge build && (cd server && worker-build --release), then
// node website/tests/e2e/demos.mjs from the root. Requires Anvil and Playwright Chromium. No remote writes or secrets.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
	createPublicClient,
	createWalletClient,
	http,
	keccak256,
	encodeAbiParameters,
	parseAbiParameters,
	toBytes,
	toHex
} from 'viem';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const dir = await realpath(await mkdtemp(join(tmpdir(), 'sub3-credits-')));
const children = [];
const logs = [];
let browser;
let demo;
function start(cmd, args, cwd, extraEnv = {}) {
	const child = spawn(cmd, args, {
		cwd,
		detached: true,
		stdio: ['ignore', 'pipe', 'pipe'],
		env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...extraEnv }
	});
	children.push(child);
	child.stdout.on('data', (s) => logs.push(String(s)));
	child.stderr.on('data', (s) => logs.push(String(s)));
	return child;
}
async function freePort() {
	const server = createServer().listen(0, '127.0.0.1');
	await once(server, 'listening');
	const port = server.address().port;
	await new Promise((done) => server.close(done));
	return port;
}
async function ready(url, child, rpc = false) {
	for (let i = 0; i < 200; i++) {
		if (child.exitCode !== null) throw new Error(logs.join(''));
		if (
			await fetch(
				url,
				rpc
					? {
							method: 'POST',
							headers: { 'content-type': 'application/json' },
							body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] })
						}
					: undefined
			)
				.then((r) => r.ok)
				.catch(() => false)
		)
			return;
		await new Promise((done) => setTimeout(done, 100));
	}
	throw new Error(`Timed out: ${url}\n${logs.join('')}`);
}
try {
	const [rpcPort, apiPort, sitePort] = await Promise.all([freePort(), freePort(), freePort()]);
	const rpcUrl = `http://127.0.0.1:${rpcPort}`;
	const api = `http://127.0.0.1:${apiPort}`;
	const site = `http://127.0.0.1:${sitePort}`;
	const anvil = start('anvil', ['--port', String(rpcPort), '--silent'], dir);
	await ready(rpcUrl, anvil, true);
	const client = createPublicClient({ transport: http(rpcUrl) });
	const [dev, , treasury] = await client.request({ method: 'eth_accounts' });
	const wallet = createWalletClient({ account: dev, transport: http(rpcUrl) });
	const artifact = async (name) =>
		JSON.parse(await readFile(resolve(root, `contracts/out/${name}.sol/${name}.json`), 'utf8'));
	const tokenArtifact = await artifact('MockStablecoin');
	const checkoutArtifact = await artifact('Sub3Checkout');
	async function deploy(artifact, args) {
		const hash = await wallet.deployContract({
			abi: artifact.abi,
			bytecode: artifact.bytecode.object,
			args,
			chain: null
		});
		return (await client.waitForTransactionReceipt({ hash })).contractAddress;
	}
	const token = await deploy(tokenArtifact, [6]);
	const contract = await deploy(checkoutArtifact, [token, treasury, dev]);
	const legacy = await deploy(checkoutArtifact, [token, treasury, dev]);
	async function send(address, abi, functionName, args) {
		const hash = await wallet.writeContract({ address, abi, functionName, args, chain: null });
		return client.waitForTransactionReceipt({ hash });
	}
	const read = (address, functionName, args) =>
		client.readContract({ address, abi: checkoutArtifact.abi, functionName, args });
	await send(token, tokenArtifact.abi, 'mint', [dev, 1000_000_000n]);
	const config = join(dir, 'wrangler.json');
	await writeFile(
		config,
		JSON.stringify({
			name: 'sub3-credits-local',
			main: resolve(root, 'server/build/worker/shim.mjs'),
			compatibility_date: '2026-05-01',
			durable_objects: { bindings: [{ name: 'ROOMS', class_name: 'Room' }] },
			migrations: [{ tag: 'v1', new_sqlite_classes: ['Room'] }],
			vars: {
				SITE_ORIGIN: site,
				AUTH_SECRET: 'local-demo-only',
				JWT_KEYS: JSON.stringify([{ kid: 'demo', seed: '07'.repeat(32) }]),
				RPC_31337: rpcUrl,
				CHAINS: JSON.stringify([
					{
						id: 31337,
						name: 'Anvil',
						symbol: 'mUSD',
						token,
						contract,
						creditPacks: true,
						memberships: true,
						legacyContracts: [legacy],
						purchaseConfirmations: 1
					}
				])
			}
		})
	);
	const worker = start(
		resolve(root, 'website/node_modules/.bin/wrangler'),
		[
			'dev',
			'--config',
			config,
			'--local',
			'--port',
			String(apiPort),
			'--inspector-port',
			'0',
			'--log-level',
			'error'
		],
		dir
	);
	await ready(api, worker);
	const vite = start(
		resolve(root, 'website/node_modules/.bin/vite'),
		['dev', '--host', '127.0.0.1', '--port', String(sitePort)],
		resolve(root, 'website'),
		{ PUBLIC_SUB3_API: api, PUBLIC_SUB3_SITE: site, SUB3_KIT_OUT_DIR: join(dir, 'svelte-kit') }
	);
	await ready(site, vite);
	browser = await chromium.launch({ headless: true });
	const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
	await context.exposeBinding('__wallet', async (_source, method, params) => {
		if (['eth_accounts', 'eth_requestAccounts'].includes(method)) return [dev];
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
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	console.log('Create Basic / Pro / credits as a membership product');
	const index = await fetch(`${site}/examples.txt`).then((r) => r.text());
	assert(index.includes('/examples/node/README.md'));
	assert(
		(await fetch(`${site}/examples/node/ledger.mjs`).then((r) => r.text())).includes(
			'BEGIN IMMEDIATE'
		)
	);
	assert.equal((await fetch(`${site}/examples/node/.env`)).status, 404);
	await page.goto(`${site}/dashboard`);
	await page.getByRole('button', { name: /Test Wallet/ }).click();
	await page.getByRole('button', { name: 'New product', exact: true }).click();
	await page.locator('#name').fill('Membership demo');
	const first = page.locator('.plan-row').first();
	await first.getByLabel('Plan name', { exact: true }).fill('Basic');
	await page.getByRole('button', { name: '+ Add a plan', exact: true }).click();
	const pro = page.locator('.plan-row').nth(1);
	await pro.getByLabel('Plan name', { exact: true }).fill('Pro');
	await pro.getByLabel('Price (USDC)').fill('10.00');
	await page.getByRole('button', { name: '+ Add a plan', exact: true }).click();
	const pack = page.locator('.plan-row').nth(2);
	await pack.getByLabel('Plan name', { exact: true }).fill('Credits 200');
	await pack.getByLabel('Price (USDC)').fill('1.00');
	await pack.getByLabel('Plan type').selectOption('credits');
	await pack.getByLabel('Credits per pack').fill('200');
	await page.getByRole('button', { name: 'Create product', exact: true }).click();
	await page
		.locator('button.product')
		.filter({ hasText: 'Membership demo' })
		.waitFor({ timeout: 30_000 });
	await page.locator('button.product').filter({ hasText: 'Membership demo' }).click();
	const product = (await page.locator('code.break').textContent()).trim();
	const basicId = keccak256(toBytes('basic'));
	const proId = keccak256(toBytes('pro'));
	const { app } = await import('../../../examples/node/server.mjs');
	const { configuration } = await import('../../../examples/node/config.mjs');
	const appPort = await freePort();
	const origin = `http://127.0.0.1:${appPort}`;
	const cfg = configuration({
		SUB3_ENVIRONMENT: 'local',
		SUB3_CHAIN_ID: '31337',
		SUB3_API: api,
		SUB3_SITE: site,
		SUB3_PRODUCT: product,
		APP_ORIGIN: origin,
		PORT: String(appPort),
		DATABASE: join(dir, 'demo.sqlite'),
		DEMO_MODE: 'hybrid'
	});
	cfg.planAllowances[basicId] = '2';
	cfg.planAllowances[proId] = '5';
	demo = app(cfg);
	await new Promise((done) => demo.server.listen(appPort, '127.0.0.1', done));
	const business = await context.newPage();
	business.on('pageerror', (error) => errors.push(error.message));
	await business.goto(origin);
	console.log('Sign in through the real hosted page and verify JWT at the business backend');
	const loginEvent = context.waitForEvent('page');
	await business.getByRole('button', { name: 'Sign in', exact: true }).click();
	const login = await loginEvent;
	await login.getByRole('button', { name: /Test Wallet/ }).click();
	await business
		.getByRole('button', { name: 'Sign out', exact: true })
		.waitFor({ timeout: 30_000 });
	const authToken = await business.evaluate(() => sessionStorage.getItem('demo.session'));
	assert(authToken);
	async function call(path, input, id) {
		const response = await fetch(origin + path, {
			method: input ? 'POST' : 'GET',
			headers: {
				Authorization: `Bearer ${authToken}`,
				...(input ? { 'content-type': 'application/json' } : {}),
				...(id ? { 'idempotency-key': id } : {})
			},
			...(input ? { body: JSON.stringify(input) } : {})
		});
		return { status: response.status, body: await response.json() };
	}
	async function purchase(name, button, upgrade = false, periods = 1) {
		const event = context.waitForEvent('page');
		await business
			.locator('.plan')
			.filter({ has: business.locator('strong', { hasText: name }) })
			.getByRole('button', { name: button, exact: true })
			.click();
		const checkout = await event;
		await checkout.getByRole('button', { name: /Test Wallet/ }).click();
		if (periods !== 1)
			await checkout.getByRole('radio', { name: `${periods}×`, exact: true }).click();
		const pay = checkout.getByRole('button', { name: /^Pay \$/ });
		if (upgrade) {
			assert.equal(await pay.isDisabled(), true);
			await checkout.getByRole('checkbox', { name: /I understand/ }).check();
		}
		await pay.click();
		await checkout.waitForEvent('close', { timeout: 30_000 });
		await business.getByRole('button', { name: 'Refresh balance', exact: true }).click();
		await business.waitForFunction(() => !document.querySelector('#refresh').disabled);
	}
	console.log('First subscription, exhausted allowance and a credit pack');
	await purchase('Basic', 'Subscribe');
	let state = (await call('/api/account')).body;
	assert.equal(state.balances.allowance, '2');
	const originalCycle = state.balances.cycleId;
	assert.equal(
		(await call('/api/run', { text: 'premium', premium: true }, 'premium-blocked')).status,
		403
	);
	for (const id of ['usage-first', 'usage-second'])
		assert.equal((await call('/api/run', { text: 'hello' }, id)).status, 200);
	assert.equal((await call('/api/run', { text: 'exhausted' }, 'usage-third')).status, 402);
	await purchase('Credits 200', 'Buy credits');
	state = (await call('/api/account')).body;
	assert.equal(state.balances.purchased, '200');
	assert.equal(state.balances.cycleId, originalCycle);
	assert.equal((await call('/api/run', { text: 'paid usage' }, 'paid-usage')).status, 200);
	assert.equal((await call('/api/account')).body.balances.purchased, '199');
	console.log(
		'Renewal preserves the spent allowance; upgrade starts a new cycle and keeps purchased credits'
	);
	await purchase('Basic', 'Renew', false, 3);
	state = (await call('/api/account')).body;
	assert.equal(state.balances.allowance, '0');
	assert.equal(state.balances.cycleId, originalCycle);
	console.log('A prepaid renewal grants the next allowance only after the billing-cycle boundary');
	await client.request({
		method: 'evm_setNextBlockTimestamp',
		params: [state.membership.cycleEnd + 1]
	});
	await client.request({ method: 'evm_mine', params: [] });
	state = (await call('/api/account')).body;
	assert.equal(state.balances.allowance, '2');
	assert.equal(state.balances.purchased, '199');
	assert.notEqual(state.balances.cycleId, originalCycle);
	assert.equal(state.membership.generation, '1');
	const beforeUpgrade = state.membership;
	// A cached legacy-style status must not retain Basic once Pro is authoritative.
	assert.equal(
		(
			await fetch(
				`${api}/v1/status?${new URLSearchParams({ product, plan: 'basic', user: dev })}`
			).then((r) => r.json())
		).active,
		true
	);
	await purchase('Pro', 'Upgrade now', true);
	state = (await call('/api/account')).body;
	assert.equal(state.membership.planId.toLowerCase(), proId);
	assert.equal(state.balances.allowance, '5');
	assert.equal(state.balances.purchased, '199');
	assert.notEqual(state.balances.cycleId, originalCycle);
	assert.equal(
		state.membership.cycleId,
		keccak256(
			encodeAbiParameters(
				parseAbiParameters('uint256, address, bytes32, address, uint256, uint256'),
				[
					31337n,
					contract,
					product,
					dev,
					BigInt(state.membership.generation),
					BigInt(state.membership.cycleIndex)
				]
			)
		)
	);
	assert.equal(
		(
			await fetch(
				`${api}/v1/status?${new URLSearchParams({ product, plan: 'basic', user: dev })}`
			).then((r) => r.json())
		).active,
		false
	);
	assert(state.membership.paidThrough < beforeUpgrade.paidThrough);
	assert.equal(await read(contract, 'isActive', [product, basicId, dev]), false);
	const premium = await call('/api/run', { text: 'pro', premium: true }, 'premium-success');
	assert.equal(premium.status, 200);
	assert.equal(
		(await call('/api/run', { text: 'pro', premium: true }, 'premium-success')).status,
		200
	);
	assert.equal((await call('/api/account')).body.balances.allowance, '4');
	assert.equal((await call('/api/run', { text: 'fail', fail: true }, 'known-failure')).status, 422);
	assert.equal((await call('/api/account')).body.balances.allowance, '4');
	console.log('Expiry keeps purchased credits usable; the next lower plan is a new generation');
	const end = state.membership.paidThrough;
	await client.request({ method: 'evm_setNextBlockTimestamp', params: [end + 1] });
	await client.request({ method: 'evm_mine', params: [] });
	state = (await call('/api/account')).body;
	assert.equal(state.membership.active, false);
	assert.equal(state.balances.allowance, '0');
	assert.equal(state.balances.purchased, '199');
	assert.equal(
		(await call('/api/run', { text: 'expired premium', premium: true }, 'expired-pro')).status,
		403
	);
	assert.equal(
		(await call('/api/run', { text: 'credits after expiry' }, 'expired-credits')).status,
		200
	);
	await business.getByRole('button', { name: 'Refresh balance', exact: true }).click();
	await purchase('Basic', 'Subscribe');
	state = (await call('/api/account')).body;
	assert.equal(state.membership.generation, '3');
	assert.equal(state.balances.allowance, '2');
	assert.equal(state.balances.purchased, '198');
	await business.screenshot({
		path: resolve(root, 'website/test-results/membership-demo.png'),
		fullPage: true
	});
	console.log('Existing legacy lifetime rights require explicit migration');
	const definition = await read(contract, 'getProduct', [product]);
	const lifetimeId = keccak256(toBytes('old-lifetime'));
	await send(legacy, checkoutArtifact.abi, 'createProduct', [
		definition[5],
		dev,
		'Legacy membership',
		[{ planId: lifetimeId, price: 100_000n, period: 0, name: 'Old lifetime' }]
	]);
	await send(token, tokenArtifact.abi, 'approve', [legacy, 100_000n]);
	await send(legacy, checkoutArtifact.abi, 'subscribe', [
		product,
		lifetimeId,
		1,
		dev,
		100_000n,
		0,
		0n,
		toHex(998, { size: 32 })
	]);
	assert.equal(
		(await fetch(`${api}/v1/membership?${new URLSearchParams({ product, user: dev })}`)).status,
		409
	);
	assert.deepEqual(errors, []);
	console.log(
		'PASS: real sign-in/JWT, business SQLite balances, allowance exhaustion, recharge, renewal, upgrade, idempotency, refund and expiry/downgrade'
	);
} catch (error) {
	console.error(logs.join('').slice(-6000));
	throw error;
} finally {
	await browser?.close();
	if (demo) await new Promise((done) => demo.server.close(done));
	for (const child of children.reverse()) {
		try {
			process.kill(-child.pid, 'SIGTERM');
		} catch {
			/* already stopped */
		}
	}
	await rm(dir, { recursive: true, force: true });
}
