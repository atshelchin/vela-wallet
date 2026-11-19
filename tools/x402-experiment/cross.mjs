// The cross-network experiment: an unmodified x402 client holding USDC only on Base Sepolia buys a sub3 item
// that exists only on Arc Testnet, from one signature.
//
//   cd tools/x402-experiment && npm install
//   NODE_USE_ENV_PROXY=1 NO_PROXY=127.0.0.1,localhost node cross.mjs [--redeploy]
//                                 the prototype endpoint in this file, with the experiment's own router and portal
//   NODE_USE_ENV_PROXY=1 NO_PROXY=127.0.0.1,localhost node cross.mjs --endpoint http://127.0.0.1:8317
//                                 the same client against sub3's real API (server/src/api/purchase.rs): a local
//                                 `npm run dev`, or https://staging.sub3.dev/sandbox, with that API's contract,
//                                 router and portal (GET /v1/network)
//
// Needs contracts/.env (ARC_TESTNET_RPC_URL, TEST_KEY; optional BASE_SEPOLIA_RPC_URL) and, for the test account,
// ETH and test USDC on Base Sepolia (https://faucet.circle.com) besides USDC on Arc Testnet. Run
// `node run.mjs --arc-testnet` once before: this uses the same local-development copy of Sub3Checkout
// (deployments/local.json), its merchant x402lab and the experiment's router (.local/x402-experiment.json),
// never the public sandbox contract.
//
// How the money crosses:
//   - On Arc every order has a deposit address at Sub3Router: money there buys that order or is refunded.
//   - On Base, Sub3Portal (contracts/src/Sub3Portal.sol, an experiment) gives that address a deposit address of
//     its own. Money there can only be burned through Circle's CCTP V2 (Fast Transfer) and minted to the order's
//     deposit address on Arc, or refunded on Base if the burn is not possible.
//   - The agent signs one EIP-3009 transfer of Base USDC to the Base deposit address. Whoever relays it submits
//     it on Base, waits for Circle's attestation, and on Arc receives the message and completes the order in one
//     transaction. The relayer decides nothing: every step can be done by anyone.
//
// What stands in for what: the test account is the merchant's owner, the relayer on both networks and the third
// party; `agent` is a fresh key with USDC on Base only; the HTTP server is a prototype of sub3's purchase
// endpoint offering two ways to pay the same order (USDC on Arc, USDC on Base).
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import {
	createPublicClient,
	createWalletClient,
	encodeAbiParameters,
	encodeFunctionData,
	formatUnits,
	getAddress,
	http,
	parseAbi,
	parseEventLogs,
	toHex
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import {
	decodePaymentRequiredHeader,
	decodePaymentResponseHeader,
	decodePaymentSignatureHeader,
	encodePaymentRequiredHeader,
	encodePaymentResponseHeader,
	encodePaymentSignatureHeader
} from '@x402/core/http';
import { ExactEvmScheme } from '@x402/evm';
import { wrapFetchWithPaymentFromConfig } from '@x402/fetch';

/** The base URL of a real sub3 API to buy from, in place of the prototype endpoint in this file. */
const ENDPOINT = process.argv.includes('--endpoint')
	? process.argv[process.argv.indexOf('--endpoint') + 1]?.replace(/\/$/, '')
	: undefined;
const REPO = fileURLToPath(new URL('../../', import.meta.url));
const CONTRACTS = `${REPO}contracts/`;
const HTTP_PORT = 8652;
const SITE = `http://127.0.0.1:${HTTP_PORT}`;
const usd = (units) => `$${formatUnits(units, 6)}`;
const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;

// Circle's CCTP V2 on test networks: the same addresses on every EVM chain.
const TOKEN_MESSENGER = '0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA';
const MESSAGE_TRANSMITTER = '0xE737e5cEBEEBa77EFE34D4aa090756590b1CE275';
const IRIS = 'https://iris-api-sandbox.circle.com';
const MULTICALL = '0xcA11bde05977b3631167028862bE2a173976CA11';
const ARC = { id: 5042002, name: 'Arc Testnet', domain: 26, usdc: '0x3600000000000000000000000000000000000000' };
const BASE = { id: 84532, name: 'Base Sepolia', domain: 6, usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e' };

const env = Object.fromEntries(
	readFileSync(`${CONTRACTS}.env`, 'utf8')
		.split('\n')
		.map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\s#]*)"?/))
		.filter(Boolean)
		.map(([, key, value]) => [key, value])
);
if (!env.ARC_TESTNET_RPC_URL || !env.TEST_KEY) throw Error('contracts/.env needs ARC_TESTNET_RPC_URL and TEST_KEY');
ARC.rpc = env.ARC_TESTNET_RPC_URL;
BASE.rpc = env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org';

// --- contracts ---

const build = spawnSync('forge', ['build'], { cwd: CONTRACTS, encoding: 'utf8' });
if (build.status !== 0) throw Error(`forge build failed:\n${build.stderr}`);
const artifact = (name) => JSON.parse(readFileSync(`${CONTRACTS}out/${name}.sol/${name}.json`, 'utf8'));
const Checkout = artifact('Sub3Checkout');
const Router = artifact('Sub3Router');
const Portal = artifact('Sub3Portal');
const tokenAbi = parseAbi([
	'function balanceOf(address) view returns (uint256)',
	'function transfer(address, uint256) returns (bool)',
	'function authorizationState(address authorizer, bytes32 nonce) view returns (bool)',
	'function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, bytes signature)'
]);
const cctpAbi = parseAbi([
	'function receiveMessage(bytes message, bytes attestation) returns (bool)',
	'function aggregate3((address target, bool allowFailure, bytes callData)[] calls) payable returns ((bool success, bytes returnData)[])'
]);

// --- the two networks ---

function network(config, nativeSymbol) {
	const chain = {
		id: config.id,
		name: config.name,
		nativeCurrency: { name: nativeSymbol, symbol: nativeSymbol, decimals: 18 },
		rpcUrls: { default: { http: [config.rpc] } }
	};
	const transport = http(config.rpc, { retryCount: 5 });
	const pub = createPublicClient({ chain, transport, pollingInterval: 400 });
	const wallet = (account) => createWalletClient({ account, chain, transport });
	const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });
	async function send(from, address, abi, functionName, args = [], gas) {
		const hash = await from.writeContract({ address, abi, functionName, args, gas });
		const receipt = await pub.waitForTransactionReceipt({ hash });
		if (receipt.status !== 'success') throw Error(`${functionName} reverted on ${config.name} (${hash})`);
		return receipt;
	}
	return { ...config, pub, wallet, read, send, balance: (address) => read(config.usdc, tokenAbi, 'balanceOf', [address]) };
}
const arc = network(ARC, 'USDC');
const base = network(BASE, 'ETH');
for (const net of [arc, base])
	if ((await net.pub.getChainId()) !== net.id) throw Error(`${net.name}: unexpected chain id`);

