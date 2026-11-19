// The experiment: an unmodified x402 client (@x402/fetch + @x402/evm) buys sub3 items from one signature each,
// through Sub3Router.
//
//   cd tools/x402-experiment && npm install
//   node run.mjs                  a local Anvil chain with a mock USDC; touches no public network
//   NODE_USE_ENV_PROXY=1 NO_PROXY=127.0.0.1,localhost node run.mjs --arc-testnet [--redeploy]
//                                 Arc Testnet and its real USDC, with the keys in contracts/.env
//   NODE_USE_ENV_PROXY=1 NO_PROXY=127.0.0.1,localhost node run.mjs --endpoint http://127.0.0.1:8317
//                                 the same client against sub3's real API (server/src/api/purchase.rs) instead of
//                                 the prototype endpoint below: a local `npm run dev`, or
//                                 https://staging.sub3.dev/sandbox. On Arc Testnet, with that API's contract and
//                                 router (GET /v1/network).
//
// The local chain carries Arc Testnet's identifiers (chain id 5042002, USDC at 0x3600…0000 with the signing
// domain "USDC" / "2"), so in both modes the client sees the same payment requirements and applies its own
// built-in rules to them: which assets it pays without being told to, and how much at most.
//
// On Arc Testnet the experiment uses the local-development copy of Sub3Checkout (deployments/local.json), never
// the public sandbox contract. One test account (TEST_KEY) plays the merchant's owner, the relayer and the
// third party; the router and a mock account factory it deploys are remembered in .local/x402-experiment.json.
//
// What stands in for what:
//   - `agent`    a fresh key that holds USDC and never sends a transaction.
//   - the HTTP server below is a prototype of a purchase endpoint hosted by sub3 (the x402 "resource server"
//     and its own facilitator): it quotes an order, answers 402, and settles through the router with the
//     relayer's key. It keeps no state: the order travels in the payment requirements and comes back with
//     the payment.
//   - `mallory`  anyone who has seen the agent's signature and submits it straight to the token.
//
// Each scenario asserts what happened on chain; the script exits non-zero if any assertion fails.

import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import {
	ContractFunctionRevertedError,
	createPublicClient,
	createWalletClient,
	encodeFunctionData,
	formatUnits,
	getAddress,
	http,
	parseAbi,
	parseErc6492Signature,
	parseEventLogs,
	serializeErc6492Signature,
	toHex
} from 'viem';
import { generatePrivateKey, mnemonicToAccount, privateKeyToAccount } from 'viem/accounts';
import {
	decodePaymentSignatureHeader,
	encodePaymentRequiredHeader,
	encodePaymentResponseHeader
} from '@x402/core/http';
import { ExactEvmScheme } from '@x402/evm';
import { decodePaymentResponseHeader, wrapFetchWithPaymentFromConfig } from '@x402/fetch';

/** The base URL of a real sub3 API to buy from, in place of the prototype endpoint in this file. */
const ENDPOINT = process.argv.includes('--endpoint')
	? process.argv[process.argv.indexOf('--endpoint') + 1]?.replace(/\/$/, '')
	: undefined;
const ARC_TESTNET = process.argv.includes('--arc-testnet') || ENDPOINT !== undefined;
const REPO = fileURLToPath(new URL('../../', import.meta.url));
const CONTRACTS = `${REPO}contracts/`;
const HTTP_PORT = 8650;
const SITE = `http://127.0.0.1:${HTTP_PORT}`;
const CHAIN_ID = 5042002; // Arc Testnet's
const USDC = '0x3600000000000000000000000000000000000000'; // USDC's address on Arc
const NETWORK = `eip155:${CHAIN_ID}`;
const usd = (units) => `$${formatUnits(units, 6)}`;

// --- contracts ---

const build = spawnSync('forge', ['build'], { cwd: CONTRACTS, encoding: 'utf8' });
if (build.status !== 0) throw Error(`forge build failed:\n${build.stderr}`);
const artifact = (name, file = name) => JSON.parse(readFileSync(`${CONTRACTS}out/${file}.sol/${name}.json`, 'utf8'));
const Checkout = artifact('Sub3Checkout');
const Router = artifact('Sub3Router');
const Factory = artifact('MockSmartAccountFactory', 'MockSmartAccount');
const errorsAbi = [...Router.abi, ...Checkout.abi].filter((entry) => entry.type === 'error');
/** What the experiment uses of USDC: ERC-20, and EIP-3009 with a bytes signature. `mint` is the mock's. */
const tokenAbi = parseAbi([
	'function name() view returns (string)',
	'function version() view returns (string)',
	'function balanceOf(address) view returns (uint256)',
	'function allowance(address, address) view returns (uint256)',
	'function approve(address, uint256) returns (bool)',
	'function transfer(address, uint256) returns (bool)',
	'function mint(address, uint256)',
	'function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, bytes signature)',
	'function cancelAuthorization(address authorizer, bytes32 nonce, bytes signature)',
	'function authorizationState(address authorizer, bytes32 nonce) view returns (bool)'
]);

// --- the chain and who acts on it ---

let rpc;
let node;
let testKey;
if (ARC_TESTNET) {
	const env = Object.fromEntries(
		readFileSync(`${CONTRACTS}.env`, 'utf8')
			.split('\n')
			.map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\s#]*)"?/))
			.filter(Boolean)
			.map(([, key, value]) => [key, value])
	);
	rpc = env.ARC_TESTNET_RPC_URL;
	testKey = env.TEST_KEY;
	if (!rpc || !testKey) throw Error('contracts/.env needs ARC_TESTNET_RPC_URL and TEST_KEY');
} else {
	rpc = 'http://127.0.0.1:8651';
	node = spawn('anvil', ['--port', '8651', '--chain-id', String(CHAIN_ID), '--silent'], { stdio: 'ignore' });
	process.on('exit', () => node.kill());
}
const chain = {
	id: CHAIN_ID,
	name: ARC_TESTNET ? 'Arc Testnet' : 'Local chain with Arc Testnet identifiers',
	nativeCurrency: { name: ARC_TESTNET ? 'USDC' : 'Ether', symbol: ARC_TESTNET ? 'USDC' : 'ETH', decimals: 18 },
	rpcUrls: { default: { http: [rpc] } }
};
const transport = http(rpc, { retryCount: 5 });
const pub = createPublicClient({ chain, transport, pollingInterval: ARC_TESTNET ? 400 : 50 });
for (let i = 0; ; i++) {
	try {
		if ((await pub.getChainId()) !== CHAIN_ID) throw Error('unexpected chain id');
		break;
	} catch (error) {
		if (i === 50 || ARC_TESTNET) throw Error('the chain is not reachable', { cause: error });
		await sleep(100);
	}
}
const walletOf = (account) => createWalletClient({ account, chain, transport });

