// End-to-end test against a public deployment on a real testnet (by default sub3-testnet on Arc Testnet):
// the developer creates a product in the dashboard, a site on another origin signs a user in through the hosted
// login page with a "phone" over the public relay, and the phone pays in the hosted checkout. Every transaction is
// real; the wallets are mock EIP-1193 providers signing in Node with WALLET_KEY.
//
//   WALLET_KEY=0x… node tests/e2e/testnet.mjs
//
// Behind an HTTP proxy, preload a WebSocket and fetch that use it, and set PROXY for the browser.

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createPublicClient, createWalletClient, defineChain, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const SITE = process.env.SUB3_SITE ?? 'https://sub3-testnet.atshelchin.workers.dev';
const API = process.env.SUB3_API ?? 'https://sub3-api-testnet.atshelchin.workers.dev';
const RPC = process.env.CHAIN_RPC ?? 'https://rpc.testnet.arc.io';
const CHAIN_ID = Number(process.env.CHAIN_ID ?? 5042002);
if (CHAIN_ID !== 5042002) throw new Error('Sandbox tests must use Arc Testnet (5042002).');
const PRICE = process.env.PRICE ?? '0.10';
const APP_PORT = 5198;
const APP = `http://127.0.0.1:${APP_PORT}`;

const chain = defineChain({
	id: CHAIN_ID,
	name: 'testnet',
	nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
	rpcUrls: { default: { http: [RPC] } }
});
const account = privateKeyToAccount(process.env.WALLET_KEY);
const wallet = createWalletClient({ account, chain, transport: http(RPC) });
const publicClient = createPublicClient({ chain, transport: http(RPC) });
const ADDRESS = account.address.toLowerCase();
const HEX_CHAIN = `0x${CHAIN_ID.toString(16)}`;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function handle(method, params) {
	switch (method) {
		case 'eth_requestAccounts':
		case 'eth_accounts':
			return [ADDRESS];
		case 'eth_chainId':
			return HEX_CHAIN;
		case 'wallet_switchEthereumChain':
			if (params?.[0]?.chainId === HEX_CHAIN) return null;
			throw Object.assign(new Error('Unrecognized chain'), { code: 4902 });
		case 'wallet_getCapabilities':
			throw Object.assign(new Error('Unsupported'), { code: 4200 });
		case 'personal_sign':
			return account.signMessage({ message: { raw: params[0] } });
		case 'eth_sendTransaction': {
			const tx = params[0];
			const hash = await wallet.sendTransaction({
				to: tx.to,
				data: tx.data,
				value: tx.value ? BigInt(tx.value) : 0n
			});
			log(`  wallet sent ${hash}`);
			return hash;
		}
		default:
			return publicClient.request({ method, params });
	}
}

