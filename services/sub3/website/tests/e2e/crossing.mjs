// End-to-end test of paying from another network on the hosted checkout, in a real browser, on a deployed sandbox:
// a wallet that holds USDC only on Base Sepolia buys an item that exists only on Arc Testnet.
//
//   cd website && NODE_USE_ENV_PROXY=1 node tests/e2e/crossing.mjs [site] [screenshot directory]
//
// `site` defaults to https://staging.sub3.dev/sandbox. Needs contracts/.env (TEST_KEY, with test USDC on Base
// Sepolia) and Playwright Chromium. The wallet is a mock EIP-1193 provider whose requests are answered from Node by
// a fresh key: it never sends a transaction, and signs typed data only for the network it is on, as wallets do.
// The product is the test merchant's x402lab/app, item `taste` ($0.50 for 50 credits).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const site = (process.argv[2] ?? 'https://staging.sub3.dev/sandbox').replace(/\/$/, '');
const shots = process.argv[3];
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const env = Object.fromEntries(
	readFileSync(`${root}contracts/.env`, 'utf8')
		.split('\n')
		.map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\s#]*)"?/))
		.filter(Boolean)
		.map(([, key, value]) => [key, value])
);
const network = await (await fetch(`${site}/v1/network`)).json();
const source = network.sources?.find((s) => s.chainId === 84532);
assert(network.router && source, `${site} does not offer paying from Base Sepolia`);

