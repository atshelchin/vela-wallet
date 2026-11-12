// Isolated local integration test: forge build && (cd server && worker-build --release), then
// cd website && node tests/e2e/credits.mjs. Requires Anvil and Playwright Chromium. No remote writes or secrets.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, readFile, realpath, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createPublicClient, createWalletClient, http, keccak256, toBytes, toHex } from 'viem';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const dir = await realpath(await mkdtemp(join(tmpdir(), 'sub3-credits-')));
const children = [];
const logs = [];
let browser;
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
	const [dev, user, treasury] = await client.request({ method: 'eth_accounts' });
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
				RPC_31337: rpcUrl,
				CHAINS: JSON.stringify([
					{
						id: 31337,
						name: 'Anvil',
						symbol: 'mUSD',
						token,
						contract,
						creditPacks: true,
						purchaseConfirmations: 3,
						legacyContracts: [legacy]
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
	console.log('Create a product with a subscription and credit pack in the dashboard');
	await page.goto(`${site}/dashboard`);
	if (process.env.PUBLIC_SUB3_ENVIRONMENT === 'sandbox') {
		await page.getByLabel('Sandbox environment').waitFor();
		const guide = await fetch(`${site}/llms.txt`).then((r) => r.text());
		assert(guide.includes('Sandbox — Arc Testnet (5042002)'));
		assert(guide.includes(`${site}/checkout`));
		assert(guide.includes('chain=eip155:5042002&payer='));
		assert(!guide.includes('chain=eip155:5042&payer='));
	}
	await page.getByRole('button', { name: /Test Wallet/ }).click();
	await page.getByRole('button', { name: 'New product', exact: true }).click();
	await page.locator('#name').fill('Credits integration');
	await page.getByRole('button', { name: '+ Add a plan', exact: true }).click();
	const packRow = page.locator('.plan-row').nth(1);
	await packRow.getByLabel('Plan name', { exact: true }).fill('Credits 200');
	await packRow.getByLabel('Price (USDC)').fill('5.00');
	await packRow.getByLabel('Plan type').selectOption('credits');
	await packRow.getByLabel('Credits per pack').fill('200');
	await page.getByRole('button', { name: 'Create product', exact: true }).click();
	await page
		.locator('button.product')
		.filter({ hasText: 'Credits integration' })
		.waitFor({ timeout: 30_000 });
	await page.locator('button.product').filter({ hasText: 'Credits integration' }).click();
	const product = (await page.locator('code.break').textContent()).trim();
	const proId = keccak256(toBytes('pro'));
	const packId = keccak256(toBytes('credits-200'));
	const productInfo = await fetch(`${api}/v1/products/${product}`).then((r) => r.json());
	assert.equal(productInfo.chains['eip155:31337'].plans[1].type, 'credits');
	assert.equal(productInfo.chains['eip155:31337'].plans[1].creditsPerPack, '200');

	console.log('Add another pack to an existing product');
	await page.getByRole('button', { name: 'Add credit pack', exact: true }).click();
	await page.locator('#plan-name').fill('Bonus');
	await page.locator('#plan-credits').fill('50');
	await page.getByRole('button', { name: 'Create credit pack', exact: true }).click();
	await page.getByRole('cell', { name: 'Bonus', exact: true }).waitFor();

	console.log('Buy two packs; lose the proof response and retry without a second charge');
	const checkout = await context.newPage();
	checkout.on('pageerror', (error) => errors.push(error.message));
	const url = `${site}/checkout?${new URLSearchParams({ product, plan: 'credits-200', quantity: '2', user, return: site })}`;
	await checkout.goto(url);
	await checkout.getByRole('button', { name: /Test Wallet/ }).click();
	await checkout.setViewportSize({ width: 390, height: 844 });
	await checkout.getByRole('button', { name: /^Pay \$/ }).waitFor();
	await mkdir(resolve(root, 'website/test-results'), { recursive: true });
	await checkout.screenshot({
		path: resolve(root, 'website/test-results/credits-checkout.png'),
		fullPage: true
	});
	let failProof = true;
	await context.route(`${api}/v1/purchases?**`, async (route) => {
		if (failProof) {
			failProof = false;
			await route.fulfill({
				status: 502,
				contentType: 'application/json',
				headers: { 'access-control-allow-origin': '*' },
				body: JSON.stringify({ error: 'temporary RPC failure' })
			});
		} else await route.continue();
	});
	await checkout.getByRole('button', { name: /^Pay \$/ }).click();
	await checkout.locator('.error').waitFor({ timeout: 30_000 });
	assert.equal((await read(contract, 'creditOrdersOf', [product, user, 0n, 100n]))[1], 1n);
	// Recovery remains usable after reload even with no funds left for a new payment.
	const remaining = await client.readContract({
		address: token,
		abi: tokenArtifact.abi,
		functionName: 'balanceOf',
		args: [dev]
	});
	await send(token, tokenArtifact.abi, 'transfer', [treasury, remaining]);
	await checkout.reload();
	await checkout.getByRole('button', { name: /Test Wallet/ }).click();
	await checkout.getByRole('button', { name: 'Check payment', exact: true }).click();
	await checkout.waitForURL((url) => url.hash.startsWith('#sub3='), { timeout: 30_000 });
	const result = JSON.parse(
		Buffer.from(new URL(checkout.url()).hash.slice(6), 'base64url').toString()
	);
	assert.equal(result.type, 'credits');
	assert.equal(result.payer.toLowerCase(), dev.toLowerCase());
	assert.equal(result.user.toLowerCase(), user.toLowerCase());
	assert.equal(result.txHash, null); // recovered via order ID
	const proofUrl = `${api}/v1/purchases?${new URLSearchParams({ chain: '31337', payer: result.payer, order: result.orderId })}`;
	let response = await fetch(proofUrl);
	assert.equal(response.headers.get('cache-control'), 'no-store');
	let proof = await response.json();
	assert.equal(proof.credits, '400');
	assert.equal(proof.quantity, 2);
	assert.equal(proof.confirmed, false);
	assert.equal(proof.confirmations, 2); // purchase plus the balance transfer
	await client.request({ method: 'anvil_mine', params: ['0x2'] });
	proof = await fetch(proofUrl).then((r) => r.json());
	assert.equal(proof.confirmed, true);
	assert.equal(proof.confirmations, 4);
	assert.equal((await read(contract, 'creditOrdersOf', [product, user, 0n, 100n]))[1], 1n);
	assert.equal(
		(
			await fetch(`${api}/v1/status?product=${product}&plan=credits-200&user=${user}`).then((r) =>
				r.json()
			)
		).active,
		false
	);

	console.log('Repeat purchase and recover both orders from beneficiary history');
	await send(token, tokenArtifact.abi, 'mint', [dev, 1000_000_000n]);
	await checkout.goto(url.replace('quantity=2', 'quantity=1'));
	await checkout.getByRole('button', { name: /Test Wallet/ }).click();
	await checkout.getByRole('button', { name: /^Pay \$/ }).click();
	await checkout.waitForURL((url) => url.hash.startsWith('#sub3='), { timeout: 30_000 });
	const second = JSON.parse(
		Buffer.from(new URL(checkout.url()).hash.slice(6), 'base64url').toString()
	);
	assert.notEqual(second.orderId, result.orderId);
	const history = await fetch(
		`${api}/v1/purchases?chain=31337&product=${product}&user=${user}&limit=1&offset=1`
	).then((r) => r.json());
	assert.equal(history.total, '2');
	assert.equal(history.orders.length, 1);
	assert.equal(history.orders[0].orderId, second.orderId);
	assert.equal(
		(await fetch(`${api}/v1/purchases?chain=31337&product=${product}&user=${user}&limit=101`))
			.status,
		400
	);
	assert.equal(
		(await fetch(`${api}/v1/purchases?chain=31337&payer=${dev}&order=${toHex(999, { size: 32 })}`))
			.status,
		404
	);

	console.log('Edit pack terms; old proof must keep its purchased credits and price');
	const row = page
		.getByRole('row')
		.filter({ has: page.getByRole('cell', { name: 'Credits 200', exact: true }) });
	await row.getByRole('button', { name: 'Edit', exact: true }).click();
	await page.locator('#plan-price').fill('9.00');
	await page.locator('#plan-credits').fill('100');
	await page.getByRole('button', { name: 'Save changes', exact: true }).click();
	await page.getByText('$9.00 / 100 credits (repeatable pack)', { exact: true }).waitFor();
	proof = await fetch(proofUrl).then((r) => r.json());
	assert.equal(proof.credits, '400');
	assert.equal(proof.amountUnits, '10000000');

	console.log('Legacy subscription remains active and a new-contract renewal follows its expiry');
	const [, , , , , salt] = await read(contract, 'getProduct', [product]);
	await send(legacy, checkoutArtifact.abi, 'createProduct', [
		salt,
		dev,
		'Legacy app',
		[{ planId: proId, price: 5_000_000n, period: 30 * 86400, name: 'Pro' }]
	]);
	await send(token, tokenArtifact.abi, 'approve', [legacy, 5_000_000n]);
	await send(legacy, checkoutArtifact.abi, 'subscribe', [
		product,
		proId,
		1,
		user,
		5_000_000n,
		30 * 86400,
		0n,
		toHex(1, { size: 32 })
	]);
	const before = await fetch(`${api}/v1/status?product=${product}&plan=pro&user=${user}`).then(
		(r) => r.json()
	);
	assert.equal(before.active, true);
	assert.equal(Object.keys(before.legacyChains).length, 1);
	await checkout.goto(
		`${site}/checkout?${new URLSearchParams({ product, plan: 'pro', user, return: site })}`
	);
	await checkout.getByRole('button', { name: /Test Wallet/ }).click();
	await checkout.getByRole('button', { name: /^Pay \$/ }).click();
	await checkout.waitForURL((url) => url.hash.startsWith('#sub3='), { timeout: 30_000 });
	const renewed = JSON.parse(
		Buffer.from(new URL(checkout.url()).hash.slice(6), 'base64url').toString()
	);
	assert.equal(renewed.active, true);
	assert.equal(renewed.expiresAt, before.expiresAt + 30 * 86400);
	const [subscriptionStart] = await read(contract, 'subscriptionOf', [product, proId, user]);
	assert.equal(subscriptionStart, BigInt(before.expiresAt));
	assert.deepEqual(errors, []);
	console.log(
		'PASS: dashboard, repeat purchases, payment recovery, confirmation depth, history, immutable proofs and legacy renewal'
	);
	if (process.env.SUB3_AUDIT === '1') {
		const { audit } = await import('./integration-audit.mjs');
		await audit({
			client,
			send,
			read,
			api,
			site,
			context,
			contract,
			legacy,
			product,
			proId,
			packId,
			token,
			checkoutArtifact,
			tokenArtifact,
			dev,
			dir,
			start,
			freePort,
			ready,
			root,
			config
		});
	}
} catch (error) {
	console.error(logs.join('').slice(-6000));
	throw error;
} finally {
	await browser?.close();
	for (const child of children.reverse()) {
		try {
			process.kill(-child.pid, 'SIGTERM');
		} catch {
			/* already stopped */
		}
	}
	await rm(dir, { recursive: true, force: true });
}