async function injectWallet(context, name) {
	await context.exposeBinding('__wallet', async (_source, method, params) => {
		try {
			return { result: await handle(method, params) };
		} catch (e) {
			return { error: { code: e.code ?? -32603, message: e.shortMessage ?? e.message } };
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

function startApp() {
	const guide = readFileSync(new URL('../../src/lib/docs/integration.md', import.meta.url), 'utf8');
	const helper = /```js\n(\/\/ Opens a sub3 page as a popup[\s\S]*?\n})\n/
		.exec(guide)[1]
		.replace("'https://sub3.dev'", JSON.stringify(SITE));
	const html = `<!doctype html><meta charset="utf-8"><title>Example app</title>
<button id="login">Sign in</button> <button id="buy">Buy pro</button><pre id="out"></pre>
<script>
${helper}
const out = (k, v) => { document.getElementById('out').textContent += k + ' ' + JSON.stringify(v) + '\\n'; window[k] = v; };
document.getElementById('login').onclick = () => sub3Popup('/login').then((r) => out('session', r), (e) => out('loginError', e.message));
document.getElementById('buy').onclick = () => sub3Popup('/checkout?' + new URLSearchParams({ product: window.PRODUCT, plan: 'pro' })).then((r) => out('paid', r), (e) => out('payError', e.message));
</script>`;
	const server = createServer((_req, res) => {
		res.writeHead(200, { 'content-type': 'text/html' });
		res.end(html);
	});
	return new Promise((resolve) => server.listen(APP_PORT, '127.0.0.1', () => resolve(server)));
}

async function main() {
	const browser = await chromium.launch({
		headless: !process.env.HEADED,
		...(process.env.PROXY
			? { proxy: { server: process.env.PROXY, bypass: '127.0.0.1,localhost' } }
			: {})
	});
	const app = await startApp();
	const failures = [];
	const watch = (page, who) => {
		page.on('pageerror', (e) => failures.push(`${who}: ${e.message}`));
		page.on('console', (m) => m.type() === 'error' && log(`  [${who} console] ${m.text()}`));
	};
	try {
		log(
			`user/developer ${ADDRESS}, balance ${Number(await publicClient.getBalance({ address: account.address })) / 1e18} USDC`
		);

		log('1. dashboard: create a product on chain');
		const devContext = await browser.newContext();
		await injectWallet(devContext, 'Test Wallet');
		const dashboard = await devContext.newPage();
		watch(dashboard, 'dashboard');
		await dashboard.goto(`${SITE}/dashboard`);
		await dashboard.getByRole('button', { name: /Test Wallet/ }).click();
		await dashboard.getByRole('button', { name: 'New product' }).click({ timeout: 60_000 });
		const productName = `Testnet App ${Date.now() % 100000}`;
		await dashboard.locator('#name').fill(productName);
		await dashboard.getByLabel('Price in dollars').fill(PRICE);
		await dashboard.getByRole('button', { name: 'Create' }).click();
		await dashboard
			.getByText(productName)
			.waitFor({ timeout: 120_000 })
			.catch(async (e) => {
				log(
					'   dashboard says:',
					(await dashboard.locator('main').innerText()).replace(/\n+/g, ' | ').slice(-600)
				);
				throw e;
			});
		await dashboard.getByText(productName).click();
		const productId = (await dashboard.locator('code.break').textContent()).trim();
		log('   product', productId);

		log('2. sign in from another origin, phone over the public relay');
		const desktop = await browser.newContext();
		const site = await desktop.newPage();
		watch(site, 'app');
		await site.goto(APP);
		await site.evaluate((id) => (window.PRODUCT = id), productId);
		const [loginPopup] = await Promise.all([desktop.waitForEvent('page'), site.click('#login')]);
		watch(loginPopup, 'login');
		await loginPopup.getByRole('button', { name: /Phone wallet/ }).click();
		const pairing = await loginPopup.locator('.qr').getAttribute('data-value', { timeout: 30_000 });

		const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
		await injectWallet(phoneContext, 'Phone Wallet');
		const phone = await phoneContext.newPage();
		watch(phone, 'phone');
		await phone.goto(pairing);
		await phone.getByText('wants to use your wallet').waitFor({ timeout: 60_000 });
		const shown = await phone.locator('.card .origin').first().textContent();
		if (shown !== APP) failures.push(`the phone showed ${shown}, not ${APP}`);
		await phone.getByRole('button', { name: 'Connect' }).click();
		await site.waitForFunction(() => window.session || window.loginError, null, {
			timeout: 90_000
		});
		const session = await site.evaluate(() => window.session);
		if (!session)
			throw new Error('login failed: ' + (await site.evaluate(() => window.loginError)));
		const claims = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url'));
		log('   signed in; token iss', claims.iss, 'aud', claims.aud);
		if (claims.aud !== APP || claims.sub !== ADDRESS || claims.iss !== SITE)
			failures.push(`claims ${JSON.stringify(claims)}`);

		log('3. checkout on chain, paid from the phone');
		const [payPopup] = await Promise.all([desktop.waitForEvent('page'), site.click('#buy')]);
		watch(payPopup, 'checkout');
		await payPopup.getByText(productName).waitFor({ timeout: 60_000 });
		await payPopup.getByRole('button', { name: /Phone wallet/ }).click();
		await payPopup.getByRole('button', { name: /^Pay \$/ }).click({ timeout: 90_000 });
		await site.waitForFunction(() => window.paid || window.payError, null, { timeout: 240_000 });
		const paid = await site.evaluate(() => window.paid);
		if (!paid) throw new Error('payment failed: ' + (await site.evaluate(() => window.payError)));
		log('   paid', paid.txHash, 'active', paid.active);

		const status = await (
			await fetch(`${API}/v1/status?product=${productId}&plan=pro&user=${ADDRESS}`)
		).json();
		if (!status.active) failures.push('not active after paying');
		log('   status active until', new Date(status.expiresAt * 1000).toISOString());
	} finally {
		await browser.close();
		app.close();
	}
	if (failures.length) {
		console.error('FAILED:\n- ' + failures.join('\n- '));
		process.exit(1);
	}
	log('all testnet end-to-end checks passed');
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
