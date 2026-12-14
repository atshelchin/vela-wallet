// End-to-end test of sub3's hosted pages on an isolated local stack, as a merchant and a user go through them:
//
//   1. Dashboard: the merchant registers @e2e ($20) and creates e2e/app with two tiers, a lifetime item and a pack.
//   2. A site on another origin signs the user in through /login (popup, merchant=e2e).
//   3. Checkout: buy a tier, renew it for a year, upgrade (forfeiture acknowledged), see a downgrade refused, buy
//      packs, buy the lifetime item and see it refused the second time. Every result is checked against the API.
//   4. The dashboard shows the payments.
//   5. /account: the user sees what they bought, and renews from there; a product's plans show before connecting.
//
// Wallets are mock EIP-1193 providers whose requests go to Anvil's unlocked accounts, from Node.
//
// Needs anvil, a built contract (cd contracts && forge build), a built server (cd server && worker-build --release)
// and Playwright Chromium. Nothing remote is written.
//
//   cd website && node tests/e2e/flow.mjs

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createPublicClient, createWalletClient, http } from 'viem';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const dir = await realpath(await mkdtemp(join(tmpdir(), 'sub3-flow-')));
const children = [];
const logs = [];
let browser;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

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
	for (let i = 0; i < 300; i++) {
		if (child.exitCode !== null) throw new Error(logs.join(''));
		const ok = await fetch(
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
			.catch(() => false);
		if (ok) return;
		await new Promise((done) => setTimeout(done, 100));
	}
	throw new Error(`Timed out: ${url}\n${logs.join('')}`);
}

/** Injects an EIP-1193 wallet for `account` into every page of `context`, announced with EIP-6963. */
async function injectWallet(context, client, account, name) {
	await context.exposeBinding('__wallet', async (_source, method, params) => {
		try {
			if (method === 'eth_requestAccounts' || method === 'eth_accounts')
				return { result: [account] };
			if (method === 'wallet_getCapabilities')
				return { error: { code: 4200, message: 'Unsupported' } };
			if (method === 'wallet_switchEthereumChain')
				return params?.[0]?.chainId === '0x7a69'
					? { result: null }
					: { error: { code: 4902, message: 'Unrecognized chain' } };
			return { result: await client.request({ method, params }) };
		} catch (e) {
			return { error: { code: e.code ?? -32603, message: e.details ?? e.message } };
		}
	});
	await context.addInitScript(
		({ walletName }) => {
			const provider = {
				async request({ method, params }) {
					const answer = await window.__wallet(method, params);
					if (answer.error)
						throw Object.assign(new Error(answer.error.message), { code: answer.error.code });
					return answer.result;
				},
				on() {},
				removeListener() {}
			};
			window.ethereum = provider;
			const info = { uuid: crypto.randomUUID(), name: walletName, icon: '', rdns: 'dev.sub3.test' };
			const announce = () =>
				window.dispatchEvent(
					new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info, provider }) })
				);
			window.addEventListener('eip6963:requestProvider', announce);
			announce();
		},
		{ walletName: name }
	);
}

/** A merchant's site on another origin, opening sub3 pages as popups (INTERFACES.md §3.1). */
function appHtml(site) {
	return `<!doctype html><meta charset="utf-8"><title>Example app</title><pre id="out"></pre>
<script>
const SITE = ${JSON.stringify(site)};
window.sub3Popup = (path) => new Promise((resolve, reject) => {
	const popup = window.open(SITE + path, 'sub3', 'width=460,height=760');
	function listen(event) {
		if (event.origin !== SITE || event.source !== popup) return;
		const m = event.data || {};
		if (m.type === 'sub3:ready') popup.postMessage({ type: 'sub3:hello' }, SITE);
		else if (m.type === 'sub3:result') { window.removeEventListener('message', listen); resolve(m.result); }
		else if (m.type === 'sub3:cancel') { window.removeEventListener('message', listen); reject(new Error(m.reason)); }
	}
	window.addEventListener('message', listen);
});
</script>`;
}