const test = privateKeyToAccount(env.TEST_KEY);
const onArc = arc.wallet(test);
const onBase = base.wallet(test);

let checkout, router, portal;
if (ENDPOINT) {
	// A real API serves its own contract, router and portal.
	const served = await (await fetch(`${ENDPOINT}/v1/network`)).json();
	const source = served.sources?.find((s) => s.chainId === BASE.id);
	if (served.chainId !== ARC.id || !served.router || !source)
		throw Error(`${ENDPOINT} does not offer x402 purchases paid on Base Sepolia`);
	[checkout, router, portal] = [served.contract, served.router, source.portal].map((address) => getAddress(address));
} else {
	const stateFile = `${REPO}.local/x402-cross.json`;
	const experiment = JSON.parse(readFileSync(`${REPO}.local/x402-experiment.json`, 'utf8'));
	checkout = getAddress(JSON.parse(readFileSync(`${REPO}deployments/local.json`, 'utf8')).address);
	router = getAddress(experiment.router);
	if (experiment.checkout !== checkout || !(await arc.pub.getCode({ address: router })))
		throw Error('Run `node run.mjs --arc-testnet` first: the experiment router is missing');
	const saved =
		existsSync(stateFile) && !process.argv.includes('--redeploy') ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
	portal = saved.portal;
	// Version 3 of the experiment's portal: a fee rate and the memo's hash are part of a crossing.
	if (!portal || saved.version !== 4 || !(await base.pub.getCode({ address: portal }))) {
		const hash = await onBase.deployContract({
			abi: Portal.abi,
			bytecode: Portal.bytecode.object,
			args: [BASE.usdc, TOKEN_MESSENGER, ARC.domain]
		});
		portal = getAddress((await base.pub.waitForTransactionReceipt({ hash })).contractAddress);
		mkdirSync(`${REPO}.local`, { recursive: true });
		writeFileSync(stateFile, JSON.stringify({ chainId: BASE.id, portal, destinationDomain: ARC.domain, version: 4 }, null, '\t'));
	}
}

// --- the merchant (on Arc only): x402lab/app, item `taste` ($0.50 for 50 credits) ---

const HANDLE = 'x402lab';
const merchantId = await arc.read(checkout, Checkout.abi, 'merchantIdOf', [HANDLE]);
const APP = await arc.read(checkout, Checkout.abi, 'productIdOf', [HANDLE, 'app']);
const TASTE = await arc.read(checkout, Checkout.abi, 'itemIdOf', ['taste']);
const merchant = await arc.read(checkout, Checkout.abi, 'getMerchant', [merchantId]);
if (getAddress(merchant.owner) !== test.address) throw Error(`${HANDLE} is not the test account's merchant`);
// The merchant is paid to the test account, so nothing is stranded.
if (getAddress(merchant.payTo) !== test.address)
	await arc.send(onArc, checkout, Checkout.abi, 'setMerchant', [merchantId, test.address, 'https://example.com']);
