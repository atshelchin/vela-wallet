// The deployed demo, end to end, in a real browser on the sandbox: sign in on sub3's hosted /login, buy a credit
// pack on the hosted /checkout paying with USDC on Base Sepolia, come back, and use a credit.
//
//   cd website && NODE_USE_ENV_PROXY=1 node tests/e2e/demo-live.mjs [demo] [screenshot directory]
//
// `demo` defaults to https://demo.sub3.dev/sandbox/. Needs contracts/.env (TEST_KEY, with test USDC on Base Sepolia)
// and Playwright Chromium. The wallet is a mock EIP-1193 provider answered from Node by a fresh key: it signs
// messages and typed data and never sends a transaction, so the payment goes the way an agent's would.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const demo = (process.argv[2] ?? 'https://demo.sub3.dev/sandbox/').replace(/\/?$/, '/');
const shots = process.argv[3];
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const env = Object.fromEntries(
	readFileSync(`${root}contracts/.env`, 'utf8')
		.split('\n')
		.map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\s#]*)"?/))
		.filter(Boolean)
		.map(([, key, value]) => [key, value])
);
const config = await (await fetch(new URL('api/config', demo))).json();
const sub3 = config.api.replace(/\/$/, '');
const network = await (await fetch(`${sub3}/v1/network`)).json();
const source = network.sources?.find((s) => s.chainId === 84532);
assert(source, `${sub3} does not offer paying from Base Sepolia`);
const pack = config.items.find((item) => item.kind === 'pack' && item.active);
assert(pack, `${config.product} has no credit pack on the sandbox`);

const token = parseAbi([
	'function balanceOf(address) view returns (uint256)',
	'function transfer(address,uint256) returns (bool)'
]);
const baseRpc = http(source.addEthereumChain?.rpcUrls?.[0] ?? 'https://sepolia.base.org');
const base = createPublicClient({ transport: baseRpc });

// The buyer: a fresh key with USDC on Base Sepolia only, enough for one pack.
const buyer = privateKeyToAccount(generatePrivateKey());
const link = `${sub3}/v1/x402/${config.product}/${pack.key}?user=${buyer.address}&network=84532`;
const quote = (await (await fetch(link)).json()).accepts.find((o) => o.network === 'eip155:84532');
const amount = BigInt(quote.amount);
const funder = createWalletClient({
	account: privateKeyToAccount(env.TEST_KEY),
	chain: {
		id: 84532,
		name: 'Base Sepolia',
		nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
		rpcUrls: { default: { http: [] } }
	},
	transport: baseRpc
});
await base.waitForTransactionReceipt({
	hash: await funder.writeContract({
		address: source.token,
		abi: token,
		functionName: 'transfer',
		args: [buyer.address, amount]
	})
});
log(`buyer ${buyer.address} holds ${amount} units on Base Sepolia`);

let chain = `0x${network.chainId.toString(16)}`;
async function wallet(method, params) {
	const refuse = (code, message) => ({ error: { code, message } });
	switch (method) {
		case 'eth_requestAccounts':
		case 'eth_accounts':
			return { result: [buyer.address] };
		case 'eth_chainId':
			return { result: chain };
		case 'wallet_switchEthereumChain':
			chain = params[0].chainId;
			return { result: null };
		case 'wallet_addEthereumChain':
			return { result: null };
		case 'personal_sign':
			return { result: await buyer.signMessage({ message: { raw: params[0] } }) };
		case 'eth_signTypedData_v4': {
			const document = JSON.parse(params[1]);
			if (BigInt(document.domain.chainId) !== BigInt(chain))
				return refuse(-32602, 'chainId does not match the connected chain');
			const types = { ...document.types };
			delete types.EIP712Domain;
			return {
				result: await buyer.signTypedData({
					domain: document.domain,
					types,
					primaryType: document.primaryType,
					message: document.message
				})
			};
		}
		default:
			return refuse(4200, `${method} is not supported by this test wallet`);
	}
}

const browser = await chromium.launch(
	process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}
);
let failed = false;
let page;
const shot = async (name) =>
	shots && page && (await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }));
try {
	const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
	await context.exposeFunction('__wallet', wallet);
	await context.addInitScript(() => {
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
		const info = { uuid: crypto.randomUUID(), name: 'E2E Wallet', icon: '', rdns: 'dev.sub3.test' };
		const announce = () =>
			window.dispatchEvent(
				new CustomEvent('eip6963:announceProvider', { detail: Object.freeze({ info, provider }) })
			);
		window.addEventListener('eip6963:requestProvider', announce);
		announce();
	});
	page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));

	// 1. Sign in on sub3's hosted page, and come back signed in.
	await page.goto(demo);
	await page.getByRole('heading', { level: 1 }).waitFor();
	await shot('1-first-screen');
	await page.locator('#signin:not([disabled])').click();
	await page.waitForURL(/\/login\?/);
	await page.getByRole('button', { name: /E2E Wallet/ }).click();
	await page.waitForURL((url) => url.href.startsWith(demo) && !url.pathname.includes('/login'), {
		timeout: 60_000
	});
	await page.locator('#signout:not([hidden])').waitFor({ timeout: 30_000 });
	log('signed in');
	await shot('2-signed-in');

	// 2 and 3. What the app knows (nothing yet), then the pack on sub3's checkout, paid from Base Sepolia.
	await page.locator('#to-buy').click();
	await shot('3-buy');
	const buy = page
		.locator('.item')
		.filter({ has: page.locator('strong', { hasText: pack.name || pack.key }) })
		.getByRole('button')
		.first();
	await buy.click();
	await page.waitForURL(/\/checkout\?/, { timeout: 30_000 });
	const options = page.getByRole('radiogroup', { name: 'Network' }).getByRole('radio');
	await options.nth(1).waitFor({ timeout: 30_000 });
	await page.getByRole('button', { name: /E2E Wallet/ }).click();
	await options.nth(1).click();
	const pay = page.getByRole('button', { name: /^Pay \$/ });
	await pay.waitFor({ timeout: 30_000 });
	await shot('4-checkout');
	const started = Date.now();
	await pay.click();
	await page.locator('.card.done').waitFor({ timeout: 120_000 });
	log(`paid from Base Sepolia in ${((Date.now() - started) / 1000).toFixed(1)} s`);
	await shot('5-receipt');

	// 4. Back at the demo: the payment is found and the credits are there.
	await page.getByRole('button', { name: /^Back to / }).click();
	await page.waitForURL((url) => url.href.startsWith(demo), { timeout: 30_000 });
	await page.locator('#to-use').waitFor({ timeout: 90_000 });
	await shot('6-what-changed');
	assert.match(
		await page.locator('#body-4').innerText(),
		/Payment confirmed[\s\S]*Credits\s+0\s*→\s*\d+/
	);

	// 5. Use it.
	await page.locator('#to-use').click();
	await page.locator('#run:not([disabled])').click();
	await page.locator('#charged:not([hidden])').waitFor({ timeout: 30_000 });
	assert.equal(await page.locator('#result').innerText(), 'HELLO SUB3');
	log('used:', await page.locator('#charged').innerText());
	await shot('7-used');
	await page.locator('#finish').click();
	await shot('8-finished');
	assert.deepEqual(errors, [], 'no errors on the page');
	log(
		'ok: signed in, bought a pack from Base Sepolia on the hosted checkout, came back and used it'
	);
} catch (error) {
	failed = true;
	await shot('failed').catch(() => {});
	console.error(error);
	if (page) console.error('at', page.url().slice(0, 200));
} finally {
	await browser.close();
}
process.exit(failed ? 1 : 0);