async function send(from, address, abi, functionName, args = [], gas) {
	const hash = await from.writeContract({ address, abi, functionName, args, gas });
	const receipt = await pub.waitForTransactionReceipt({ hash });
	if (receipt.status !== 'success') throw Error(`${functionName} reverted (${hash})`);
	return receipt;
}
async function deploy(from, { abi, bytecode }, args = []) {
	const hash = await from.deployContract({ abi, bytecode: bytecode.object, args });
	return getAddress((await pub.waitForTransactionReceipt({ hash })).contractAddress);
}
const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });
const balance = (address) => read(USDC, tokenAbi, 'balanceOf', [address]);
const hasCode = async (address) => Boolean(address && (await pub.getCode({ address })));

/** Wallet clients: the merchant's owner, the relayer, the third party, and whoever hands out USDC. */
let dev, relayer, mallory, funder;
let checkout, router, factory, payee, payeeAccount, fund;
if (ARC_TESTNET) {
	const test = walletOf(privateKeyToAccount(testKey));
	[dev, relayer, mallory, funder] = [test, test, test, test];
	payeeAccount = privateKeyToAccount(generatePrivateKey());
	payee = payeeAccount.address;
	fund = (to, amount) => send(funder, USDC, tokenAbi, 'transfer', [to, amount]);
	// The router and the mock account factory this experiment deployed are remembered and reused.
	const stateFile = `${REPO}.local/x402-experiment.json`;
	const saved =
		existsSync(stateFile) && !process.argv.includes('--redeploy') ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
	if (ENDPOINT) {
		// A real API serves its own contract and router; only the mock account factory is the experiment's.
		const served = await (await fetch(`${ENDPOINT}/v1/network`)).json();
		if (served.chainId !== CHAIN_ID || !served.router) throw Error(`${ENDPOINT} does not offer x402 purchases on Arc Testnet`);
		checkout = getAddress(served.contract);
		router = getAddress(served.router);
		factory = (await hasCode(saved.factory)) ? saved.factory : await deploy(test, Factory);
	} else {
		checkout = getAddress(JSON.parse(readFileSync(`${REPO}deployments/local.json`, 'utf8')).address);
		if (saved.checkout === checkout && (await hasCode(saved.router)) && (await hasCode(saved.factory))) {
			({ router, factory } = saved);
		} else {
			router = await deploy(test, Router, [checkout]);
			factory = await deploy(test, Factory);
			mkdirSync(`${REPO}.local`, { recursive: true });
			writeFileSync(stateFile, JSON.stringify({ chainId: CHAIN_ID, checkout, router, factory }, null, '\t'));
		}
	}
} else {
	const account = (addressIndex) =>
		walletOf(mnemonicToAccount('test test test test test test test test test test test junk', { addressIndex }));
	const treasury = account(0);
	[dev, relayer, mallory, funder] = [1, 3, 4, 0].map(account);
	payee = account(2).account.address;
	fund = (to, amount) => send(funder, USDC, tokenAbi, 'mint', [to, amount]);
	// The mock USDC's code, placed at USDC's address on Arc.
	const mock = await deploy(treasury, artifact('MockUSDC'));
	await pub.request({ method: 'anvil_setCode', params: [USDC, await pub.getCode({ address: mock })] });
	checkout = await deploy(treasury, Checkout, [treasury.account.address]);
	await send(treasury, checkout, Checkout.abi, 'initialize', [USDC]);
	router = await deploy(treasury, Router, [checkout]);
	factory = await deploy(treasury, Factory);
	await fund(dev.account.address, 100_000_000n);
}
/** Account factories the relayer agrees to call for a signature from an account that does not exist yet. */
const ALLOWED_FACTORIES = [factory];

// --- the merchant and what it sells: x402lab/app ---

const HANDLE = 'x402lab';
const item = (kind, key, price, level = 0, credits = 0n) => ({
	kind,
	level,
	price,
	credits,
	active: true,
	key,
	name: key
});
const ITEMS = {
	basic: item(1, 'basic', 100_000n, 1),
	pro: item(1, 'pro', 100_000n, 2), // $0.10 a month: a year costs $1
	forever: item(2, 'forever', 500_000n),
	credits: item(3, 'credits', 2_000_000n, 0, 1000n), // above the client's default $1 limit
	taste: item(3, 'taste', 500_000n, 0, 50n) // below it
};
const merchantId = await read(checkout, Checkout.abi, 'merchantIdOf', [HANDLE]);
const APP = await read(checkout, Checkout.abi, 'productIdOf', [HANDLE, 'app']);
const FOREVER = await read(checkout, Checkout.abi, 'itemIdOf', ['forever']);
const merchant = await read(checkout, Checkout.abi, 'getMerchant', [merchantId]);
if (merchant.registeredAt === 0) {
	await send(dev, USDC, tokenAbi, 'approve', [checkout, await read(checkout, Checkout.abi, 'merchantFee')]);
	await send(dev, checkout, Checkout.abi, 'registerMerchant', [HANDLE, 'https://example.com', payee]);
} else {
	if (getAddress(merchant.owner) !== dev.account.address) throw Error(`${HANDLE} belongs to someone else`);
	await send(dev, checkout, Checkout.abi, 'setMerchant', [merchantId, payee, 'https://example.com']);
}
if ((await read(checkout, Checkout.abi, 'getProduct', [APP])).createdAt === 0) {
	await send(dev, checkout, Checkout.abi, 'createProduct', [merchantId, 'app', 'App', Object.values(ITEMS)]);
} else {
	for (const listed of Object.values(ITEMS)) await send(dev, checkout, Checkout.abi, 'setItem', [APP, listed]);
}
const totalOf = async (key, units = 1) => {
	const itemId = await read(checkout, Checkout.abi, 'itemIdOf', [key]);
	const [total, fee, net] = await read(checkout, Checkout.abi, 'quote', [APP, itemId, units]);
	return { total, fee, net };
};
const PACK = await totalOf('credits');
const TASTE = await totalOf('taste');
const YEAR = await totalOf('pro', 12);
const LIFETIME = await totalOf('forever');
const MONTH = await totalOf('basic');
const setCreditsPrice = (price) => send(dev, checkout, Checkout.abi, 'setItem', [APP, { ...ITEMS.credits, price }]);