const token = parseAbi([
	'function balanceOf(address) view returns (uint256)',
	'function transfer(address, uint256) returns (bool)'
]);
const baseRpc = http(env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org', { retryCount: 5 });
const arcRpc = http(env.ARC_TESTNET_RPC_URL, { retryCount: 5 });
const base = createPublicClient({ transport: baseRpc });
const arc = createPublicClient({ transport: arcRpc });
const balanceOn = (client, address, who) =>
	client.readContract({ address, abi: token, functionName: 'balanceOf', args: [who] });

// The payer: a fresh key with USDC on Base Sepolia only. What the page will ask for is asked first.
const payer = privateKeyToAccount(generatePrivateKey());
const link = `${site}/v1/x402/x402lab/app/taste?user=${payer.address}&refund=${payer.address}&network=84532`;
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
const funding = await funder.writeContract({
	address: source.token,
	abi: token,
	functionName: 'transfer',
	args: [payer.address, amount]
});
await base.waitForTransactionReceipt({ hash: funding });
log(`payer ${payer.address} holds ${amount} units on Base Sepolia, nothing on Arc Testnet`);

// --- the wallet ---
let chain = `0x${network.chainId.toString(16)}`;
const asked = [];
async function wallet(method, params) {
	asked.push(method);
	const refuse = (code, message) => ({ error: { code, message } });
	switch (method) {
		case 'eth_requestAccounts':
		case 'eth_accounts':
			return { result: [payer.address] };
		case 'eth_chainId':
			return { result: chain };
		case 'wallet_switchEthereumChain':
			chain = params[0].chainId;
			return { result: null };
		case 'wallet_addEthereumChain':
			return { result: null };
		case 'eth_signTypedData_v4': {
			const document = JSON.parse(params[1]);
			if (params[0].toLowerCase() !== payer.address.toLowerCase())
				return refuse(4100, 'not this account');
			if (BigInt(document.domain.chainId) !== BigInt(chain))
				return refuse(-32602, 'chainId does not match the connected chain');
			const types = { ...document.types };
			delete types.EIP712Domain;
			return {
				result: await payer.signTypedData({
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
try {
	const context = await browser.newContext({ viewport: { width: 520, height: 1500 } });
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
	const page = await context.newPage();
	const shot = async (name) =>
		shots && (await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }));
	await page.goto(`${site}/checkout?product=x402lab/app&item=taste&user=${payer.address}`);

	// Two ways to pay are offered; this network's own is chosen until the person chooses the other.
	// The currency is named once; what is chosen is the network.
	const options = page.getByRole('radiogroup', { name: 'Network' }).getByRole('radio');
	await options.nth(1).waitFor({ timeout: 30_000 });
	assert.equal(await options.count(), 2);
	assert.match(await options.nth(0).textContent(), /Arc Testnet/);
	assert.match(await options.nth(1).textContent(), /Base Sepolia/);
	assert.match(await options.nth(1).textContent(), /\+\$0\.03/);
	assert.equal(await options.nth(0).getAttribute('aria-checked'), 'true');
	await shot('1-arc-chosen');

	await page.getByRole('button', { name: /E2E Wallet/ }).click();
	// With nothing on Arc, paying there is not possible; on Base it is.
	await page.getByText(/Not enough USDC on Arc Testnet/).waitFor({ timeout: 30_000 });
	await options.nth(1).click();
	await page.getByText('Carried from Base Sepolia to Arc Testnet').waitFor({ timeout: 30_000 });
	await page
		.getByText(/USDC on Base Sepolia/)
		.first()
		.waitFor();
	// The price is asked from the endpoint: the button names it once it is known.
	const dollars = (Number(amount) / 1e6).toString();
	const pay = page.getByRole('button', { name: `Pay $${dollars}`, exact: true });
	await pay.waitFor({ timeout: 30_000 });
	assert.equal(await pay.isEnabled(), true, 'a wallet with a key needs no confirmation');
	await shot('2-base-chosen');

	const started = Date.now();
	await pay.click();
	// While it is on its way the page says what is happening; then the receipt.
	await page
		.getByText(/Sending your payment from Base Sepolia to Arc Testnet/)
		.waitFor({ timeout: 30_000 });
	await shot('3-sending');
	await page.locator('.card.done').waitFor({ timeout: 120_000 });
	log(`paid from Base Sepolia in ${((Date.now() - started) / 1000).toFixed(1)} s`);
	await shot('4-done');

	// The receipt names the purchase; the steps behind it can be opened, each with its transaction where it
	// happened.
	const receipt = page.locator('.card.done');
	assert.match(await receipt.locator('.receipt').innerText(), /Purchase on Arc Testnet/);
	await receipt.locator('details.steps summary').click();
	const steps = receipt.locator('details.steps li');
	assert.equal(await steps.count(), 3);
	const [sent, received, purchased] = await steps.evaluateAll((items) =>
		items.map((li) => ({
			text: li.querySelector('span').textContent,
			href: li.querySelector('a').href
		}))
	);
	assert.match(sent.text, /Sent from Base Sepolia/);
	assert.match(received.text, /Received on Arc Testnet/);
	assert.match(purchased.text, /Purchased on Arc Testnet/);
	assert(sent.href.startsWith(source.explorer), sent.href);
	assert(purchased.href.startsWith(network.explorer), purchased.href);
	assert.equal(received.href, purchased.href, 'receiving and purchasing are one transaction');
	const burn = await base.getTransactionReceipt({ hash: sent.href.split('/tx/')[1] });
	assert.equal(
		burn.to.toLowerCase(),
		source.portal.toLowerCase(),
		'the first step is the burn at the portal'
	);
	const purchase = await arc.getTransactionReceipt({ hash: purchased.href.split('/tx/')[1] });
	assert.equal(purchase.status, 'success');
	await shot('5-steps');

	// What happened, read from the API and the chains.
	const orders = await (
		await fetch(`${site}/v1/orders?product=x402lab/app&user=${payer.address}`)
	).json();
	assert.equal(orders.total, '1');
	assert.equal(orders.orders[0].item, 'taste');
	assert.equal(orders.orders[0].credits, '50');
	assert.equal(orders.orders[0].payer.toLowerCase(), network.router.toLowerCase());
	assert.equal(
		await balanceOn(base, source.token, payer.address),
		0n,
		'the payer paid the quoted amount on Base'
	);
	assert.equal(await base.getTransactionCount({ address: payer.address }), 0);
	assert.equal(await arc.getTransactionCount({ address: payer.address }), 0);
	assert.deepEqual(
		asked.filter((m) => m.startsWith('eth_send') || m === 'wallet_sendCalls'),
		[],
		'the wallet was never asked to send a transaction'
	);
	assert.equal(asked.filter((m) => m === 'eth_signTypedData_v4').length, 1, 'one signature');
	log('ok: one signature on Base Sepolia, no transaction, the order is on Arc Testnet');
} catch (error) {
	failed = true;
	console.error(error);
} finally {
	await browser.close();
}
process.exit(failed ? 1 : 0);