const taste = { kind: 3, level: 0, price: 500_000n, credits: 50n, active: true, key: 'taste', name: 'taste' };
const setTastePrice = (price) => arc.send(onArc, checkout, Checkout.abi, 'setItem', [APP, { ...taste, price }]);
await setTastePrice(taste.price);
const [PRICE] = await arc.read(checkout, Checkout.abi, 'quote', [APP, TASTE, 1]);

// --- what CCTP charges for a fast transfer from Base to Arc ---

const fees = await (await fetch(`${IRIS}/v2/burn/USDC/fees/${BASE.domain}/${ARC.domain}`)).json();
const fastFeeBps = fees.find((fee) => fee.finalityThreshold === 1000)?.minimumFee;
if (fastFeeBps === undefined) throw Error(`No fast transfer from Base to Arc: ${JSON.stringify(fees)}`);
/** The share of the money the crossing may cost, in billionths: CCTP's fee and a fifth more. */
const FEE_RATE = BigInt(Math.ceil((Math.ceil(fastFeeBps * 100_000) * 6) / 5));
/** What to pay on Base so that `total` arrives when the crossing keeps as much as that share allows. */
const amountToPay = (total) => total + (total * FEE_RATE + (1_000_000_000n - FEE_RATE - 1n)) / (1_000_000_000n - FEE_RATE) + 2n;
/** What the prototype endpoint asks for carrying a payment across, paid on Base to whoever relays: $0.03. */
const PROTOTYPE_RELAY_FEE = 30_000n;

// --- the purchase endpoint (what sub3 would host) ---
//
//   GET /x402/{handle}/{product}/{item}?user=0x…
//
// Without a payment: quotes one order and answers 402 with two ways to pay it, USDC on Arc (to the order's
// deposit address) or USDC on Base (to the portal's deposit address for it, the price plus the crossing fee).
// With a payment on Base: relays it across and completes the order on Arc.

let beforeSettle = async () => {}; // test hook: after the client signed, before the endpoint acts
let beforeArrival = async () => {}; // test hook: after the burn on Base, before the mint on Arc
let lastTimings;

const orderToJson = (order) => ({
	...order,
	expectedPrice: order.expectedPrice.toString(),
	expectedCredits: order.expectedCredits.toString()
});
const orderFromJson = (json) => ({
	kind: Number(json.kind),
	productId: json.productId,
	itemId: json.itemId,
	units: Number(json.units),
	beneficiary: getAddress(json.beneficiary),
	expectedPrice: BigInt(json.expectedPrice),
	expectedCredits: BigInt(json.expectedCredits),
	refundTo: getAddress(json.refundTo),
	salt: json.salt
});
/** The order as the portal logs it with a crossing: what lets anyone finish the purchase on Arc. */
const orderType = Router.abi.find((entry) => entry.name === 'orderIdOf').inputs;
const memoOf = (order) => encodeAbiParameters(orderType, [order]);
const transferFromJson = (json) => ({
	recipient: getAddress(json.recipient),
	feeRate: Number(json.feeRate),
	relayTo: getAddress(json.relayTo),
	relayFee: BigInt(json.relayFee),
	refundTo: getAddress(json.refundTo),
	memoHash: json.memoHash
});

async function quote(resource, itemId, user, baseFirst) {
	const listed = await arc.read(checkout, Checkout.abi, 'getItem', [APP, itemId]);
	const order = {
		kind: listed.kind,
		productId: APP,
		itemId,
		units: 1,
		beneficiary: user,
		expectedPrice: listed.price,
		expectedCredits: listed.credits,
		refundTo: user,
		salt: toHex(randomBytes(32))
	};
	const [total] = await arc.read(checkout, Checkout.abi, 'quote', [APP, itemId, 1]);
	const recipient = await arc.read(router, Router.abi, 'depositAddressOf', [order]);
	// The crossing is logged with the order: its memo's hash is the order's id.
	const memoHash = await arc.read(router, Router.abi, 'orderIdOf', [order]);
	const relay = { relayTo: test.address, relayFee: PROTOTYPE_RELAY_FEE.toString() };
	const transfer = { recipient, feeRate: Number(FEE_RATE), refundTo: user, memoHash, ...relay };
	const common = { scheme: 'exact', maxTimeoutSeconds: 300 };
	const extra = { name: 'USDC', version: '2', order: orderToJson(order) };
	const options = [
		{ ...common, network: `eip155:${ARC.id}`, asset: ARC.usdc, amount: total.toString(), payTo: recipient, extra },
		{
			...common,
			network: `eip155:${BASE.id}`,
			asset: BASE.usdc,
			amount: (amountToPay(total) + PROTOTYPE_RELAY_FEE).toString(),
			payTo: await base.read(portal, Portal.abi, 'depositAddressOf', [transfer]),
			extra: { ...extra, transfer }
		}
	];
	return {
		x402Version: 2,
		resource: { url: resource, description: `${listed.name} for ${user}`, mimeType: 'application/json' },
		accepts: baseFirst ? options.reverse() : options
	};
}

async function receiptOf(order) {
	const orderId = await arc.read(router, Router.abi, 'orderIdOf', [order]);
	const receipt = await arc.read(checkout, Checkout.abi, 'orderOf', [router, orderId]);
	return { orderId, receipt, paid: receipt.paidAt !== 0 };
}