try {
	const [rpcPort, apiPort, sitePort, appPort] = await Promise.all([
		freePort(),
		freePort(),
		freePort(),
		freePort()
	]);
	const rpcUrl = `http://127.0.0.1:${rpcPort}`;
	const api = `http://127.0.0.1:${apiPort}`;
	const site = `http://127.0.0.1:${sitePort}`;
	const app = `http://127.0.0.1:${appPort}`;

	// --- chain ---
	const anvil = start('anvil', ['--port', String(rpcPort), '--silent'], dir);
	await ready(rpcUrl, anvil, true);
	const client = createPublicClient({ transport: http(rpcUrl) });
	const [deployer, dev, user, treasury] = await client.request({ method: 'eth_accounts' });
	const wallet = createWalletClient({ account: deployer, transport: http(rpcUrl) });
	const artifact = async (name) =>
		JSON.parse(await readFile(resolve(root, `contracts/out/${name}.sol/${name}.json`), 'utf8'));
	const tokenArtifact = await artifact('MockStablecoin');
	const checkoutArtifact = await artifact('Sub3Checkout');
	const deploy = async (a, args) => {
		const hash = await wallet.deployContract({
			abi: a.abi,
			bytecode: a.bytecode.object,
			args,
			chain: null
		});
		return (await client.waitForTransactionReceipt({ hash })).contractAddress;
	};
	const token = await deploy(tokenArtifact, [6]);
	// INTERFACES.md §1.1: constructor(treasury); the treasury then sets the token once.
	const contract = await deploy(checkoutArtifact, [treasury]);
	const asTreasury = createWalletClient({ account: treasury, transport: http(rpcUrl) });
	await client.waitForTransactionReceipt({
		hash: await asTreasury.writeContract({
			address: contract,
			abi: checkoutArtifact.abi,
			functionName: 'initialize',
			args: [token],
			chain: null
		})
	});
	for (const to of [dev, user]) {
		const hash = await wallet.writeContract({
			address: token,
			abi: tokenArtifact.abi,
			functionName: 'mint',
			args: [to, 1_000_000_000n],
			chain: null
		});
		await client.waitForTransactionReceipt({ hash });
	}

	// --- API and site ---
	const config = join(dir, 'wrangler.json');
	const workerSource = await readFile(resolve(root, 'server/wrangler.toml'), 'utf8');
	const compatibilityDate = /^compatibility_date\s*=\s*"([^"]+)"/m.exec(workerSource)[1];
	await writeFile(
		config,
		JSON.stringify({
			name: 'sub3-flow-local',
			main: resolve(root, 'server/build/worker/shim.mjs'),
			compatibility_date: compatibilityDate,
			durable_objects: { bindings: [{ name: 'ROOMS', class_name: 'Room' }] },
			migrations: [{ tag: 'v1', new_sqlite_classes: ['Room'] }],
			vars: {
				SUB3_ENVIRONMENT: 'local',
				SITE: site,
				RPC_31337: rpcUrl,
				NETWORK: JSON.stringify({
					id: 31337,
					name: 'Local Anvil',
					symbol: 'mUSDC',
					token,
					decimals: 6,
					contract,
					explorer: '',
					confirmations: 1,
					wallet: {
						chainId: '0x7a69',
						chainName: 'Local Anvil',
						nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
						rpcUrls: [rpcUrl]
					}
				}),
				AUTH_SECRET: randomBytes(32).toString('hex'),
				JWT_KEYS: JSON.stringify([{ kid: 'flow', seed: randomBytes(32).toString('hex') }])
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
			'--ip',
			'127.0.0.1',
			'--port',
			String(apiPort),
			'--inspector-port',
			'0',
			'--log-level',
			'error'
		],
		dir
	);
	await ready(`${api}/v1/network`, worker);
	const vite = start(
		resolve(root, 'website/node_modules/.bin/vite'),
		['dev', '--host', '127.0.0.1', '--port', String(sitePort), '--strictPort'],
		resolve(root, 'website'),
		{
			PUBLIC_SUB3_ENVIRONMENT: 'local',
			PUBLIC_SUB3_API: api,
			PUBLIC_SUB3_SITE: site,
			SUB3_KIT_OUT_DIR: join(dir, 'svelte-kit')
		}
	);
	await ready(site, vite);
	const appServer = createServer((_req, res) => {
		res.writeHead(200, { 'content-type': 'text/html' });
		res.end(appHtml(site));
	});
	await new Promise((done) => appServer.listen(appPort, '127.0.0.1', done));
	children.push({ pid: -1, kill: () => appServer.close() });

	const getJson = async (path) => {
		const response = await fetch(`${api}${path}`);
		const body = await response.json();
		assert(response.ok, `${path}: ${JSON.stringify(body)}`);
		return body;
	};
	browser = await chromium.launch({ headless: !process.env.HEADED });
	const failures = [];
	const watch = (page, who) => page.on('pageerror', (e) => failures.push(`${who}: ${e.message}`));

	// --- 1. dashboard ---
	log('1. dashboard: register @e2e and create e2e/app');
	const devContext = await browser.newContext({ viewport: { width: 1100, height: 900 } });
	devContext.setDefaultTimeout(60_000);
	await injectWallet(devContext, client, dev, 'Dev Wallet');
	const dashboard = await devContext.newPage();
	watch(dashboard, 'dashboard');
	await dashboard.goto(`${site}/dashboard`);
	await dashboard.getByRole('button', { name: /Dev Wallet/ }).click();
	await dashboard.getByRole('button', { name: 'Register a merchant' }).first().click();
	await dashboard.locator('#handle').fill('e2e');
	await dashboard.getByRole('button', { name: /^Pay \$20\.00 and register/ }).click();
	await dashboard.getByRole('heading', { name: '@e2e' }).waitFor({ timeout: 60_000 });
	await dashboard.getByRole('button', { name: 'New product' }).click();
	await dashboard.locator('#product-name').fill('E2E App');
	await dashboard.locator('#product-key').fill('app');
	async function addItem({ kind, name, key, price, level, credits }) {
		await dashboard.getByRole('button', { name: '+ Add item' }).click();
		const dialog = dashboard.locator('dialog');
		await dialog.locator('#item-kind').selectOption(kind);
		await dialog.locator('#item-name').fill(name);
		await dialog.locator('#item-key').fill(key);
		await dialog.locator('#item-price').fill(price);
		if (level) await dialog.locator('#item-level').fill(level);
		if (credits) await dialog.locator('#item-credits').fill(credits);
		await dialog.getByRole('button', { name: 'Add item' }).click();
	}
	// The form starts with "Pro" (tier, level 1, $5); key it explicitly.
	await dashboard.getByRole('button', { name: 'Edit' }).first().click();
	await dashboard.locator('dialog #item-key').fill('pro');
	await dashboard.locator('dialog').getByRole('button', { name: 'Add item' }).click();
	await addItem({ kind: 'tier', name: 'Max', key: 'max', price: '20', level: '2' });
	await addItem({ kind: 'lifetime', name: 'Forever', key: 'forever', price: '99' });
	await addItem({ kind: 'pack', name: 'Credits', key: 'credits', price: '1', credits: '1000' });
	await dashboard.getByRole('button', { name: 'Create product' }).click();
	await dashboard.getByRole('heading', { name: 'E2E App' }).waitFor({ timeout: 60_000 });
	const prompt = await dashboard.locator('pre.prompt').textContent();
	if (!prompt.includes('e2e/app') || !prompt.includes('/llms.txt'))
		failures.push(`prompt: ${prompt}`);
	const product = await getJson('/v1/products/e2e/app');
	assert.deepEqual(
		product.items.map((i) => [i.key, i.kind, i.level, i.priceUnits, i.credits]),
		[
			['pro', 'tier', 1, '5000000', '0'],
			['max', 'tier', 2, '20000000', '0'],
			['forever', 'lifetime', 0, '99000000', '0'],
			['credits', 'pack', 0, '1000000', '1000']
		]
	);

	// --- 2. login ---
	log('2. login from another origin');
	const userContext = await browser.newContext();
	userContext.setDefaultTimeout(60_000);
	await injectWallet(userContext, client, user, 'User Wallet');
	const page = await userContext.newPage();
	watch(page, 'app');
	await page.goto(app);
	async function popup(path, act) {
		const [win] = await Promise.all([
			userContext.waitForEvent('page'),
			page.evaluate((p) => {
				window.__result = window.__error = undefined;
				window.sub3Popup(p).then(
					(r) => (window.__result = r),
					(e) => (window.__error = e.message)
				);
			}, path)
		]);
		watch(win, path);
		await act(win);
		await page.waitForFunction(() => window.__result || window.__error, null, {
			timeout: 120_000
		});
		const [result, error] = await page.evaluate(() => [window.__result, window.__error]);
		if (error) throw new Error(`${path}: ${error}`);
		return result;
	}
	const session = await popup('/login?merchant=e2e', async (win) => {
		// The app has no /.well-known/sub3.json: only its host is shown, with no logo.
		await win.getByText(new URL(app).host).first().waitFor();
		if (await win.getByText('@e2e').count())
			failures.push('login vouched for an unverified merchant');
		await win.getByRole('button', { name: /User Wallet/ }).click();
	});
	assert.equal(session.address.toLowerCase(), user.toLowerCase());
	assert(session.token && session.expiresAt);

	// --- 3. checkout ---
	let shot = 0;
	const access = () => getJson(`/v1/access?product=e2e/app&user=${user}&view=latest`);
	async function checkout(query, before = async () => {}) {
		return popup(`/checkout?${query}`, async (win) => {
			await win.getByText('@e2e').first().waitFor({ timeout: 30_000 });
			await win.getByRole('button', { name: /User Wallet/ }).click();
			await before(win);
			await win.getByRole('button', { name: /^Pay \$/ }).click({ timeout: 30_000 });
			// The result page waits for the user (or a countdown); go back at once.
			const back = win.getByRole('button', { name: /^Back to / });
			await back.waitFor({ timeout: 60_000 });
			if (process.env.SUB3_E2E_SHOTS && !shot++)
				await win.screenshot({ path: `${process.env.SUB3_E2E_SHOTS}/checkout-done.png` });
			await back.click();
		});
	}
	const verify = async (result, expected) => {
		assert.deepEqual(
			{ type: result.type, action: result.action, item: result.item, units: result.units },
			expected
		);
		assert.equal(result.product, 'e2e/app');
		assert.equal(result.chainId, 31337);
		const order = await getJson(`/v1/orders/${result.payer}/${result.orderId}`);
		assert.equal(order.kind, expected.type);
		assert.equal(order.action, expected.action);
		assert.equal(order.user.toLowerCase(), user.toLowerCase());
		return order;
	};

	log('3a. buy pro for a month');
	await verify(await checkout('product=e2e/app&item=pro'), {
		type: 'tier',
		action: 'purchase',
		item: 'pro',
		units: 1
	});
	assert.equal((await access()).membership.tier, 'pro');

	log('3b. renew pro for a year (12 months cost 10)');
	const renewal = await verify(await checkout('product=e2e/app&item=pro&units=12'), {
		type: 'tier',
		action: 'renewal',
		item: 'pro',
		units: 12
	});
	assert.equal(renewal.amountUnits, '50000000');

	log('3c. upgrade to max, acknowledging the forfeiture');
	const upgraded = await checkout('product=e2e/app&item=max', async (win) => {
		await win.getByText(/ends now/).waitFor();
		if (process.env.SUB3_E2E_SHOTS) {
			const notice = win.locator('.forfeit');
			await notice.screenshot({ path: `${process.env.SUB3_E2E_SHOTS}/forfeit-light.png` });
			await win.emulateMedia({ colorScheme: 'dark' });
			await notice.screenshot({ path: `${process.env.SUB3_E2E_SHOTS}/forfeit-dark.png` });
			await win.emulateMedia({ colorScheme: 'light' });
		}
		const pay = win.getByRole('button', { name: /^Pay \$/ });
		if (await pay.isEnabled()) failures.push('upgrade payable before the acknowledgement');
		await win.getByRole('checkbox').check();
	});
	await verify(upgraded, { type: 'tier', action: 'upgrade', item: 'max', units: 1 });
	const afterUpgrade = await access();
	assert.equal(afterUpgrade.membership.tier, 'max');
	assert.equal(afterUpgrade.membership.generation, '2');

	log('3d. a lower tier waits for the end');
	const [blocked] = await Promise.all([
		userContext.waitForEvent('page'),
		page.evaluate(() => {
			window.sub3Popup('/checkout?product=e2e/app&item=pro').catch(() => {});
		})
	]);
	await blocked.getByRole('button', { name: /User Wallet/ }).click();
	await blocked.getByText(/You can switch to Pro after/).waitFor({ timeout: 30_000 });
	await blocked.getByRole('button', { name: 'Cancel' }).click();

	log('3e. buy three credit packs');
	const packs = await verify(await checkout('product=e2e/app&item=credits&units=3'), {
		type: 'pack',
		action: 'purchase',
		item: 'credits',
		units: 3
	});
	assert.equal(packs.credits, '3000');

	log('3f. buy the lifetime item once');
	await verify(await checkout('product=e2e/app&item=forever'), {
		type: 'lifetime',
		action: 'purchase',
		item: 'forever',
		units: 1
	});
	assert.deepEqual((await access()).lifetime, ['forever']);
	const [owned] = await Promise.all([
		userContext.waitForEvent('page'),
		page.evaluate(() => {
			window.sub3Popup('/checkout?product=e2e/app&item=forever').catch(() => {});
		})
	]);
	await owned.getByRole('button', { name: /User Wallet/ }).click();
	await owned.getByText('You already own Forever').waitFor({ timeout: 30_000 });
	await owned.getByRole('button', { name: 'Back to the site' }).click();

	const orders = await getJson(`/v1/orders?product=e2e/app&user=${user}`);
	assert.equal(orders.total, '5');

	// --- 4. dashboard ---
	log('4. the dashboard shows the payments');
	await dashboard.reload();
	await dashboard.getByRole('button', { name: /Dev Wallet/ }).click();
	await dashboard.getByText('5 payments').first().waitFor({ timeout: 30_000 });

	// --- 5. account ---
	log('5. /account shows what the user bought');
	const mine = await userContext.newPage();
	watch(mine, 'account');
	await mine.goto(`${site}/account`);
	await mine.getByRole('button', { name: /User Wallet/ }).click();
	const card = mine.locator('section.product', { hasText: 'E2E App' });
	await card.waitFor({ timeout: 30_000 });
	const text = (await card.textContent()).replace(/\s+/g, ' ');
	for (const want of [
		/Max · until \w+/,
		'Active',
		'Forever · yours for good',
		'Credits · 3 packs bought, 3,000 credits',
		'5 payments'
	])
		if (!(typeof want === 'string' ? text.includes(want) : want.test(text)))
			failures.push(`account: ${want} not in ${text}`);
	const buttons = Object.fromEntries(
		await card
			.locator('.plans li')
			.evaluateAll((rows) =>
				rows.map((r) => [
					r.querySelector('strong').textContent.trim(),
					[
						r.querySelector('a, button').textContent.trim(),
						r.querySelector('a')?.getAttribute('href') ?? null
					]
				])
			)
	);
	assert.deepEqual(buttons.Max, ['Renew', '/checkout?product=e2e%2Fapp&item=max']);
	assert.equal(buttons.Forever[0], 'Owned');
	assert.equal(buttons.Forever[1], null);
	assert.equal(buttons.Credits[0], 'Buy more');
	assert.match(buttons.Pro[0], /^After /); // a lower tier, after Max ends
	await card.locator('summary').click();
	assert.equal(await card.locator('.payments tr').count(), 5);
	if (process.env.SUB3_E2E_SHOTS)
		await mine.screenshot({ path: `${process.env.SUB3_E2E_SHOTS}/account.png`, fullPage: true });
	if (process.env.SUB3_E2E_SHOTS)
		for (const lang of ['ru', 'ja']) {
			const other = await userContext.newPage();
			await other.goto(`${site}/account?lang=${lang}`);
			await other.getByRole('button', { name: /User Wallet/ }).click();
			await other.locator('section.product .plans').waitFor({ timeout: 30_000 });
			await other.locator('section.product summary').click();
			await other.screenshot({
				path: `${process.env.SUB3_E2E_SHOTS}/account-${lang}.png`,
				fullPage: true
			});
			await other.close();
		}
	// Renewing from there is the checkout, opened directly: it pays, and the page shows the new end.
	const before = (await access()).membership.end;
	await card.getByRole('link', { name: 'Renew' }).click();
	await mine.getByRole('button', { name: /User Wallet/ }).click();
	await mine.getByRole('button', { name: /^Pay \$/ }).click({ timeout: 30_000 });
	await mine.getByText('Renewed').first().waitFor({ timeout: 60_000 });
	assert((await access()).membership.end > before, 'renewed from /account');
	// A product's own page, before any wallet: its plans and prices.
	const stranger = await (await browser.newContext()).newPage();
	watch(stranger, 'account?product');
	await stranger.goto(`${site}/account?product=e2e/app`);
	const plans = stranger.locator('section.product', { hasText: 'E2E App' });
	await plans.waitFor({ timeout: 30_000 });
	const offered = (await plans.locator('.plans').textContent()).replace(/\s+/g, ' ');
	for (const want of [
		'$5.00 per month',
		'$20.00 per month',
		'$99.00 once',
		'$1.00 for 1,000 credits',
		'Subscribe',
		'Buy'
	])
		if (!offered.includes(want)) failures.push(`plans: ${want} not in ${offered}`);
	if (process.env.SUB3_E2E_SHOTS)
		await stranger.screenshot({
			path: `${process.env.SUB3_E2E_SHOTS}/account-plans.png`,
			fullPage: true
		});
	// A wallet that bought nothing.
	await injectWallet(stranger.context(), client, dev, 'Dev Wallet');
	await stranger.goto(`${site}/account`);
	await stranger.getByRole('button', { name: /Dev Wallet/ }).click();
	await stranger
		.getByText('Nothing has been bought for this wallet with sub3 yet.')
		.waitFor({ timeout: 30_000 });

	if (failures.length) throw new Error('FAILED:\n- ' + failures.join('\n- '));
	log('all end-to-end checks passed');
} catch (error) {
	console.error(logs.join('').slice(-6000));
	console.error(error);
	process.exitCode = 1;
} finally {
	await browser?.close();
	for (const child of children.reverse()) {
		try {
			if (child.pid === -1) child.kill();
			else process.kill(-child.pid, 'SIGTERM');
		} catch {
			/* already stopped */
		}
	}
	await rm(dir, { recursive: true, force: true });
}