const [tokenName, tokenVersion] = await Promise.all([read(USDC, tokenAbi, 'name'), read(USDC, tokenAbi, 'version')]);

// --- the purchase endpoint (what sub3 would host) ---
//
//   GET /x402/{handle}/{product}/{item}?user=0x…[&units=1][&refund=0x…]
//
// Without a payment: quotes an order for `user` from the chain and answers 402; `payTo` is the order's
// deposit address. With a payment: settles it through the router and answers 200 with the receipt.

/** Test hook: what happens after the client signed a payment and before the endpoint receives it. */
let beforeSettle = async () => {};
/** The codes sub3's API names a refused payment with, for the contracts' errors. */
const CODES = {
	NothingToSettle: 'invalid_payment',
	OrderAlreadyPaid: 'already_paid',
	TermsChanged: 'terms_changed',
	ItemInactive: 'item_inactive',
	AlreadyOwned: 'already_owned',
	TierMismatch: 'tier_mismatch'
};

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

async function quote(resource, productId, itemId, user, units, refundTo) {
	const listed = await read(checkout, Checkout.abi, 'getItem', [productId, itemId]);
	const order = {
		kind: listed.kind,
		productId,
		itemId,
		units,
		beneficiary: user,
		expectedPrice: listed.price,
		expectedCredits: listed.credits,
		refundTo,
		salt: toHex(randomBytes(32))
	};
	const [total] = await read(checkout, Checkout.abi, 'quote', [productId, itemId, listed.kind === 2 ? 1 : units]);
	const payTo = await read(router, Router.abi, 'depositAddressOf', [order]);
	return {
		x402Version: 2,
		resource: { url: resource, description: `${listed.name} for ${user}`, mimeType: 'application/json' },
		accepts: [
			{
				scheme: 'exact',
				network: NETWORK,
				asset: USDC,
				amount: total.toString(),
				payTo,
				maxTimeoutSeconds: 300,
				extra: { name: tokenName, version: tokenVersion, order: orderToJson(order) }
			}
		]
	};
}

async function receiptOf(order) {
	const orderId = await read(router, Router.abi, 'orderIdOf', [order]);
	const receipt = await read(checkout, Checkout.abi, 'orderOf', [router, orderId]);
	return { orderId, receipt, paid: receipt.paidAt !== 0 };
}

async function settle(payment, productId, itemId, user) {
	const order = orderFromJson(payment.accepted.extra.order);
	const { authorization, signature } = payment.payload;
	if (order.productId !== productId || order.itemId !== itemId || order.beneficiary !== user)
		return { error: 'order_mismatch' };
	const payTo = await read(router, Router.abi, 'depositAddressOf', [order]);
	if (getAddress(authorization.to) !== payTo) return { error: 'recipient_mismatch' };
	if ((await receiptOf(order)).paid) return { order, transaction: '' }; // a retry of a paid order

	// A wallet's signature and a deployed smart account's go to the token as they are. An ERC-6492 signature
	// is from an account that may not exist yet: it names the factory call that creates it, which the relayer
	// sends first if the factory is one it accepts.
	const from = getAddress(authorization.from);
	const wrapped = parseErc6492Signature(signature);
	if (wrapped.address && !(await hasCode(from))) {
		if (!ALLOWED_FACTORIES.includes(getAddress(wrapped.address))) return { error: 'factory_not_allowed' };
		const hash = await relayer.sendTransaction({ to: wrapped.address, data: wrapped.data });
		await pub.waitForTransactionReceipt({ hash });
	}

	const auth = {
		from,
		value: BigInt(authorization.value),
		validAfter: BigInt(authorization.validAfter),
		validBefore: BigInt(authorization.validBefore),
		nonce: authorization.nonce,
		signature: wrapped.signature
	};
	const call = { address: router, abi: [...Router.abi, ...errorsAbi], functionName: 'settle', args: [order, auth] };
	let purchased;
	try {
		({ result: purchased } = await pub.simulateContract({ ...call, account: relayer.account, gas: 1_500_000n }));
	} catch (error) {
		const revert = error.walk?.((e) => e instanceof ContractFunctionRevertedError);
		return { error: CODES[revert?.data?.errorName] ?? 'payment_failed' };
	}
	const receipt = await send(relayer, router, Router.abi, 'settle', [order, auth], 1_500_000n);
	if (!purchased) return { error: 'refunded', transaction: receipt.transactionHash };
	return { order, transaction: receipt.transactionHash };
}

