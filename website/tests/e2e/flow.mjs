// End-to-end test of sub3's hosted pages, as a developer and a user would go through them:
//
//   1. Dashboard: the developer connects a browser wallet and creates a product on chain.
//   2. A developer's site (another origin) signs a user in through sub3.dev/login, with the docs' popup helper.
//      The user's "phone" is a second browser context that opens the QR code's link (sub3.dev/connect) with an
//      injected wallet; the session goes over the real relay.
//   3. The same site opens sub3.dev/checkout; the phone approves and pays; the site sees the plan active.
//
// Wallets are mock EIP-1193 providers whose requests go to anvil's unlocked accounts (from Node, so that the pages'
// content security policy is not involved, as with a real wallet).
//
// Needs: anvil on :8547 with Sub3Checkout and the stablecoin deployed and the user funded; the API on :8788
// (server/, wrangler dev) pointing at them; the site on :4173 (wrangler dev of a build with
// PUBLIC_SUB3_API=http://127.0.0.1:8788).
//
//   node tests/e2e/flow.mjs

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const SITE = process.env.SUB3_SITE ?? 'http://127.0.0.1:4173';
const API = process.env.SUB3_API ?? 'http://127.0.0.1:8788';
const ANVIL = process.env.ANVIL ?? 'http://127.0.0.1:8547';
const DEV_ACCOUNT = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'; // anvil #1: the developer
const USER_ACCOUNT = '0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc'; // anvil #2: the user
const APP_PORT = 5199;
const APP = `http://127.0.0.1:${APP_PORT}`;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function anvil(method, params) {
	const response = await fetch(ANVIL, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
	});
	const body = await response.json();
	if (body.error) throw Object.assign(new Error(body.error.message), { code: body.error.code });
	return body.result;
}

