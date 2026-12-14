#!/usr/bin/env node
// End-to-end proof of elume's paid API against the sub3 SANDBOX (Arc Testnet,
// test USDC), as an agent with only a wallet key would use it:
//
// NOT YET UPDATED to the points model (migrations/0008_points.sql, docs/api.md
// "Prices and billing"): one request = 1 point, and a pack tops up a plan, so
// without a plan the 402 is `reason: "no_plan"` with no pack links, and steps
// b–d below no longer hold in this order (the tier must come first; `charged`
// is `{ kind: "plan" | "pack", points, left, frozen }`). Rewrite before running.
//
//   a. headless sign-in (sub3 /v1/auth/nonce + /v1/auth/verify) → GET /api/v1/account
//   b. POST /api/v1/inspect with no credits → 402 with sub3's x402 purchase links
//   c. buy one pack through sub3's x402 link with the stock @x402 client;
//      the retry is served, and the receipt is credited exactly once
//   d. the inspection is charged in credits
//   e. buy the tier for one month on chain (Sub3Checkout.subscribe, sub3 spec §1.4),
//      then the next inspection is paid from the allowance, credits untouched
//
//   SUB3_AGENT_KEY=0x… ELUME_URL=http://localhost:5198 node scripts/sub3/e2e-sandbox.mjs
//
// Environment:
//   SUB3_AGENT_KEY   a TESTNET wallet key (read, never printed). It pays real test USDC:
//                    a $2 pack and, for step e, one $9 month of the tier.
//   ELUME_URL        the elume server (its /api/v1/config must say billing "sandbox")
//   SUB3_TOOLS       private directory (0700) for viem and the stock x402 client;
//                    default ~/.cache/elume-sub3-tools. See tools.mjs
//   SKIP_TIER=1      skip step e
//
// Refuses to run unless the server bills on https://sub3.dev/sandbox.
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { install, toolsDir } from './tools.mjs';

const ELUME = (process.env.ELUME_URL ?? 'http://localhost:5198').replace(/\/$/, '');
const KEY = process.env.SUB3_AGENT_KEY ?? '';
if (!/^0x[0-9a-fA-F]{64}$/.test(KEY)) {
	console.error('Set SUB3_AGENT_KEY to a testnet wallet key (0x + 64 hex).');
	process.exit(2);
}

// --- tools outside the repo, in a private checked directory (tools.mjs) -----
const tools = toolsDir();
install(tools, ['viem@2.38.0', '@x402/fetch@2.31.0', '@x402/evm@2.31.0']);
const deps = path.join(tools, 'elume-e2e-deps.mjs');
writeFileSync(
	deps,
	[
		"export { privateKeyToAccount } from 'viem/accounts';",
		"export { createPublicClient, createWalletClient, http, keccak256, toBytes, parseAbi } from 'viem';",
		"export { ExactEvmScheme } from '@x402/evm';",
		"export { wrapFetchWithPaymentFromConfig } from '@x402/fetch';"
	].join('\n'),
	{ mode: 0o600 }
);
const v = await import(pathToFileURL(deps).href);

// --- helpers ----------------------------------------------------------------
const account = v.privateKeyToAccount(KEY);
const t0 = Date.now();
const log = (step, what, data) =>
	console.log(
		`[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s] ${step} ${what}${data === undefined ? '' : ' ' + JSON.stringify(data)}`
	);
const fail = (message) => {
	console.error(`FAILED: ${message}`);
	process.exit(1);
};
const expect = (ok, message) => ok || fail(message);

async function getJson(url, init) {
	const response = await fetch(url, init);
	return { status: response.status, body: await response.json().catch(() => ({})) };
}

// --- 0. the server bills on the sandbox --------------------------------------
const config = (await getJson(`${ELUME}/api/v1/config`)).body;
expect(
	config.billing === 'sandbox',
	`the server must bill on the sub3 sandbox (billing: ${config.billing})`
);
expect(config.sub3.site === 'https://sub3.dev/sandbox', 'refusing: not the sub3 sandbox');
const { api, origin, product } = config.sub3;
log('0', 'server', {
	elume: ELUME,
	billing: config.billing,
	product,
	origin,
	prices: config.prices
});
log('0', 'agent wallet', account.address);