const server = createServer(async (req, res) => {
	const reply = (status, headers, body) => {
		res.writeHead(status, { 'content-type': 'application/json', ...headers });
		res.end(JSON.stringify(body));
	};
	try {
		const url = new URL(req.url, SITE);
		const [, prefix, handle, product, itemKey] = url.pathname.split('/');
		if (prefix !== 'x402' || !url.searchParams.get('user')) return reply(404, {}, { error: 'not_found' });
		const user = getAddress(url.searchParams.get('user'));
		const units = Number(url.searchParams.get('units') ?? 1);
		const refundTo = getAddress(url.searchParams.get('refund') ?? user);
		const productId = await read(checkout, Checkout.abi, 'productIdOf', [handle, product]);
		const itemId = await read(checkout, Checkout.abi, 'itemIdOf', [itemKey]);
		const requote = async (error) => {
			const required = { ...(await quote(url.href, productId, itemId, user, units, refundTo)), error };
			reply(402, { 'PAYMENT-REQUIRED': encodePaymentRequiredHeader(required) }, { code: error ?? 'payment_required' });
		};

		const header = req.headers['payment-signature'];
		if (!header) return await requote();
		const payment = decodePaymentSignatureHeader(header);
		const outcome = await settle(payment, productId, itemId, user);
		if (outcome.error) return await requote(outcome.error);
		const { orderId, receipt } = await receiptOf(outcome.order);
		const response = {
			success: true,
			transaction: outcome.transaction,
			network: NETWORK,
			payer: payment.payload.authorization.from
		};
		reply(
			200,
			{ 'PAYMENT-RESPONSE': encodePaymentResponseHeader(response) },
			{
				product: `${handle}/${product}`,
				item: itemKey,
				user: receipt.beneficiary,
				payer: router,
				orderId,
				units: receipt.units,
				credits: receipt.credits.toString(),
				amountUnits: receipt.amount.toString()
			}
		);
	} catch (error) {
		reply(500, {}, { error: String(error?.shortMessage ?? error?.message ?? error) });
	}
});
if (!ENDPOINT) await new Promise((resolve) => server.listen(HTTP_PORT, '127.0.0.1', resolve));

// --- the agent: the stock x402 client, and a count of what it was asked to sign ---

const agentAccount = privateKeyToAccount(generatePrivateKey());
const agent = agentAccount.address;
// Exactly what it will spend: three packs, a taste, a year of the tier and the lifetime item.
const AGENT_FUNDS = 3n * PACK.total + TASTE.total + YEAR.total + LIFETIME.total;
await fund(agent, AGENT_FUNDS);

let signatures = 0;
const countingSigner = {
	address: agent,
	signTypedData: (typedData) => {
		signatures += 1;
		return agentAccount.signTypedData(typedData);
	}
};
let lastPaymentHeader;
/** The fetch the client is given: it sees each payment on its way out, as anyone on the path could. */
const recordingFetch = async (input, init) => {
	const request = new Request(input, init);
	const header = request.headers.get('PAYMENT-SIGNATURE');
	if (header) {
		lastPaymentHeader = header;
		const { authorization, signature } = decodePaymentSignatureHeader(header).payload;
		// What the token checks is the signature without its ERC-6492 wrapper.
		await beforeSettle({ authorization, signature: parseErc6492Signature(signature).signature, payTo: authorization.to });
	}
	return fetch(request);
};
/** The settlement an answer reports (PAYMENT-RESPONSE): its receipt and the events in it. */
async function settlementOf(response) {
	const { transaction } = decodePaymentResponseHeader(response.headers.get('PAYMENT-RESPONSE'));
	const receipt = await pub.getTransactionReceipt({ hash: transaction });
	return { transaction, receipt, events: parseEventLogs({ abi: [...Router.abi, ...Checkout.abi], logs: receipt.logs }) };
}
/** The client exactly as its README sets it up: no options at all. */
const payByDefault = wrapFetchWithPaymentFromConfig(recordingFetch, {
	schemes: [{ network: 'eip155:*', client: new ExactEvmScheme(countingSigner) }]
});
/** The same client, told by its owner that one payment may be up to $200 (its default is $1). */
const pay = wrapFetchWithPaymentFromConfig(recordingFetch, {
	schemes: [{ network: 'eip155:*', client: new ExactEvmScheme(countingSigner) }],
	spendControls: { maxAmountPerPayment: '$200' }
});
const purchaseUrl = (itemKey, units = 1, user = agent) =>
	`${ENDPOINT ? `${ENDPOINT}/v1` : SITE}/x402/${HANDLE}/app/${itemKey}?user=${user}&units=${units}`;

/** The same stock client for a smart account: the account pays, a key that owns it signs. */
async function smartAccountClient({ deployed }) {
	const owner = privateKeyToAccount(generatePrivateKey());
	const account = await read(factory, Factory.abi, 'addressOf', [owner.address]);
	const creation = encodeFunctionData({ abi: Factory.abi, functionName: 'deploy', args: [owner.address] });
	if (deployed) await send(funder, factory, Factory.abi, 'deploy', [owner.address]);
	await fund(account, PACK.total);
	const signer = {
		address: account,
		signTypedData: async (typedData) => {
			signatures += 1;
			const signature = await owner.signTypedData(typedData);
			// An account that does not exist yet says how to create it (ERC-6492).
			return deployed ? signature : serializeErc6492Signature({ address: factory, data: creation, signature });
		}
	};
	const client = wrapFetchWithPaymentFromConfig(recordingFetch, {
		schemes: [{ network: 'eip155:*', client: new ExactEvmScheme(signer) }],
		spendControls: { maxAmountPerPayment: '$200' }
	});
	return { account, owner: owner.address, client };
}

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
	try {
		await run();
	} catch (error) {
		failed = true;
		results.push(`    FAIL threw: ${error?.shortMessage ?? error?.message ?? error}`);
	}
}
const submitToToken = ({ authorization, signature = authorization.signature }) =>
	send(mallory, USDC, tokenAbi, 'transferWithAuthorization', [
		authorization.from,
		authorization.to,
		BigInt(authorization.value),
		BigInt(authorization.validAfter),
		BigInt(authorization.validBefore),
		authorization.nonce,
		signature
	]);
const ordersOf = async (user) => (await read(checkout, Checkout.abi, 'ordersOf', [APP, user, 0n, 100n]))[1];