/** Injects an EIP-1193 wallet for `account` into every page of `context`, announced with EIP-6963. */
async function injectWallet(context, account, name) {
	await context.exposeBinding('__wallet', async (_source, method, params) => {
		switch (method) {
			case 'eth_requestAccounts':
			case 'eth_accounts':
				return { result: [account] };
			case 'eth_chainId':
				return { result: '0x7a69' };
			case 'wallet_switchEthereumChain':
				return params?.[0]?.chainId === '0x7a69'
					? { result: null }
					: { error: { code: 4902, message: 'Unrecognized chain' } };
			case 'wallet_getCapabilities':
				return { error: { code: 4200, message: 'Unsupported' } };
			case 'personal_sign':
			case 'eth_signTypedData_v4':
			case 'eth_sendTransaction':
				log(`  ${name} wallet: ${method}`);
				try {
					return { result: await anvil(method, params) };
				} catch (e) {
					return { error: { code: e.code ?? -32603, message: e.message } };
				}
			default:
				try {
					return { result: await anvil(method, params) };
				} catch (e) {
					return { error: { code: e.code ?? -32603, message: e.message } };
				}
		}
	});
	await context.addInitScript(
		({ walletName }) => {
			const listeners = {};
			const provider = {
				isMock: true,
				async request({ method, params }) {
					const answer = await window.__wallet(method, params);
					if (answer.error)
						throw Object.assign(new Error(answer.error.message), { code: answer.error.code });
					return answer.result;
				},
				on(event, fn) {
					(listeners[event] ??= []).push(fn);
				},
				removeListener(event, fn) {
					listeners[event] = (listeners[event] ?? []).filter((f) => f !== fn);
				}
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

/** A developer's site on another origin, using the docs' sub3Popup helper as written. */
function startApp() {
	const guide = readFileSync(new URL('../../src/lib/docs/integration.md', import.meta.url), 'utf8');
	const helper = /```js\n(\/\/ Opens a sub3 page as a popup[\s\S]*?\n})\n/
		.exec(guide)[1]
		.replace("'https://sub3.dev'", JSON.stringify(SITE));
	const html = `<!doctype html><meta charset="utf-8"><title>Example app</title>
<button id="login">Sign in</button> <button id="buy">Buy pro</button>
<pre id="out"></pre>
<script>
${helper}
const out = (k, v) => { document.getElementById('out').textContent += k + ' ' + JSON.stringify(v) + '\\n'; window[k] = v; };
document.getElementById('login').onclick = () => sub3Popup('/login').then((r) => out('session', r), (e) => out('loginError', e.message));
document.getElementById('buy').onclick = () => sub3Popup('/checkout?' + new URLSearchParams({ product: window.PRODUCT, plan: 'pro' }))
  .then((r) => out('paid', r), (e) => out('payError', e.message));
</script>`;
	const server = createServer((req, res) => {
		res.writeHead(200, { 'content-type': 'text/html' });
		res.end(html);
	});
	return new Promise((resolve) => server.listen(APP_PORT, '127.0.0.1', () => resolve(server)));
}

async function main() {
	const browser = await chromium.launch({ headless: process.env.HEADED ? false : true });
	const app = await startApp();
	const failures = [];
	const watch = (page, who) => {
		page.on('pageerror', (e) => failures.push(`${who}: ${e.message}`));
		page.on('console', (m) => m.type() === 'error' && log(`  [${who} console] ${m.text()}`));
	};
	try {
		// --- 1. The developer creates a product in the dashboard, with a browser wallet ---
		log('1. dashboard: create a product');
		const devContext = await browser.newContext();
		await injectWallet(devContext, DEV_ACCOUNT, 'Dev Wallet');
		const dashboard = await devContext.newPage();
		watch(dashboard, 'dashboard');
		await dashboard.goto(`${SITE}/dashboard`);
		await dashboard.getByRole('button', { name: /Dev Wallet/ }).click();
		await dashboard.getByRole('button', { name: 'New product' }).click();
		const productName = `E2E App ${Date.now() % 100000}`;
		await dashboard.locator('#name').fill(productName);
		await dashboard.getByRole('button', { name: 'Create product', exact: true }).click();
		await dashboard
			.locator('button.product')
			.filter({ hasText: productName })
			.waitFor({ timeout: 60_000 });
		await dashboard.locator('button.product').filter({ hasText: productName }).click();
		const productId = (await dashboard.locator('code.break').textContent()).trim();
		const prompt = await dashboard.locator('pre.prompt').textContent();
		log('   product', productId);
		if (!prompt.includes(productId) || !prompt.includes('pro'))
			failures.push('dashboard prompt is missing the product or plan');

		// --- 2. A site signs a user in; the user's phone joins from the QR code ---
		log('2. login from another origin, phone over WalletPair');
		const desktop = await browser.newContext();
		const site = await desktop.newPage();
		watch(site, 'app');
		await site.goto(APP);
		await site.evaluate((id) => (window.PRODUCT = id), productId);
		const [loginPopup] = await Promise.all([desktop.waitForEvent('page'), site.click('#login')]);
		watch(loginPopup, 'login');
		await loginPopup.getByRole('button', { name: /Phone wallet/ }).click();
		const pairing = await loginPopup.locator('.qr').getAttribute('data-value', { timeout: 20_000 });
		log('   QR', pairing.slice(0, 60) + '…');

		const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
		await injectWallet(phoneContext, USER_ACCOUNT, 'Phone Wallet');
		const phone = await phoneContext.newPage();
		watch(phone, 'phone');
		await phone.goto(pairing);
		await phone
			.getByText('wants to use your wallet')
			.waitFor({ timeout: 30_000 })
			.catch(async (e) => {
				log(
					'   phone page says:',
					(await phone.locator('main').innerText()).replace(/\n+/g, ' | ')
				);
				throw e;
			});
		if ((await phone.evaluate(() => location.hash)) !== '')
			failures.push('the invite stayed in the bridge URL');
		const shown = await phone.locator('.card .origin').first().textContent();
		if (shown !== APP)
			failures.push(`the phone showed ${shown}, not the site's real origin ${APP}`);
		await phone.getByRole('button', { name: 'Connect' }).click();

		await site.waitForFunction(() => window.session || window.loginError, null, {
			timeout: 60_000
		});
		const session = await site.evaluate(() => window.session);
		if (!session)
			throw new Error('login failed: ' + (await site.evaluate(() => window.loginError)));
		log('   signed in as', session.address);
		const claims = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url'));
		if (claims.aud !== APP || claims.sub !== USER_ACCOUNT)
			failures.push(`token claims ${JSON.stringify(claims)}`);

		// --- 3. Checkout: the phone pays ---
		log('3. checkout, paid from the phone');
		const before = await (
			await fetch(`${API}/v1/status?product=${productId}&plan=pro&user=${USER_ACCOUNT}`)
		).json();
		// The developer's site reads the status from the browser too (CORS), cached or not.
		for (let i = 0; i < 2; i++) {
			const fromBrowser = await site.evaluate(
				(url) =>
					fetch(url).then(
						(r) => r.ok,
						() => false
					), // a CORS refusal rejects the fetch
				`${API}/v1/status?product=${productId}&plan=pro&user=${USER_ACCOUNT}`
			);
			if (!fromBrowser) failures.push(`status is not readable from a browser (attempt ${i + 1})`);
		}
		if (before.active) failures.push('active before paying');
		const [payPopup] = await Promise.all([desktop.waitForEvent('page'), site.click('#buy')]);
		watch(payPopup, 'checkout');
		await payPopup.getByText(productName).waitFor({ timeout: 30_000 });
		await payPopup.getByRole('button', { name: /Phone wallet/ }).click();
		// The session is already approved and the site allowed: no new prompt on the phone.
		await payPopup.getByRole('button', { name: /^Pay \$/ }).click({ timeout: 60_000 });
		await site.waitForFunction(() => window.paid || window.payError, null, { timeout: 120_000 });
		const paid = await site.evaluate(() => window.paid);
		if (!paid) throw new Error('payment failed: ' + (await site.evaluate(() => window.payError)));
		log('   paid', paid.txHash, 'active', paid.active, 'until', paid.expiresAt);

		const after = await (
			await fetch(
				`${API}/v1/status?product=${productId}&plan=pro&user=${USER_ACCOUNT}&fresh=${Date.now()}`
			)
		).json();
		if (!after.active) failures.push('not active after paying');

		// --- 4. The phone page is closed by accident while a payment waits for it; the user reopens it ---
		log(
			'4. renewal with the phone page closed: the site shows how to resume, the phone reopens sub3 connect'
		);
		await phone.close();
		await site.evaluate(() => (window.paid = undefined));
		const [renewPopup] = await Promise.all([desktop.waitForEvent('page'), site.click('#buy')]);
		watch(renewPopup, 'renewal');
		await renewPopup.getByRole('button', { name: /Phone wallet/ }).click({ timeout: 30_000 });
		// Connecting waits for the phone: the checkout says so and offers a code to reopen sub3 connect.
		await renewPopup.getByText('Reopen sub3 connect on your phone').waitFor({ timeout: 30_000 });
		const resumeUrl = await renewPopup.locator('.qr').last().getAttribute('data-value');
		if (resumeUrl !== `${SITE}/connect`) failures.push(`resume code points at ${resumeUrl}`);
		const phoneAgain = await phoneContext.newPage(); // same wallet app: its storage still holds the session
		watch(phoneAgain, 'phone (reopened)');
		await phoneAgain.goto(resumeUrl);
		await renewPopup.getByRole('button', { name: /^Pay \$/ }).waitFor({ timeout: 60_000 });
		// Now close it again mid-payment: the pill turns offline and the panel offers the way back.
		await phoneAgain.close();
		await renewPopup.getByRole('button', { name: /^Pay \$/ }).click();
		await renewPopup.getByText('Your phone is not connected').waitFor({ timeout: 30_000 });
		log('   offline panel shown while the payment waits');
		const phoneThird = await phoneContext.newPage();
		watch(phoneThird, 'phone (third)');
		await phoneThird.goto(resumeUrl);
		await site.waitForFunction(() => window.paid || window.payError, null, { timeout: 120_000 });
		const renewed = await site.evaluate(() => window.paid);
		if (!renewed)
			throw new Error('renewal failed: ' + (await site.evaluate(() => window.payError)));
		if (!(renewed.expiresAt > paid.expiresAt))
			failures.push(`renewal did not extend: ${renewed.expiresAt} <= ${paid.expiresAt}`);
		log('   renewed after resuming; active until', renewed.expiresAt);

		// The dashboard sees the payments.
		await dashboard.reload();
		await dashboard.getByRole('button', { name: /Dev Wallet/ }).click();
		await dashboard
			.locator('.product', { hasText: productName })
			.getByText('2 payments')
			.waitFor({ timeout: 30_000 });
		log('   dashboard shows the payment');
	} finally {
		await browser.close();
		app.close();
	}
	if (failures.length) {
		console.error('FAILED:\n- ' + failures.join('\n- '));
		process.exit(1);
	}
	log('all end-to-end checks passed');
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