/** Circle's attestation for the CCTP message sent in a Base transaction, once it is ready. */
async function attestationOf(transactionHash) {
	for (let attempt = 0; attempt < 600; attempt++) {
		const response = await fetch(`${IRIS}/v2/messages/${BASE.domain}?transactionHash=${transactionHash}`);
		const message = response.ok ? (await response.json()).messages?.[0] : undefined;
		if (message?.status === 'complete' && message.attestation?.startsWith('0x')) return message;
		await sleep(500);
	}
	throw Error(`No attestation for ${transactionHash} after 5 minutes`);
}

/** On Arc, in one transaction: receive the CCTP message (unless someone already has) and complete the order. */
async function arrive(order, { message, attestation }) {
	const calls = [
		{
			target: MESSAGE_TRANSMITTER,
			allowFailure: true,
			callData: encodeFunctionData({ abi: cctpAbi, functionName: 'receiveMessage', args: [message, attestation] })
		},
		{
			target: router,
			allowFailure: false,
			callData: encodeFunctionData({ abi: Router.abi, functionName: 'complete', args: [order] })
		}
	];
	const receipt = await arc.send(onArc, MULTICALL, cctpAbi, 'aggregate3', [calls], 2_500_000n);
	const events = parseEventLogs({ abi: Router.abi, logs: receipt.logs });
	return { receipt, events };
}

async function settleFromBase(payment, itemId, user) {
	const order = orderFromJson(payment.accepted.extra.order);
	const transfer = transferFromJson(payment.accepted.extra.transfer);
	const { authorization, signature } = payment.payload;
	if (order.productId !== APP || order.itemId !== itemId || order.beneficiary !== user) return { error: 'order_mismatch' };
	// The crossing must end at this order's deposit address on Arc, and the payment at the crossing's on Base.
	if (transfer.recipient !== (await arc.read(router, Router.abi, 'depositAddressOf', [order])))
		return { error: 'order_mismatch' };
	const payTo = await base.read(portal, Portal.abi, 'depositAddressOf', [transfer]);
	if (getAddress(authorization.to) !== payTo) return { error: 'recipient_mismatch' };
	if ((await receiptOf(order)).paid) return { order };

	const auth = {
		from: getAddress(authorization.from),
		value: BigInt(authorization.value),
		validAfter: BigInt(authorization.validAfter),
		validBefore: BigInt(authorization.validBefore),
		nonce: authorization.nonce,
		signature
	};
	const started = Date.now();
	const call = { address: portal, abi: Portal.abi, functionName: 'send', args: [transfer, auth, memoOf(order)] };
	try {
		const { result: sent } = await base.pub.simulateContract({ ...call, account: test, gas: 900_000n });
		if (!sent) return { error: 'crossing_unavailable' };
	} catch (error) {
		return { error: 'invalid_payment', detail: error.shortMessage };
	}
	const burn = await base.send(onBase, portal, Portal.abi, 'send', call.args, 900_000n);
	const burned = Date.now();
	const attested = await attestationOf(burn.transactionHash);
	const attestedAt = Date.now();
	await beforeArrival();
	const { receipt, events } = await arrive(order, attested);
	lastTimings = {
		burn: burned - started,
		attestation: attestedAt - burned,
		arrival: Date.now() - attestedAt,
		total: Date.now() - started,
		burnGas: burn.gasUsed,
		arrivalGas: receipt.gasUsed
	};
	const purchased = events.some((event) => event.eventName === 'Purchased');
	const transactions = { burn: burn.transactionHash, arrival: receipt.transactionHash };
	if (!purchased) return { error: 'refunded', transactions, events };
	return { order, transactions, events };
}

const server = createServer(async (req, res) => {
	const reply = (status, headers, body) => {
		res.writeHead(status, { 'content-type': 'application/json', ...headers });
		res.end(JSON.stringify(body));
	};
	try {
		const url = new URL(req.url, SITE);
		const [, prefix, handle, product, itemKey] = url.pathname.split('/');
		if (prefix !== 'x402' || `${handle}/${product}` !== `${HANDLE}/app` || !url.searchParams.get('user'))
			return reply(404, {}, { error: 'not_found' });
		const user = getAddress(url.searchParams.get('user'));
		const itemId = await arc.read(checkout, Checkout.abi, 'itemIdOf', [itemKey]);
		const requote = async (error) => {
			const required = { ...(await quote(url.href, itemId, user, url.searchParams.get('network') === String(BASE.id))), error };
			reply(402, { 'PAYMENT-REQUIRED': encodePaymentRequiredHeader(required) }, { code: error ?? 'payment_required' });
		};
		const header = req.headers['payment-signature'];
		if (!header) return await requote();
		const payment = decodePaymentSignatureHeader(header);
		await beforeSettle(payment);
		// Paying on Arc is what the real endpoint already does (server/src/api/purchase.rs); not repeated here.
		if (payment.accepted.network !== `eip155:${BASE.id}`) return await requote('unsupported_payment');
		const outcome = await settleFromBase(payment, itemId, user);
		if (outcome.error) return await requote(outcome.error);
		const { orderId, receipt } = await receiptOf(outcome.order);
		const response = {
			success: true,
			transaction: outcome.transactions?.arrival ?? '',
			network: `eip155:${ARC.id}`,
			payer: payment.payload.authorization.from
		};
		reply(
			200,
			{ 'PAYMENT-RESPONSE': encodePaymentResponseHeader(response) },
			{ orderId, user: receipt.beneficiary, credits: receipt.credits.toString(), amountUnits: receipt.amount.toString() }
		);
	} catch (error) {
		reply(500, {}, { error: String(error?.shortMessage ?? error?.message ?? error) });
	}
});
if (!ENDPOINT) await new Promise((resolve) => server.listen(HTTP_PORT, '127.0.0.1', resolve));

