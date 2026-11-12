// Run `cd website && npm run dev` first. This test writes only to the local Anvil fixture.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createPublicClient, http } from 'viem';
import { buildProduct } from '../../../examples/node/product.mjs';
import { createProduct, prepareProduct } from '../../../examples/node/create-product.mjs';
const site = process.env.SUB3_SITE ?? 'http://localhost:5173';
const api = process.env.SUB3_API ?? 'http://127.0.0.1:8789';
const rpc = process.env.ANVIL ?? 'http://127.0.0.1:8547';
const info = await fetch(api + '/v1/chains').then((r) => r.json());
assert.equal(
	info.environment,
	'local',
	'Product creation regression only runs against the local fixture'
);
const client = createPublicClient({ transport: http(rpc) });
assert.equal(await client.getChainId(), 31337);
const accounts = await client.request({ method: 'eth_accounts' });
const browser = await chromium.launch({ headless: true });
let page;
try {
	const context = await browser.newContext();
	await context.exposeBinding('__wallet', async (_, method, params) => {
		if (['eth_accounts', 'eth_requestAccounts'].includes(method)) return [accounts[0]];
		if (method === 'eth_sendTransaction') throw Error('Invalid params');
		return client.request({ method, params });
	});
	await context.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: async (value) => {
					window.__copied = value;
				}
			}
		});
		window.ethereum = {
			request: async ({ method, params }) => {
				try {
					return await window.__wallet(method, params);
				} catch (error) {
					throw Object.assign(new Error(error.message), { code: -32602 });
				}
			},
			on() {},
			removeListener() {}
		};
	});
	page = await context.newPage();
	await page.goto(site + '/dashboard');
	await page.getByRole('button', { name: 'Browser wallet', exact: false }).click();
	await page.getByRole('button', { name: 'New product', exact: true }).click();
	const name = 'Product UX ' + Date.now();
	await page.locator('#name').fill(name);
	const first = page.locator('.plan-row').first();
	await first.getByLabel('Plan name', { exact: true }).fill('Basic');
	await page.getByRole('button', { name: '+ Add a plan', exact: true }).click();
	const higher = page.locator('.plan-row').nth(1);
	await higher.getByLabel('Plan name', { exact: true }).fill('Pro');
	await higher.getByLabel('Price (USDC)').fill('22');
	assert.equal(await higher.getByLabel('Upgrade level').inputValue(), '2');
	await page.getByRole('button', { name: '+ Add a plan', exact: true }).click();
	const pack = page.locator('.plan-row').nth(2);
	await pack.getByLabel('Plan name', { exact: true }).fill('Credits');
	await pack.getByLabel('Price (USDC)').fill('1');
	await pack.getByLabel('Plan type').selectOption('credits');
	await page.locator('.agent-export summary').click();
	await page.getByRole('button', { name: 'Copy JSON configuration' }).click();
	const spec = JSON.parse(await page.evaluate(() => window.__copied));
	const expected = buildProduct(spec);
	await page.locator('.agent-export summary').click();
	await page.getByRole('button', { name: 'Create product', exact: true }).click();
	await page.getByRole('alert').filter({ hasText: 'eth_sendTransaction' }).waitFor();
	assert.equal(await page.locator('#name').inputValue(), name);
	assert.equal(await page.locator('.plan-row').count(), 3);
	await page.getByRole('button', { name: 'Use local test wallet', exact: true }).click();
	await page.waitForFunction(() =>
		[...document.querySelectorAll('button')].some(
			(b) => b.textContent.trim() === 'Create product' && !b.disabled
		)
	);
	await mkdir(new URL('../../test-results/', import.meta.url), { recursive: true });
	await page.setViewportSize({ width: 1200, height: 1100 });
	await page.evaluate(() => scrollTo(0, 0));
	await page.screenshot({
		path: new URL('../../test-results/create-product-desktop.png', import.meta.url).pathname,
		fullPage: true
	});
	await page.setViewportSize({ width: 390, height: 844 });
	assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	await page.screenshot({
		path: new URL('../../test-results/create-product-mobile.png', import.meta.url).pathname,
		fullPage: true
	});
	await page.getByRole('button', { name: 'Create product', exact: true }).click();
	const product = page.locator('button.product').filter({ hasText: name });
	await product.waitFor({ timeout: 30000 });
	await product.click();
	assert.equal((await page.locator('code.break').textContent()).trim(), expected.productId);
	const denied = await fetch(site + '/__local/rpc', {
		method: 'POST',
		headers: { origin: 'https://untrusted.example', 'content-type': 'application/json' },
		body: '{"jsonrpc":"2.0","id":1,"method":"eth_accounts","params":[]}'
	});
	assert.equal(denied.status, 403);
	const config = JSON.parse(
		await readFile(new URL('../../../examples/node/product.local.json', import.meta.url), 'utf8')
	);
	Object.assign(config, { api, creator: accounts[3], salt: 'cli-regression-' + Date.now() });
	const before = await client.getTransactionCount({ address: accounts[3] });
	const prepared = await prepareProduct(config);
	assert.equal(await client.getTransactionCount({ address: accounts[3] }), before);
	const created = await createProduct(config, {
		send: true,
		env: { SUB3_RPC_URL: rpc, SUB3_SITE: site }
	});
	assert(created.broadcast);
	assert.equal(created.productId, prepared.built.productId);
	await assert.rejects(prepareProduct(config), /already exists/);
	assert.equal(await client.getTransactionCount({ address: accounts[3] }), before + 1);
	console.log(
		'PASS: labeled responsive form, failed-wallet recovery, JSON parity, local test wallet, guarded local RPC, CLI simulation/broadcast and duplicate protection.'
	);
} catch (error) {
	if (page)
		console.error(
			(
				await page
					.locator('main')
					.innerText()
					.catch(() => '')
			).slice(-3000)
		);
	throw error;
} finally {
	await browser.close();
}