results.push(
	`${ARC_TESTNET ? 'Arc Testnet, real USDC' : 'Local chain, mock USDC'} · @x402/fetch + @x402/evm 2.31.0 · ${ENDPOINT ? `sub3's API at ${ENDPOINT}` : 'the prototype endpoint in this file'}`,
	`checkout ${checkout} · router ${router}`
);

await scenario('0. The client with no configuration at all', async () => {
	const before = await balance(agent);
	const response = await payByDefault(purchaseUrl('taste'));
	const body = await response.json();
	check(
		`it pays for a ${usd(TASTE.total)} pack on its own: Arc USDC is an asset it knows`,
		response.status === 200 && body.credits === '50',
		body.code ?? ''
	);
	check('it signed exactly once', signatures === 1, `${signatures} signature(s)`);
	check('the agent paid the price', before - (await balance(agent)) === TASTE.total);
	let refusal = '';
	try {
		await payByDefault(purchaseUrl('credits'));
	} catch (error) {
		refusal = error.message;
	}
	check(
		`it refuses a ${usd(PACK.total)} pack: its default limit is $1 a payment`,
		/maxAmountPerPayment|spendControls/.test(refusal)
	);
	check('and signs nothing for it', signatures === 1 && before - (await balance(agent)) === TASTE.total);
});

await scenario('1. A credit pack, bought with one signature', async () => {
	const [agentBefore, payeeBefore] = await Promise.all([balance(agent), balance(payee)]);
	const response = await pay(purchaseUrl('credits'));
	const body = await response.json();
	const settled = await settlementOf(response);
	const paid = settled.events.find((event) => event.eventName === 'Paid');
	check('the endpoint answered 200 with a receipt', response.status === 200 && body.credits === '1000', body.code ?? '');
	check('the agent signed exactly once', signatures === 1, `${signatures} signature(s)`);
	check('the agent paid the price and nothing else', agentBefore - (await balance(agent)) === PACK.total);
	check(
		'the merchant was paid in the same transaction, and the fee went to the treasury',
		(await balance(payee)) - payeeBefore === PACK.net && paid?.args.amount === PACK.total && paid?.args.fee === PACK.fee,
		`${usd(PACK.net)} + ${usd(PACK.fee)}`
	);
	check('the receipt in Sub3Checkout names the agent', getAddress(body.user) === agent);
	check('nothing is left in the router', (await balance(router)) === 0n);
	results.push(`    settlement ${settled.transaction}`, `    gas used ${settled.receipt.gasUsed}`);
});

await scenario('2. A membership and a lifetime item, one signature each', async () => {
	const tier = await pay(purchaseUrl('pro', 12));
	const [membership, active] = await read(checkout, Checkout.abi, 'membershipOf', [APP, agent]);
	check(
		'the tier is active for the agent for 360 days',
		tier.status === 200 && active && membership.end - membership.start === 360n * 86400n
	);
	const lifetime = await pay(purchaseUrl('forever'));
	check(
		'the lifetime item is owned by the agent',
		lifetime.status === 200 && (await read(checkout, Checkout.abi, 'ownsLifetime', [APP, FOREVER, agent]))
	);
	check('two purchases took two signatures', signatures === 2, `${signatures} signature(s)`);
	// A first tier for a new customer is the dearest purchase Sub3Checkout has. The router wants a million gas
	// left when it buys, so that too little gas can never turn a purchase into a refund: the purchase must fit.
	if (tier.status === 200) {
		const { receipt } = await settlementOf(tier);
		check('the dearest purchase fits well within the gas the router reserves for it', receipt.gasUsed < 900_000n, `the whole settlement used ${receipt.gasUsed} gas`);
	}
});

await scenario('3. A third party submits the signature to the token first', async () => {
	const before = await balance(agent);
	const count = await ordersOf(agent);
	let stranded;
	beforeSettle = async (payment) => {
		await submitToToken(payment);
		stranded = await balance(payment.payTo);
	};
	const response = await pay(purchaseUrl('credits'));
	check('the money was at the deposit address, with nothing bought', stranded === PACK.total);
	check('the purchase still completed for the agent', response.status === 200 && (await ordersOf(agent)) === count + 1n);
	check('the agent paid once', before - (await balance(agent)) === PACK.total && signatures === 1);
});

await scenario('4. The price changes between the quote and the settlement', async () => {
	const before = await balance(agent);
	const count = await ordersOf(agent);
	beforeSettle = () => setCreditsPrice(ITEMS.credits.price + 500_000n);
	const response = await pay(purchaseUrl('credits'));
	const body = await response.json();
	check('the endpoint answered 402 with the reason', response.status === 402 && body.code === 'terms_changed', body.code);
	check(
		'nothing left the agent and nothing was bought',
		(await balance(agent)) === before && (await ordersOf(agent)) === count
	);
	check('the agent was not asked to sign again', signatures === 1, `${signatures} signature(s)`);
	await setCreditsPrice(ITEMS.credits.price);
});

await scenario('5. A third party submits the signature, then the price changes', async () => {
	const before = await balance(agent);
	const count = await ordersOf(agent);
	beforeSettle = async (payment) => {
		await submitToToken(payment);
		await setCreditsPrice(ITEMS.credits.price + 500_000n);
	};
	const response = await pay(purchaseUrl('credits'));
	const body = await response.json();
	check('the endpoint answered 402: refunded', response.status === 402 && body.code === 'refunded', body.code);
	check(
		'the money is back with the agent and nothing was bought',
		(await balance(agent)) === before && (await ordersOf(agent)) === count
	);
	await setCreditsPrice(ITEMS.credits.price);
});

await scenario('6. The same payment is sent again', async () => {
	const response = await pay(purchaseUrl('credits'));
	const first = await response.json();
	const before = await balance(agent);
	const count = await ordersOf(agent);
	const again = await fetch(purchaseUrl('credits'), { headers: { 'PAYMENT-SIGNATURE': lastPaymentHeader } });
	const second = await again.json();
	check('the endpoint answered 200 with the same receipt', again.status === 200 && second.orderId === first.orderId);
	check('nothing more was paid or bought', (await balance(agent)) === before && (await ordersOf(agent)) === count);
});