// --- a. headless sign-in (sub3 llms.txt §7, spec §2.8; the reference agent's signIn) ---
async function signIn() {
	const post = async (p, body = {}) => {
		const r = await getJson(api + p, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		expect(r.status === 200, `sub3 ${p}: ${r.status} ${r.body.error ?? ''}`);
		return r.body;
	};
	const { chainId } = (await getJson(`${api}/v1/network`)).body;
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
	const answer = await post('/v1/auth/verify', { message, signature });
	return answer;
}
const session = await signIn();
log('a', 'signed in', {
	address: session.address,
	audience: session.audience,
	expiresAt: session.expiresAt
});
const auth = { authorization: `Bearer ${session.token}` };
const accountOf = async (query = '') => {
	const r = await getJson(`${ELUME}/api/v1/account${query}`, { headers: auth });
	expect(r.status === 200, `account: ${r.status} ${r.body.error ?? ''}`);
	return r.body;
};
let me = await accountOf('?fresh=1');
log('a', 'GET /api/v1/account', {
	address: me.address,
	membership: me.membership,
	allowance: me.allowance,
	credits: me.credits,
	billing: me.billing,
	packs: me.purchase.packs.map((p) => ({
		item: p.item,
		price: p.price,
		credits: p.credits,
		x402: Boolean(p.x402)
	}))
});

const REQUEST = {
	request: {
		method: 'personal_sign',
		params: ['0x48656c6c6f2066726f6d2074686520656c756d6520653265', account.address]
	}
};
const inspect = (key = randomUUID()) =>
	getJson(`${ELUME}/api/v1/inspect`, {
		method: 'POST',
		headers: { ...auth, 'content-type': 'application/json', 'idempotency-key': key },
		body: JSON.stringify(REQUEST)
	});

// --- b. no credits → 402 ----------------------------------------------------
const member = me.membership?.active === true;
let first = null;
if (me.credits === 0 && !member) {
	first = await inspect();
	expect(first.status === 402, `expected 402 with no credits, got ${first.status}`);
	log('b', 'POST /api/v1/inspect → 402', first.body);
	expect(first.body.code === 'payment_required', 'the 402 has code payment_required');
	expect(
		Array.isArray(first.body.purchase) && first.body.purchase.length > 0,
		'the 402 lists x402 purchase links'
	);
} else {
	log('b', 'skipped: this wallet already has credits or a tier from an earlier run', {
		credits: me.credits,
		member
	});
}

// --- c. buy a pack with the stock x402 client, retry --------------------------
async function buy(url, maxPrice) {
	let payment;
	const pay = v.wrapFetchWithPaymentFromConfig(
		(input, init) => {
			const request = new Request(input, init);
			payment = request.headers.get('PAYMENT-SIGNATURE') ?? payment;
			return fetch(request);
		},
		{
			schemes: [{ network: 'eip155:*', client: new v.ExactEvmScheme(account) }],
			spendControls: { maxAmountPerPayment: `$${maxPrice}` }
		}
	);
	let response = await pay(url);
	for (
		let attempt = 0;
		[202, 429, 502].includes(response.status) && payment && attempt < 10;
		attempt++
	) {
		await sleep(2000);
		response = await fetch(url, { headers: { 'PAYMENT-SIGNATURE': payment } });
	}
	const answer = await response.json().catch(() => ({}));
	expect(
		response.status === 200,
		`x402 purchase: ${response.status} ${answer.code ?? ''} ${answer.error ?? ''}`
	);
	return answer;
}

if (first) {
	const offer = first.body.purchase.find(
		(o) => new URL(o.url).searchParams.get('user')?.toLowerCase() === account.address.toLowerCase()
	);
	expect(offer, 'a purchase link for this wallet');
	log('c', `buying ${offer.name} for $${offer.price} via x402`, { url: offer.url });
	const receipt = await buy(offer.url, Number(offer.price));
	log('c', 'sub3 x402 → 200 receipt', {
		orderId: receipt.orderId,
		kind: receipt.kind,
		item: receipt.item,
		credits: receipt.credits,
		amount: receipt.amount,
		confirmed: receipt.confirmed,
		transaction: receipt.transaction
	});

	// --- retry the same request until elume has credited the order ---
	const key = randomUUID();
	let served;
	for (let attempt = 0; attempt < 20; attempt++) {
		const r = await inspect(key);
		if (r.status === 200) {
			served = r;
			break;
		}
		expect(r.status === 402, `retry: ${r.status} ${r.body.error ?? ''}`);
		log('c', `retry ${attempt + 1} → 402`, { pending: r.body.pending, credits: r.body.credits });
		await sleep(3000);
	}
	expect(served, 'the retry was not served within a minute');
	log('d', 'POST /api/v1/inspect → 200', {
		report: served.body.report.kind,
		method: served.body.report.value.method,
		evidence: served.body.evidence.length,
		meta: {
			complete: served.body.meta.complete,
			ranOn: served.body.meta.ranOn,
			sources: served.body.meta.sources,
			charged: served.body.meta.charged
		}
	});
	expect(served.body.meta.charged.kind === 'credits', 'the run is charged in credits');
	const credited = Number(receipt.credits);
	expect(served.body.meta.charged.remaining === me.credits + credited - 1, 'credits = pack − 1');

	// --- the receipt is credited exactly once, however often orders are synced ---
	const balances = [];
	for (let i = 0; i < 3; i++) balances.push((await accountOf('?fresh=1')).credits);
	log('c', 'credits after 3 forced syncs (idempotent)', balances);
	expect(
		balances.every((b) => b === served.body.meta.charged.remaining),
		'a receipt is credited once'
	);
	me = await accountOf();
}

// --- e. the tier, bought on chain, then allowance before credits --------------
if (process.env.SKIP_TIER !== '1') {
	const network = (await getJson(`${api}/v1/network`)).body;
	const rpc = network.addEthereumChain?.rpcUrls?.[0];
	expect(rpc, 'an RPC for the sandbox chain');
	const chain = {
		id: network.chainId,
		name: network.name,
		nativeCurrency: network.addEthereumChain.nativeCurrency,
		rpcUrls: { default: { http: [rpc] } }
	};
	const client = v.createPublicClient({ chain, transport: v.http(rpc) });
	const wallet = v.createWalletClient({ chain, transport: v.http(rpc), account });
	const abi = v.parseAbi([
		'function quote(bytes32 productId, bytes32 itemId, uint16 units) view returns (uint256 total, uint256 fee, uint256 net)',
		'function getItem(bytes32 productId, bytes32 itemId) view returns ((uint8 kind, bool active, uint16 index, uint16 level, uint96 price, uint96 credits, string key, string name))',
		'function subscribe(bytes32 productId, bytes32 tierId, uint16 months, address beneficiary, uint96 expectedPrice, bytes32 orderId) returns (uint64 start, uint64 end)',
		'function approve(address spender, uint256 amount) returns (bool)'
	]);
	const productId = v.keccak256(v.toBytes(product));
	const tierId = v.keccak256(v.toBytes('pro'));
	if (me.membership?.active) {
		log('e', 'skipped the purchase: the tier is already active', me.membership);
	} else {
		const [total] = await client.readContract({
			address: network.contract,
			abi,
			functionName: 'quote',
			args: [productId, tierId, 1]
		});
		const item = await client.readContract({
			address: network.contract,
			abi,
			functionName: 'getItem',
			args: [productId, tierId]
		});
		log('e', 'buying the tier for 1 month on chain', {
			item: item.key,
			level: item.level,
			total: `${Number(total) / 10 ** network.decimals} ${network.symbol}`
		});
		const approve = await wallet.writeContract({
			address: network.token,
			abi,
			functionName: 'approve',
			args: [network.contract, total]
		});
		await client.waitForTransactionReceipt({ hash: approve });
		const orderId = `0x${randomBytes(32).toString('hex')}`;
		const { request } = await client.simulateContract({
			account,
			address: network.contract,
			abi,
			functionName: 'subscribe',
			args: [productId, tierId, 1, account.address, item.price, orderId]
		});
		const hash = await wallet.writeContract(request);
		const mined = await client.waitForTransactionReceipt({ hash });
		log('e', 'subscribe mined', { hash, status: mined.status, orderId });
		for (let attempt = 0; attempt < 20 && !me.membership?.active; attempt++) {
			await sleep(3000);
			me = await accountOf(`?fresh=1&payer=${account.address}&orderId=${orderId}`);
		}
		expect(me.membership?.active, 'the membership became active');
	}
	log('e', 'account', { membership: me.membership, allowance: me.allowance, credits: me.credits });
	const before = me.credits;
	const r = await inspect();
	expect(r.status === 200, `inspect as a member: ${r.status} ${r.body.error ?? ''}`);
	log('e', 'POST /api/v1/inspect → 200', { charged: r.body.meta.charged });
	expect(r.body.meta.charged.kind === 'allowance', 'a member’s run is paid from the allowance');
	expect(r.body.meta.charged.remaining === before, 'credits untouched');
	const after = await accountOf();
	log('e', 'account after', { allowance: after.allowance, credits: after.credits });
}

log('✓', 'all steps passed');
