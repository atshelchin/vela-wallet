// A reference agent: a program with its own wallet that uses an app selling with sub3 and, when the app says its
// credits ran out, buys more by itself. No browser, no transaction of its own, no gas: it signs a sign-in message
// and, to buy, one USDC transfer that sub3 submits (x402). Copy `signIn` and `buy` into any agent.
//
//   AGENT_KEY=0x… node agent.mjs http://localhost:3317 "some text"
//
// AGENT_KEY is the key of a wallet made for this agent, holding only what it may spend: USDC on Arc (on the
// sandbox, free test USDC from https://faucet.circle.com). MAX_PRICE is the most it pays at once, in dollars
// (default 1). AGENT_NETWORK is the chain id of another network to pay on, where sub3 offers one (84532: USDC
// on Base Sepolia). x402 purchases are a preview on the sandbox: https://sub3.dev/llms.txt.
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { ExactEvmScheme } from '@x402/evm';
import { wrapFetchWithPaymentFromConfig } from '@x402/fetch';
import { privateKeyToAccount } from 'viem/accounts';

// Signs in to an app as the agent's wallet and returns the session token a person gets from sub3's /login page,
// without a browser. `api` is sub3's base URL for the network; `origin` is the app's exact origin, which becomes
// the token's audience. Send the token to the app as `Authorization: Bearer <token>`; it is valid for 7 days.
export async function signIn(api, origin, account) {
	const post = async (path, body = {}) => {
		const response = await fetch(api + path, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		const answer = await response.json().catch(() => ({}));
		if (!response.ok) throw new Error(`sub3 ${path}: ${response.status} ${answer.error ?? ''}`);
		return answer;
	};
	const { chainId } = await (await fetch(`${api}/v1/network`)).json();
	const { nonce, issuedAt, domain, uri } = await post('/v1/auth/nonce');
	const message = [
		`${domain} wants you to sign in with your Ethereum account:`,
		account.address,
		'',
		`Sign in to ${origin} with sub3.`,
		'',
		`URI: ${uri}`,
		'Version: 1',
		`Chain ID: ${chainId}`,
		`Nonce: ${nonce}`,
		`Issued At: ${issuedAt}`,
		'Resources:',
		`- ${origin}`
	].join('\n');
	const signature = await account.signMessage({ message });
	return (await post('/v1/auth/verify', { message, signature })).token;
}

// Pays one x402 purchase link with the stock x402 client and returns sub3's receipt (the order). The client
// refuses a quote above `maxPrice` dollars before it signs anything. A 502 leaves the outcome unknown, a 202
// says the money is on its way from another network, and a 429 that sub3 takes no more payments this minute:
// the same signed payment is sent again, which is safe because an order is bought at most once. Never sign a
// new one.
export async function buy(url, account, maxPrice, { wait = 2000 } = {}) {
	let payment; // the PAYMENT-SIGNATURE header as the client sent it
	const pay = wrapFetchWithPaymentFromConfig(
		(input, init) => {
			const request = new Request(input, init);
			payment = request.headers.get('PAYMENT-SIGNATURE') ?? payment;
			return fetch(request);
		},
		{
			schemes: [{ network: 'eip155:*', client: new ExactEvmScheme(account) }],
			spendControls: { maxAmountPerPayment: `$${maxPrice}` }
		}
	);
	let response = await pay(url);
	for (let attempt = 0; [202, 429, 502].includes(response.status) && payment && attempt < 10; attempt++) {
		await sleep(wait);
		response = await fetch(url, { headers: { 'PAYMENT-SIGNATURE': payment } });
	}
	const answer = await response.json().catch(() => ({}));
	if (response.status !== 200)
		throw new Error(`Not bought (${response.status} ${answer.code ?? ''}): ${answer.error ?? ''}`);
	return answer;
}

// Uses the app as a signed-in customer (the example app's POST /api/run). When the app answers 402 with
// purchase links, buys the cheapest pack within `maxPrice`, for this wallet, and tries again. It pays at most
// once: after a purchase, or while the app reports payments still confirming, it waits instead. `network` is
// the chain id of the network to pay on when it is not sub3's own: the link then offers that one first.
export async function run(app, account, text, { maxPrice = 1, network, wait = 3000, log = () => {} } = {}) {
	const at = (path) => new URL(path, app.endsWith('/') ? app : `${app}/`).href;
	const config = await (await fetch(at('api/config'))).json();
	const token = await signIn(config.api ?? config.site, new URL(app).origin, account);
	const key = randomUUID(); // one action, however often it is sent
	let receipt;
	for (let attempt = 0; attempt < 10; attempt++) {
		const response = await fetch(at('api/run'), {
			method: 'POST',
			headers: {
				authorization: `Bearer ${token}`,
				'content-type': 'application/json',
				'idempotency-key': key
			},
			body: JSON.stringify({ text })
		});
		const answer = await response.json().catch(() => ({}));
		if (response.ok) return { result: answer, receipt };
		if (response.status !== 402) throw new Error(`${response.status}: ${answer.error ?? ''}`);
		if (receipt || answer.pending > 0) {
			log(receipt ? 'Paid; waiting for the app to credit it' : 'A payment is still confirming');
			await sleep(wait);
			continue;
		}
		const mine = (offer) =>
			new URL(offer.url).searchParams.get('user')?.toLowerCase() === account.address.toLowerCase();
		const [offer] = (answer.purchase ?? [])
			.filter((offer) => Number(offer.price) <= maxPrice && mine(offer))
			.sort((a, b) => Number(a.price) - Number(b.price));
		if (!offer) throw new Error(`Out of credits, and nothing is offered for $${maxPrice} or less`);
		log(`Out of credits: buying ${offer.name} for $${offer.price}`);
		const link = new URL(offer.url);
		if (network) link.searchParams.set('network', String(network));
		receipt = await buy(link.href, account, maxPrice);
	}
	throw new Error(
		receipt
			? `Paid (order ${receipt.orderId}) and not credited yet: try again later, do not pay again`
			: 'A payment is still confirming: try again later'
	);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [app, text = 'hello'] = process.argv.slice(2);
	if (!app || !/^0x[0-9a-fA-F]{64}$/.test(process.env.AGENT_KEY ?? '')) {
		console.error('Usage: AGENT_KEY=0x<the agent wallet key> node agent.mjs <app URL> [text]');
		process.exit(2);
	}
	const account = privateKeyToAccount(process.env.AGENT_KEY);
	console.log(`Agent ${account.address}`);
	const { result, receipt } = await run(app, account, text, {
		maxPrice: Number(process.env.MAX_PRICE ?? 1),
		network: process.env.AGENT_NETWORK,
		log: console.log
	});
	if (receipt)
		console.log(`Bought ${receipt.item}: ${receipt.credits} credits for $${receipt.amount}`);
	console.log(result);
}