await scenario('7. The agent never sent a transaction', async () => {
	check('its transaction count is zero', (await pub.getTransactionCount({ address: agent })) === 0);
	check(
		'it approved nobody',
		(await read(USDC, tokenAbi, 'allowance', [agent, checkout])) === 0n &&
			(await read(USDC, tokenAbi, 'allowance', [agent, router])) === 0n
	);
	check('it spent exactly the prices of what it bought', (await balance(agent)) === 0n, usd(AGENT_FUNDS));
	check('no money is left in the router', (await balance(router)) === 0n);
});

await scenario('8. A smart account pays (ERC-1271)', async () => {
	const { account, owner, client } = await smartAccountClient({ deployed: true });
	const response = await client(purchaseUrl('credits', 1, account));
	const body = await response.json();
	check(
		'the endpoint answered 200 with a receipt for the account',
		response.status === 200 && getAddress(body.user) === account,
		body.code ?? ''
	);
	check('the account paid, from one signature by its owner', (await balance(account)) === 0n && signatures === 1);
	check(
		'the owner key itself holds and paid nothing',
		(await balance(owner)) === 0n && (await pub.getTransactionCount({ address: owner })) === 0
	);
});

await scenario('9. A smart account that does not exist yet pays (ERC-6492)', async () => {
	const { account, client } = await smartAccountClient({ deployed: false });
	check('the account has no code before the payment', !(await hasCode(account)));
	const response = await client(purchaseUrl('credits', 1, account));
	const body = await response.json();
	if (response.status === 402 && body.code === 'factory_not_allowed') {
		// An API whose relayer does not call this (mock) factory says so, and nothing moves.
		check('this endpoint does not create accounts from the mock factory, and says so', true);
		check('nothing was created or paid', !(await hasCode(account)) && (await balance(account)) === PACK.total);
		return;
	}
	check('the relayer created the account through the allowed factory', await hasCode(account));
	check(
		'the purchase completed for the account',
		response.status === 200 && getAddress(body.user) === account,
		body.code ?? ''
	);
	check('the account paid once, from one signature', (await balance(account)) === 0n && signatures === 1);
});

await scenario('9b. Someone else creates the account and submits its signature first', async () => {
	const { account, owner, client } = await smartAccountClient({ deployed: false });
	let stranded;
	beforeSettle = async (payment) => {
		await send(mallory, factory, Factory.abi, 'deploy', [owner]); // anyone can
		await submitToToken(payment);
		stranded = await balance(payment.payTo);
	};
	const response = await client(purchaseUrl('credits', 1, account));
	const body = await response.json();
	check('the money was at the deposit address, with nothing bought', stranded === PACK.total);
	check(
		'the purchase completed for the account',
		response.status === 200 && getAddress(body.user) === account,
		body.code ?? ''
	);
	check('the account paid once, from one signature', (await balance(account)) === 0n && signatures === 1);
});

if (ENDPOINT) {
	await scenario("17. What the merchant's backend sees, and what is refused before anyone pays", async () => {
		const api = async (path) => (await fetch(`${ENDPOINT}${path}`)).json();
		const orders = await api(`/v1/orders?product=${HANDLE}/app&user=${agent}`);
		check(
			"GET /v1/orders lists the agent's six purchases, each paid by the router",
			orders.total === '6' && orders.orders.every((order) => getAddress(order.payer) === router && order.confirmed)
		);
		const access = await api(`/v1/access?product=${HANDLE}/app&user=${agent}`);
		check(
			'GET /v1/access shows the membership and the lifetime item',
			access.membership?.active && access.membership.tier === 'pro' && access.lifetime.includes('forever')
		);
		const owned = await fetch(purchaseUrl('forever'));
		check('the lifetime item is not quoted again: 409 already_owned', owned.status === 409 && (await owned.json()).code === 'already_owned');
		const other = await fetch(purchaseUrl('basic'));
		check('another tier is not quoted while one runs: 409 tier_mismatch', other.status === 409 && (await other.json()).code === 'tier_mismatch');
		const garbage = await fetch(purchaseUrl('credits'), { headers: { 'PAYMENT-SIGNATURE': 'bm90IGEgcGF5bWVudA==' } });
		check('a header that is not a payment is a bad request', garbage.status === 400);
	});

	await scenario('19. An order that would refund to someone other than the payer is never submitted', async () => {
		// A refund happens when an order cannot be bought at the moment it is tried, and once a signed transfer
		// is public anyone can choose that moment. So the refund address must be the payer's.
		const friend = privateKeyToAccount(generatePrivateKey()).address;
		await fund(agent, TASTE.total);
		const before = await balance(agent);
		const refused = await payByDefault(purchaseUrl('taste', 1, friend));
		const body = await refused.json();
		check('paying for someone else with the refund left to them is refused', refused.status === 402 && body.code === 'refund_mismatch', `${refused.status} ${body.code}`);
		check('nothing moved', (await balance(agent)) === before && (await ordersOf(friend)) === 0n);
		check('the answer quotes the same purchase refunding to the payer', getAddress(body.accepts?.[0]?.extra?.order?.refundTo ?? router) === agent);
		const gift = await payByDefault(`${purchaseUrl('taste', 1, friend)}&refund=${agent}`);
		check('with the refund going to the payer, the purchase for someone else goes through', gift.status === 200 && (await ordersOf(friend)) === 1n);
		check('the payer paid the price', before - (await balance(agent)) === TASTE.total);
	});

	await scenario('18. Five agents pay at the same moment', async () => {
		// One relayer key serves them all: its transactions must not trip over each other's nonces.
		const agents = Array.from({ length: 5 }, () => privateKeyToAccount(generatePrivateKey()));
		for (const one of agents) await fund(one.address, TASTE.total);
		const responses = await Promise.all(
			agents.map((one) =>
				wrapFetchWithPaymentFromConfig(fetch, {
					schemes: [{ network: 'eip155:*', client: new ExactEvmScheme(one) }]
				})(purchaseUrl('taste', 1, one.address))
			)
		);
		const statuses = responses.map((response) => response.status);
		check('every purchase was settled', statuses.every((status) => status === 200), statuses.join(' '));
		const transactions = await Promise.all(
			responses.filter((response) => response.status === 200).map(async (response) => (await settlementOf(response)).transaction)
		);
		check('each in its own transaction', new Set(transactions).size === agents.length);
		const left = await Promise.all(agents.map((one) => balance(one.address)));
		check('each agent paid once', left.every((amount) => amount === 0n));
	});
}