// --- the agent: the stock x402 client, USDC on Base only ---

const agentAccount = privateKeyToAccount(generatePrivateKey());
const agent = agentAccount.address;
const purchaseUrl = (query = '') =>
	`${ENDPOINT ? `${ENDPOINT}/v1` : SITE}/x402/${HANDLE}/app/taste?user=${agent}${query}`;
/** The requirements the endpoint answers a request without a payment with. */
const requirements = async (query = '') =>
	decodePaymentRequiredHeader((await fetch(purchaseUrl(query))).headers.get('PAYMENT-REQUIRED'));
const onBaseOf = (required) => required.accepts.find((option) => option.network === `eip155:${BASE.id}`);
/** What paying on Base costs: the price and the most the crossing may take, as the endpoint quotes it. */
const QUOTED = onBaseOf(await requirements());
const PAYMENT = BigInt(QUOTED.amount);
/** The relay fee in that quote, and who is paid it on Base. */
const RELAY_FEE = BigInt(QUOTED.extra.transfer.relayFee);
const RELAY_TO = getAddress(QUOTED.extra.transfer.relayTo);
const SCENARIOS = ENDPOINT ? 5n : 3n;
await base.send(onBase, BASE.usdc, tokenAbi, 'transfer', [agent, SCENARIOS * PAYMENT]);

let signatures = 0;
let lastPayment;
let lastHeader;
const signer = {
	address: agent,
	signTypedData: (typedData) => {
		signatures += 1;
		return agentAccount.signTypedData(typedData);
	}
};
/** The fetch the client is given: it sees each payment on its way out, as anyone on the path could. */
const recordingFetch = async (input, init) => {
	const request = new Request(input, init);
	const header = request.headers.get('PAYMENT-SIGNATURE');
	if (header) {
		lastHeader = header;
		lastPayment = decodePaymentSignatureHeader(header);
		if (ENDPOINT) await beforeSettle(lastPayment); // the prototype endpoint runs the hook itself
	}
	return fetch(request);
};
/** The client as an agent with a Base wallet sets it up: it pays on Base, with its default limits. */
const payOnBase = wrapFetchWithPaymentFromConfig(recordingFetch, {
	schemes: [{ network: `eip155:${BASE.id}`, client: new ExactEvmScheme(signer) }]
});
/** The client set up for any EVM network. */
const payAnywhere = wrapFetchWithPaymentFromConfig(recordingFetch, {
	schemes: [{ network: 'eip155:*', client: new ExactEvmScheme(signer) }]
});
const ordersOf = async (user) => (await arc.read(checkout, Checkout.abi, 'ordersOf', [APP, user, 0n, 100n]))[0];

/** What a third party who has seen the payment can do on Base: submit the signed transfer to the token, or
 *  to the portal, which also burns it. */
const authOf = ({ authorization, signature }) => [
	authorization.from,
	BigInt(authorization.value),
	BigInt(authorization.validAfter),
	BigInt(authorization.validBefore),
	authorization.nonce,
	signature
];
const submitToToken = ({ payload }) => {
	const [from, value, ...rest] = authOf(payload);
	return base.send(onBase, BASE.usdc, tokenAbi, 'transferWithAuthorization', [from, payload.authorization.to, value, ...rest]);
};
const submitToPortal = ({ accepted, payload }, memo = memoOf(orderFromJson(accepted.extra.order))) => {
	const [from, value, validAfter, validBefore, nonce, signature] = authOf(payload);
	const auth = { from, value, validAfter, validBefore, nonce, signature };
	const args = [transferFromJson(accepted.extra.transfer), auth, memo];
	return base.send(onBase, portal, Portal.abi, 'send', args, 900_000n);
};
/** The same signed payment, sent again as it was. */
const resend = () => fetch(purchaseUrl(), { headers: { 'PAYMENT-SIGNATURE': lastHeader } });

// --- scenarios ---