let buyerAccount;
if (!ENDPOINT) {
	// --- straight to the router: what an x402 client never does itself, but anyone holding its signature can ---
	//
	// `buyer` signs transfers as the client would; the test account submits them, to the router or to the token.

	buyerAccount = privateKeyToAccount(generatePrivateKey());
	const buyer = buyerAccount.address;
	// Five tastes, a lifetime item and a month of the basic tier, and one taste more for the second payments
	// that come back.
	const BUYER_FLOAT = TASTE.total;
	await fund(buyer, 5n * TASTE.total + LIFETIME.total + MONTH.total + BUYER_FLOAT);

	const domain = { name: tokenName, version: tokenVersion, chainId: CHAIN_ID, verifyingContract: USDC };
	const transferTypes = {
		TransferWithAuthorization: [
			{ name: 'from', type: 'address' },
			{ name: 'to', type: 'address' },
			{ name: 'value', type: 'uint256' },
			{ name: 'validAfter', type: 'uint256' },
			{ name: 'validBefore', type: 'uint256' },
			{ name: 'nonce', type: 'bytes32' }
		]
	};
	const cancelTypes = {
		CancelAuthorization: [
			{ name: 'authorizer', type: 'address' },
			{ name: 'nonce', type: 'bytes32' }
		]
	};
	/** A transfer signed by `account`, valid for `validFor` seconds from now (negative: already expired). */
	async function signTransfer(account, to, value, validFor = 300) {
		const message = {
			from: account.address,
			to,
			value,
			validAfter: 0n,
			validBefore: BigInt(Math.floor(Date.now() / 1000) + validFor),
			nonce: toHex(randomBytes(32))
		};
		const signature = await account.signTypedData({
			domain,
			types: transferTypes,
			primaryType: 'TransferWithAuthorization',
			message
		});
		return { ...message, signature };
	}
	async function cancel(account, nonce) {
		const signature = await account.signTypedData({
			domain,
			types: cancelTypes,
			primaryType: 'CancelAuthorization',
			message: { authorizer: account.address, nonce }
		});
		await send(mallory, USDC, tokenAbi, 'cancelAuthorization', [account.address, nonce, signature]);
	}
	/** An order as the endpoint quotes it, with what it costs and where it is paid. */
	async function newOrder(itemKey, user, units = 1) {
		const itemId = await read(checkout, Checkout.abi, 'itemIdOf', [itemKey]);
		const listed = await read(checkout, Checkout.abi, 'getItem', [APP, itemId]);
		const order = {
			kind: listed.kind,
			productId: APP,
			itemId,
			units,
			beneficiary: user,
			expectedPrice: listed.price,
			expectedCredits: listed.credits,
			refundTo: user,
			salt: toHex(randomBytes(32))
		};
		const [total] = await read(checkout, Checkout.abi, 'quote', [APP, itemId, listed.kind === 2 ? 1 : units]);
		return { order, total, deposit: await read(router, Router.abi, 'depositAddressOf', [order]) };
	}
	/** What a call to the router would do now: its result, or the name of the error it reverts with. */
	async function simulate(functionName, args, gas = 1_500_000n) {
		try {
			const { result } = await pub.simulateContract({
				address: router,
				abi: [...Router.abi, ...errorsAbi],
				functionName,
				args,
				account: relayer.account,
				gas
			});
			return { result };
		} catch (error) {
			const revert = error.walk?.((e) => e instanceof ContractFunctionRevertedError);
			return { error: revert?.data?.errorName ?? revert?.reason ?? error.shortMessage ?? 'reverted' };
		}
	}
	const routerSend = (functionName, args) => send(relayer, router, Router.abi, functionName, args, 1_500_000n);
	const isPaid = async (order) => (await receiptOf(order)).paid;

	await scenario('10. An expired signature, a canceled one', async () => {
		const before = await balance(buyer);
		const { order, total, deposit } = await newOrder('taste', buyer);
		const expired = await signTransfer(buyerAccount, deposit, total, -60);
		check('an expired signature settles nothing', (await simulate('settle', [order, expired])).error === 'NothingToSettle');
		const canceled = await signTransfer(buyerAccount, deposit, total);
		await cancel(buyerAccount, canceled.nonce);
		check('the token marks a canceled authorization as it marks a used one', await read(USDC, tokenAbi, 'authorizationState', [buyer, canceled.nonce]));
		check('a canceled signature settles nothing', (await simulate('settle', [order, canceled])).error === 'NothingToSettle');
		check('nothing left the buyer', (await balance(buyer)) === before && !(await isPaid(order)));
	});

	await scenario('11. A canceled signature cannot claim money someone else left at a deposit address', async () => {
		const thief = privateKeyToAccount(generatePrivateKey());
		const { order, total, deposit } = await newOrder('taste', buyer);
		await submitToToken({ authorization: await signTransfer(buyerAccount, deposit, total), signature: undefined });
		check('the buyer\'s money is at the deposit address', (await balance(deposit)) === total);
		// The thief signs for an order of their own and for the buyer's deposit address, and cancels both.
		const theirs = await newOrder('taste', thief.address);
		const own = await signTransfer(thief, theirs.deposit, total);
		const forged = await signTransfer(thief, deposit, total);
		await cancel(thief, own.nonce);
		await cancel(thief, forged.nonce);
		check('their own order has nothing to settle', (await simulate('settle', [theirs.order, own])).error === 'NothingToSettle');
		await routerSend('settle', [order, forged]);
		check('settling the buyer\'s order with their signature only completes the buyer\'s order', (await isPaid(order)) && !(await isPaid(theirs.order)) && (await ordersOf(thief.address)) === 0n);
	});

	await scenario('12. More than one payment for an order', async () => {
		const before = await balance(buyer);
		const first = await newOrder('taste', buyer);
		await routerSend('settle', [first.order, await signTransfer(buyerAccount, first.deposit, first.total)]);
		const again = await signTransfer(buyerAccount, first.deposit, first.total);
		check('a second signature for a paid order moves nothing through the router', (await simulate('settle', [first.order, again])).error === 'OrderAlreadyPaid');
		await submitToToken({ authorization: again });
		check('submitted to the token instead, it waits at the deposit address', (await balance(first.deposit)) === first.total);
		await routerSend('complete', [first.order]);
		check('and is refunded', (await balance(buyer)) === before - first.total && (await balance(first.deposit)) === 0n);

		const second = await newOrder('taste', buyer);
		await submitToToken({ authorization: await signTransfer(buyerAccount, second.deposit, second.total) });
		await submitToToken({ authorization: await signTransfer(buyerAccount, second.deposit, second.total) });
		await routerSend('complete', [second.order]);
		check('two payments before completion buy once and refund the other', (await isPaid(second.order)) && (await balance(buyer)) === before - first.total - second.total);
	});

	await scenario('13. Too much, too little', async () => {
		const before = await balance(buyer);
		const over = await newOrder('taste', buyer);
		await routerSend('settle', [over.order, await signTransfer(buyerAccount, over.deposit, over.total + 300_000n)]);
		check('an overpayment buys the order and refunds the rest', (await isPaid(over.order)) && (await balance(buyer)) === before - over.total);
		const under = await newOrder('taste', buyer);
		const short = await signTransfer(buyerAccount, under.deposit, under.total - 100_000n);
		check('an underpayment moves nothing through the router', Boolean((await simulate('settle', [under.order, short])).error));
		await submitToToken({ authorization: short });
		await routerSend('complete', [under.order]);
		check('submitted to the token instead, it is refunded in full', !(await isPaid(under.order)) && (await balance(buyer)) === before - over.total);
	});

	await scenario('14. The item is switched off', async () => {
		const before = await balance(buyer);
		const { order, total, deposit } = await newOrder('taste', buyer);
		const auth = await signTransfer(buyerAccount, deposit, total);
		await send(dev, checkout, Checkout.abi, 'setItem', [APP, { ...ITEMS.taste, active: false }]);
		try {
			check('the router refuses to move the money', (await simulate('settle', [order, auth])).error === 'ItemInactive');
			await submitToToken({ authorization: auth });
			await routerSend('complete', [order]);
			check('submitted to the token instead, it is refunded', !(await isPaid(order)) && (await balance(buyer)) === before);
		} finally {
			await send(dev, checkout, Checkout.abi, 'setItem', [APP, ITEMS.taste]);
		}
	});

	await scenario('15. Whoever submits cannot change the order, or starve it of gas', async () => {
		const { order, total, deposit } = await newOrder('taste', buyer);
		const auth = await signTransfer(buyerAccount, deposit, total);
		const forRelayer = { ...order, beneficiary: relayer.account.address };
		const otherItem = { ...order, itemId: FOREVER, kind: 2 };
		check('another beneficiary: nothing to settle', (await simulate('settle', [forRelayer, auth])).error === 'NothingToSettle');
		check('another item: nothing to settle', (await simulate('settle', [otherItem, auth])).error === 'NothingToSettle');
		await submitToToken({ authorization: auth });
		check('with too little gas the money stays where it is, it is not refunded', (await simulate('complete', [order], 600_000n)).error === 'NotEnoughGas');
		await routerSend('complete', [order]);
		check('with enough gas the order is bought', await isPaid(order));
	});

	await scenario('16. Sub3Checkout\'s own rules still apply', async () => {
		const lifetime = await newOrder('forever', buyer);
		await routerSend('settle', [lifetime.order, await signTransfer(buyerAccount, lifetime.deposit, lifetime.total)]);
		const twice = await newOrder('forever', buyer);
		const second = await signTransfer(buyerAccount, twice.deposit, twice.total);
		check('a lifetime item is bought once', (await simulate('settle', [twice.order, second])).error === 'AlreadyOwned');
		const basic = await newOrder('basic', buyer);
		await routerSend('settle', [basic.order, await signTransfer(buyerAccount, basic.deposit, basic.total)]);
		const upgrade = await newOrder('pro', buyer);
		const third = await signTransfer(buyerAccount, upgrade.deposit, upgrade.total);
		check('another tier while one is running is refused: upgrading is the member\'s own call', (await simulate('settle', [upgrade.order, third])).error === 'TierMismatch');
		check('the buyer is left with exactly what was not spent', (await balance(buyer)) === BUYER_FLOAT && (await pub.getTransactionCount({ address: buyer })) === 0, usd(BUYER_FLOAT));
	});
}

// On the testnet, what the merchant was paid goes back to the test account (less the gas of sending it).
if (ARC_TESTNET) {
	try {
		let returned = 0n;
		for (const account of [payeeAccount, buyerAccount].filter(Boolean)) {
			const back = (await balance(account.address)) - 100_000n;
			if (back <= 0n) continue;
			await send(walletOf(account), USDC, tokenAbi, 'transfer', [funder.account.address, back]);
			returned += back;
		}
		results.push(`\nReturned ${usd(returned)} from the merchant's payout address and the buyer to the test account.`);
	} catch (error) {
		results.push(`\nCould not return what was left: ${error?.shortMessage ?? error?.message}`);
	}
}

console.log(results.join('\n'));
console.log(failed ? '\nFAILED' : '\nAll scenarios passed.');
server.close();
node?.kill();
process.exit(failed ? 1 : 0);