const results = [];
let failed = false;
function check(name, condition, detail = '') {
	if (!condition) failed = true;
	results.push(`    ${condition ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
}
async function scenario(title, run) {
	results.push(`\n${title}`);
	signatures = 0;
	beforeSettle = async () => {};
	beforeArrival = async () => {};
	lastTimings = undefined;
	try {
		await run();
	} catch (error) {
		failed = true;
		results.push(`    FAIL threw: ${error?.shortMessage ?? error?.message ?? error}`);
	}
}
const timing = () =>
	lastTimings
		? `Base ${seconds(lastTimings.burn)} + attestation ${seconds(lastTimings.attestation)} + Arc ${seconds(lastTimings.arrival)} = ${seconds(lastTimings.total)}; gas ${lastTimings.burnGas} on Base, ${lastTimings.arrivalGas} on Arc`
		: 'no timings';

results.push(
	`Base Sepolia → Arc Testnet, real test USDC, CCTP V2 Fast Transfer (${fastFeeBps} bps) · @x402/fetch + @x402/evm 2.31.0 · ${ENDPOINT ? `sub3's API at ${ENDPOINT}` : 'the prototype endpoint in this file'}`,
	`checkout ${checkout} · router ${router} (Arc) · portal ${portal} (Base)`,
	`agent ${agent}: ${usd(await base.balance(agent))} on Base, ${usd(await arc.balance(agent))} on Arc`
);

if (ENDPOINT) {
	const timed = async (request) => {
		const started = Date.now();
		const response = await request();
		return { response, took: seconds(Date.now() - started) };
	};

	await scenario('1. One signature on Base buys an item that exists only on Arc', async () => {
		// The link names the network: a client set up for any network then pays there.
		const relayerBefore = await base.balance(RELAY_TO);
		const { response, took } = await timed(() => payAnywhere(purchaseUrl(`&network=${BASE.id}`)));
		const body = await response.json();
		check('the purchase succeeded in one request', response.status === 200, `${response.status} in ${took}`);
		check('asked for Base, the client set up for any network paid on Base', lastPayment.accepted.network === `eip155:${BASE.id}`);
		check('the agent signed once', signatures === 1, `${signatures}`);
		const orders = await ordersOf(agent);
		check('Sub3Checkout on Arc has the order for the agent, at its price', orders.length === 1 && orders[0].order.amount === PRICE, usd(PRICE));
		check('the answer is the order as /v1/orders shows it', body.orderId === orders[0].orderId && body.credits === '50' && body.user?.toLowerCase() === agent.toLowerCase());
		const settled = decodePaymentResponseHeader(response.headers.get('PAYMENT-RESPONSE'));
		const burn = await base.pub.getTransactionReceipt({ hash: settled.transaction });
		check('PAYMENT-RESPONSE names the payment on Base', settled.network === `eip155:${BASE.id}` && burn.status === 'success' && body.source?.transaction === settled.transaction);
		const arrival = await arc.pub.getTransactionReceipt({ hash: body.transaction });
		check('the answer names the transaction on Arc', arrival.status === 'success', `gas ${burn.gasUsed} on Base, ${arrival.gasUsed} on Arc`);
		check('the agent paid the price, the crossing allowance and the relay fee on Base', (await base.balance(agent)) === (SCENARIOS - 1n) * PAYMENT, usd(PAYMENT));
		check('the relay fee went to the relayer on Base', RELAY_FEE > 0n && (await base.balance(RELAY_TO)) - relayerBefore === RELAY_FEE, usd(RELAY_FEE));
		check(
			'the agent sent no transaction on either network',
			(await base.pub.getTransactionCount({ address: agent })) === 0 && (await arc.pub.getTransactionCount({ address: agent })) === 0
		);
		// The same payment again: the same receipt, and nothing more is charged.
		const again = await resend();
		const repeated = await again.json();
		check('sending the same payment again answers the same receipt', again.status === 200 && repeated.orderId === body.orderId && repeated.transaction === null);
		check('and charges nothing', (await base.balance(agent)) === (SCENARIOS - 1n) * PAYMENT && (await ordersOf(agent)).length === 1);
	});

	await scenario('2. A third party submits the signed transfer to the token on Base first', async () => {
		beforeSettle = submitToToken;
		const { response, took } = await timed(() => payOnBase(purchaseUrl()));
		check('a client set up for Base only chose the Base option, listed second', lastPayment.accepted.network === `eip155:${BASE.id}`);
		check('the money waiting at the Base deposit address still buys the order', response.status === 200, `${response.status} in ${took}`);
		check('a second order exists on Arc', (await ordersOf(agent)).length === 2);
		check('nothing is left at the deposit address on Base', (await base.balance(getAddress(lastPayment.payload.authorization.to))) === 0n);
	});

	await scenario('3. Someone else already sent the money across: the endpoint continues from there', async () => {
		// As when an earlier request stopped after the burn, or a third party called the portal.
		beforeSettle = submitToPortal;
		const { response, took } = await timed(() => payOnBase(purchaseUrl()));
		check('the endpoint found the burn and completed the order', response.status === 200, `${response.status} in ${took}`);
		check('a third order exists on Arc', (await ordersOf(agent)).length === 3);
	});

	await scenario('4. The price changes on Arc while the money is crossing', async () => {
		const before = await arc.balance(agent);
		beforeSettle = async (payment) => {
			await submitToPortal(payment);
			await setTastePrice(600_000n);
		};
		const { response, took } = await timed(() => payOnBase(purchaseUrl()));
		const { code } = await response.json();
		check('the purchase is refused and reported as refunded', response.status === 402 && code === 'refunded', `${response.status} ${code} in ${took}`);
		check('no order was created', (await ordersOf(agent)).length === 3);
		const refund = (await arc.balance(agent)) - before;
		check('the money is with the agent on Arc, less only what CCTP kept', refund >= PRICE && refund < PAYMENT, usd(refund));
		const again = await resend();
		check('the same payment again is still answered "refunded"', again.status === 402 && (await again.json()).code === 'refunded');
		check('and moves nothing', (await arc.balance(agent)) - before === refund && (await base.balance(agent)) === PAYMENT);
		await setTastePrice(taste.price);
	});

	await scenario('5. Payments that would only cost the relayer are refused before any gas is spent', async () => {
		const option = onBaseOf(await requirements());
		/** A payment the agent signs itself, for a crossing that differs from the one quoted. */
		const payWith = async (changes) => {
			const transfer = { ...option.extra.transfer, ...changes };
			const payTo = await base.read(portal, Portal.abi, 'depositAddressOf', [transferFromJson(transfer)]);
			const authorization = {
				from: agent,
				to: payTo,
				value: option.amount,
				validAfter: '0',
				validBefore: String(Math.floor(Date.now() / 1000) + 300),
				nonce: toHex(randomBytes(32))
			};
			const signature = await agentAccount.signTypedData({
				domain: { name: option.extra.name, version: option.extra.version, chainId: BASE.id, verifyingContract: BASE.usdc },
				types: {
					TransferWithAuthorization: [
						{ name: 'from', type: 'address' },
						{ name: 'to', type: 'address' },
						{ name: 'value', type: 'uint256' },
						{ name: 'validAfter', type: 'uint256' },
						{ name: 'validBefore', type: 'uint256' },
						{ name: 'nonce', type: 'bytes32' }
					]
				},
				primaryType: 'TransferWithAuthorization',
				message: { ...authorization, value: BigInt(authorization.value), validAfter: 0n, validBefore: BigInt(authorization.validBefore) }
			});
			const payment = {
				x402Version: 2,
				accepted: { ...option, payTo, extra: { ...option.extra, transfer } },
				payload: { authorization, signature }
			};
			const response = await fetch(purchaseUrl(), { headers: { 'PAYMENT-SIGNATURE': encodePaymentSignatureHeader(payment) } });
			const { code } = await response.json();
			const used = await base.read(BASE.usdc, tokenAbi, 'authorizationState', [agent, authorization.nonce]);
			return { status: response.status, code, used };
		};
		// A crossing allowed to keep far more than was paid for it: what is sure to arrive cannot pay for the order.
		const greedy = await payWith({ feeRate: 9_000_000 });
		check('a crossing that cannot deliver the price is refused', greedy.status === 402 && greedy.code === 'invalid_payment' && !greedy.used, `${greedy.status} ${greedy.code}`);
		// A crossing that pays the relayer nothing, or pays someone else.
		const free = await payWith({ relayFee: '0' });
		check('a crossing without the relay fee is refused', free.status === 402 && free.code === 'invalid_payment' && !free.used, `${free.status} ${free.code}`);
		const elsewhere = await payWith({ relayTo: agent });
		check('a crossing whose relay fee goes to someone else is refused', elsewhere.status === 402 && elsewhere.code === 'invalid_payment' && !elsewhere.used, `${elsewhere.status} ${elsewhere.code}`);
	});

	await scenario('6. Without a network asked for, Arc is offered first and Base second', async () => {
		const plain = await requirements();
		const asked = await requirements(`&network=${BASE.id}`);
		check('by default the order of the options is Arc, Base', plain.accepts.map((o) => o.network).join() === `eip155:${ARC.id},eip155:${BASE.id}`);
		check('asked for Base, Base comes first', asked.accepts[0].network === `eip155:${BASE.id}`);
		const crossing = onBaseOf(plain);
		check('paying on Base costs the price, the crossing allowance and the relay fee', BigInt(crossing.amount) === amountToPay(PRICE) + RELAY_FEE && crossing.extra.transfer.feeRate === Number(FEE_RATE), `${usd(PRICE)} + ${BigInt(crossing.amount) - PRICE} units, at most ${crossing.extra.transfer.feeRate} billionths kept`);
		check('what the crossing adds is a whole number of cents', (BigInt(crossing.amount) - PRICE) % 10_000n === 0n && BigInt(crossing.amount) - PRICE >= 30_000n, usd(BigInt(crossing.amount) - PRICE));
		const orderId = await arc.read(router, Router.abi, 'orderIdOf', [orderFromJson(crossing.extra.order)]);
		check('the crossing is tied to the order and refunds to the user', crossing.extra.transfer.memoHash === orderId && getAddress(crossing.extra.transfer.refundTo) === agent);
		const unknown = await fetch(purchaseUrl('&network=1'));
		check('a network that is not offered is a bad request', unknown.status === 400);
	});

	await scenario('7. The request never comes back after the burn: sub3 finishes the purchase by itself', async () => {
		// The burn is logged with the order, as sub3's relayer logs it. Then the payment is never sent to the
		// endpoint: whoever was buying is gone.
		const orders = (await ordersOf(agent)).length;
		beforeSettle = async (payment) => {
			await submitToPortal(payment);
			throw Error('the request is cut here');
		};
		const cut = await payOnBase(purchaseUrl()).then(
			() => false,
			() => true
		);
		check('the endpoint never saw the payment', cut && (await ordersOf(agent)).length === orders);
		const started = Date.now();
		let finished = false;
		while (!finished && Date.now() - started < 8 * 60_000) {
			await sleep(10_000);
			finished = (await ordersOf(agent)).length === orders + 1;
		}
		check('the order was bought for the agent without anyone asking again', finished, `after ${seconds(Date.now() - started)}`);
		check('the agent has spent everything it had on Base', (await base.balance(agent)) === 0n);
	});
} else {
	await scenario('1. One signature on Base buys an item that exists only on Arc', async () => {
		const response = await payOnBase(purchaseUrl());
		const body = await response.json();
		check('the purchase succeeded in one request', response.status === 200, `${response.status} ${JSON.stringify(body).slice(0, 160)}`);
		check('how long it took', Boolean(lastTimings), timing());
		check('the client chose the Base option though Arc was listed first', lastPayment.accepted.network === `eip155:${BASE.id}`);
		check('the agent signed once', signatures === 1, `${signatures}`);
		const orders = await ordersOf(agent);
		check('Sub3Checkout on Arc has the order for the agent, at its price', orders.length === 1 && orders[0].order.credits === 50n && orders[0].order.amount === PRICE, usd(PRICE));
		check('the agent paid the price and the crossing allowance on Base', (await base.balance(agent)) === (SCENARIOS - 1n) * PAYMENT, usd(PAYMENT));
		const dust = await arc.balance(agent);
		check('what the crossing did not use was refunded to the agent on Arc', dust > 0n && dust < PAYMENT - PRICE - RELAY_FEE, `${dust} units; CCTP kept ${PAYMENT - PRICE - RELAY_FEE - dust} of the ${PAYMENT - PRICE - RELAY_FEE} allowed for the crossing; the relay fee was ${RELAY_FEE}`);
		check(
			'the agent sent no transaction on either network',
			(await base.pub.getTransactionCount({ address: agent })) === 0 && (await arc.pub.getTransactionCount({ address: agent })) === 0
		);
	});

	await scenario('2. A third party submits the signed transfer on Base first', async () => {
		beforeSettle = submitToToken;
		const response = await payOnBase(purchaseUrl());
		check('the money waiting at the Base deposit address still buys the order', response.status === 200, `${response.status}; ${timing()}`);
		check('a second order exists on Arc', (await ordersOf(agent)).length === 2);
		check('nothing is left at the deposit address on Base', (await base.balance(getAddress(lastPayment.payload.authorization.to))) === 0n);
	});

	await scenario('3. The price changes on Arc while the money is crossing', async () => {
		const before = await arc.balance(agent);
		beforeArrival = () => setTastePrice(600_000n);
		const response = await payOnBase(purchaseUrl());
		const { code } = await response.json();
		check('the purchase is refused and reported as refunded', response.status === 402 && code === 'refunded', `${response.status} ${code}; ${timing()}`);
		check('no order was created', (await ordersOf(agent)).length === 2);
		const refund = (await arc.balance(agent)) - before;
		check('the money is with the agent on Arc, less only what CCTP kept', refund >= PRICE && refund < PAYMENT, usd(refund));
		check('the agent has spent everything it had on Base', (await base.balance(agent)) === 0n);
		await setTastePrice(taste.price);
	});

	await scenario('4. Both options offered to a client set up for any network', async () => {
		// Nothing is paid here: the question is only which option the client signs for.
		const funded = await base.balance(agent);
		const response = await payAnywhere(purchaseUrl());
		check('with Arc listed first it signs for Arc, where this agent has no money', lastPayment.accepted.network === `eip155:${ARC.id}`, `answer ${response.status}`);
		check('nothing moved', (await base.balance(agent)) === funded);
	});
}

// What the agent was refunded on Arc goes back to the test account (less the gas of sending it).
try {
	const back = (await arc.balance(agent)) - 100_000n;
	if (back > 0n) {
		await arc.send(arc.wallet(agentAccount), ARC.usdc, tokenAbi, 'transfer', [test.address, back]);
		results.push(`\nReturned ${usd(back)} from the agent on Arc to the test account.`);
	}
} catch (error) {
	results.push(`\nCould not return what was left: ${error?.shortMessage ?? error?.message}`);
}

console.log(results.join('\n'));
console.log(failed ? '\nFAILED' : '\nAll scenarios passed.');
server.close();
process.exit(failed ? 1 : 0);
