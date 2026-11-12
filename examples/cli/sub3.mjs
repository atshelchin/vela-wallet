#!/usr/bin/env node
// sub3 management CLI: register a merchant handle, create products and items, read statistics and check
// the site's /.well-known/sub3.json. One file; its only dependency is viem (`npm install viem`).
//
//   node sub3.mjs help
//
// Environment:
//   SUB3_ENVIRONMENT  production (default) | sandbox | local, or SUB3_API=<API origin>
//   SUB3_PRIVATE_KEY  the merchant owner's key: needed for --send (and to simulate as that wallet)
//   SUB3_RPC_URL      optional: RPC used to simulate and send (default: the network's public RPC)
//
// Every write is validated and simulated first, and the result is explained. Nothing is broadcast
// without --send. Never paste a private key into a command line or a prompt; put it in the environment.
import { parseArgs } from 'node:util';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
	BaseError,
	ContractFunctionRevertedError,
	createPublicClient,
	createWalletClient,
	defineChain,
	erc20Abi,
	encodeFunctionData,
	formatUnits,
	getAddress,
	http,
	isAddress,
	keccak256,
	parseUnits,
	stringToHex,
	zeroAddress
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import abi from '../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };

const DEFAULT_ENVIRONMENT = 'production';
export const APIS = {
	production: 'https://api.sub3.dev',
	sandbox: 'https://api-sandbox.sub3.dev',
	local: 'http://127.0.0.1:8317'
};
const SITES = {
	production: 'https://sub3.dev',
	sandbox: 'https://sandbox.sub3.dev',
	local: 'http://localhost:5317'
};

// The contract's rules (Sub3Checkout: _checkKey, minPrice(), MAX_* constants). Checked before anything is sent.
// Amounts are in the stablecoin's smallest units: its decimals (6 to 18) come from GET /v1/network.
const MAX_UINT96 = 2n ** 96n - 1n;
const MAX_ITEMS = 32;
const MAX_NAME_BYTES = 64;
const MAX_URL_BYTES = 200;
const KIND = { tier: 1, lifetime: 2, pack: 3 };
const KIND_NAME = { 1: 'tier', 2: 'lifetime', 3: 'pack' };

export const USAGE = `sub3 management CLI

Merchants (a handle is permanent; registering costs $20, paid once to sub3):
  merchant register <handle> --pay-to <address> [--url <https://your.site>]
  merchant set <handle> [--url <https://…>] [--pay-to <address>]
  merchant show <handle>

Products (<handle>/<key>, permanent) and items:
  product create <handle>/<key> --name <name>
      [--tier key:level:monthlyPrice[:name]]...     12 months cost 10; higher level = upgrade
      [--lifetime key:price[:name]]...              bought once, owned forever
      [--pack key:price:credits[:name]]...          repeatable; you credit each receipt once
  product show <handle>/<key>
  item set <handle>/<key> tier|lifetime|pack <spec> [--inactive]
  item disable <handle>/<key> <itemKey>

Reports:
  stats [<handle> | <handle>/<key>]
  verify <handle> [--url <https://…>]      check https://<domain>/.well-known/sub3.json

Options:
  --send          broadcast (default: validate, simulate and print what would happen)
  --from <addr>   simulate as this wallet when SUB3_PRIVATE_KEY is not set

Prices are dollars: 5, 4.99, 0.10 (at least $0.10). Keys: a-z, 0-9 and inner hyphens; handles 3-32
characters, product and item keys 1-32.

Environment: SUB3_ENVIRONMENT=production|sandbox|local (default ${DEFAULT_ENVIRONMENT}) or SUB3_API=<url>;
SUB3_PRIVATE_KEY for writes; optional SUB3_RPC_URL.

Example:
  node sub3.mjs merchant register acme --url https://acme.com --pay-to 0xYourPayoutAddress --send
  node sub3.mjs product create acme/app --name "Acme App" \\
    --tier basic:1:5:Basic --tier pro:2:20:Pro --lifetime forever:99:Forever \\
    --pack credits:5:1000:"1000 credits" --send
`;

export class UsageError extends Error {}

// --- pure helpers (tested in sub3.test.mjs) ---

export const merchantIdOf = (handle) => keccak256(stringToHex(handle));
export const productIdOf = (handle, key) => keccak256(stringToHex(`${handle}/${key}`));
export const itemIdOf = (key) => keccak256(stringToHex(key));

/** The contract's key rule. Throws a UsageError explaining what is wrong. */
export function checkKey(key, what = 'key', minLength = 1) {
	if (typeof key !== 'string' || key.length < minLength || key.length > 32)
		throw new UsageError(`${what} "${key ?? ''}" must be ${minLength}-32 characters long`);
	if (!/^[a-z0-9-]+$/.test(key))
		throw new UsageError(`${what} "${key}" may only contain a-z, 0-9 and "-" (lowercase)`);
	if (key.startsWith('-') || key.endsWith('-'))
		throw new UsageError(`${what} "${key}" cannot start or end with "-"`);
	return key;
}
export const checkHandle = (handle) => checkKey(handle, 'handle', 3);

/** "acme/app" → { handle, key }. */
export function parseProduct(text) {
	const parts = String(text ?? '').split('/');
	if (parts.length !== 2)
		throw new UsageError(`Expected <handle>/<key>, e.g. acme/app (got "${text ?? ''}")`);
	return {
		handle: checkHandle(parts[0]),
		key: checkKey(parts[1], 'product key')
	};
}

/** The $0.10 minimum price in units of a token with `decimals` (the contract's minPrice() on chain). */
export const minimumPrice = (decimals = 6) => 10n ** BigInt(decimals) / 10n;

/** Dollars ("5", "4.99", "$0.10") → units of a token with `decimals` decimals, at least `minimum`. */
export function parsePrice(text, { decimals = 6, minimum = minimumPrice(decimals) } = {}) {
	const value = String(text ?? '')
		.trim()
		.replace(/^\$/, '');
	if (!new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(value))
		throw new UsageError(
			`Price "${text ?? ''}" must be dollars like 5 or 4.99 (at most ${decimals} decimals)`
		);
	const units = parseUnits(value, decimals);
	if (units < minimum)
		throw new UsageError(`Price ${text} is below the ${formatPrice(minimum, decimals)} minimum`);
	if (units > MAX_UINT96) throw new UsageError(`Price ${text} is too large`);
	return units;
}

/** Token units → "$4.99" (at least two decimals). */
export function formatPrice(units, decimals = 6) {
	const [whole, fraction = ''] = formatUnits(BigInt(units), decimals).split('.');
	return `$${whole}.${fraction.padEnd(2, '0')}`;
}

function parseWhole(text, what, max) {
	if (!/^\d+$/.test(String(text ?? '')) || BigInt(text) < 1n || BigInt(text) > max)
		throw new UsageError(`${what} "${text ?? ''}" must be a whole number from 1 to ${max}`);
	return BigInt(text);
}

export function checkName(name, what = 'name') {
	if (typeof name !== 'string' || !name.trim()) throw new UsageError(`${what} cannot be empty`);
	if (new TextEncoder().encode(name).length > MAX_NAME_BYTES)
		throw new UsageError(`${what} "${name}" is longer than ${MAX_NAME_BYTES} bytes`);
	return name;
}

// Local development may verify a site on http://localhost (or 127.0.0.1); public environments need https.
const loopback = (u) => u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
const isLocal = (context) => (context.env?.SUB3_ENVIRONMENT || DEFAULT_ENVIRONMENT) === 'local';

export function checkUrl(url, local = false) {
	let parsed;
	try {
		parsed = new URL(url);
	} catch {
		throw new UsageError(`--url "${url ?? ''}" is not a URL; use https://your.site`);
	}
	if (parsed.protocol !== 'https:' && !(local && loopback(parsed)))
		throw new UsageError(`--url must start with https:// (sub3 verifies the domain over HTTPS)`);
	if (new TextEncoder().encode(url).length > MAX_URL_BYTES)
		throw new UsageError(`--url is longer than ${MAX_URL_BYTES} bytes`);
	return url;
}

export function checkAddress(value, what = '--pay-to') {
	if (!isAddress(value ?? '', { strict: false }) || /^0x0{40}$/i.test(value))
		throw new UsageError(`${what} "${value ?? ''}" must be a non-zero 0x address`);
	return getAddress(value);
}

/**
 * One item from the command line: tier key:level:monthlyPrice[:name], lifetime key:price[:name] or
 * pack key:price:credits[:name]. The name may contain ":"; it defaults to the key.
 */
export function parseItem(kind, spec, { active = true, ...price } = {}) {
	const fields = { tier: 3, lifetime: 2, pack: 3 }[kind];
	if (!fields) throw new UsageError(`Unknown item kind "${kind}": use tier, lifetime or pack`);
	const format = {
		tier: 'key:level:monthlyPrice',
		lifetime: 'key:price',
		pack: 'key:price:credits'
	};
	const parts = String(spec ?? '').split(':');
	if (parts.length < fields)
		throw new UsageError(`${kind} "${spec ?? ''}": expected ${format[kind]}[:name]`);
	const key = checkKey(parts[0], 'item key');
	const name = checkName(parts.slice(fields).join(':') || key, `item name`);
	const item = {
		kind: KIND[kind],
		level: 0,
		price: 0n,
		credits: 0n,
		active,
		key,
		name
	};
	if (kind === 'tier') {
		item.level = Number(parseWhole(parts[1], 'level', 65535n));
		item.price = parsePrice(parts[2], price);
	} else if (kind === 'lifetime') {
		item.price = parsePrice(parts[1], price);
	} else {
		item.price = parsePrice(parts[1], price);
		item.credits = parseWhole(parts[2], 'credits', MAX_UINT96);
	}
	return item;
}

/**
 * All --tier/--lifetime/--pack options, in that order, checked for duplicate keys and the 32-item limit.
 * `price` is { decimals, minimum } of the network's token (default: 6 decimals, $0.10).
 */
export function itemsFromOptions(options, price = {}) {
	const items = [];
	for (const kind of ['tier', 'lifetime', 'pack'])
		for (const spec of options[kind] ?? []) items.push(parseItem(kind, spec, price));
	const seen = new Set();
	for (const item of items) {
		if (seen.has(item.key)) throw new UsageError(`Item key "${item.key}" is used twice`);
		seen.add(item.key);
	}
	if (items.length > MAX_ITEMS) throw new UsageError(`A product has at most ${MAX_ITEMS} items`);
	return items;
}

export function describeItem(item, decimals = 6) {
	const kind = KIND_NAME[item.kind];
	const head = `${kind.padEnd(8)} ${item.key.padEnd(16)} "${item.name}"`;
	const state = item.active === false ? '  (not for sale)' : '';
	if (kind === 'tier')
		return `${head}  level ${item.level}, ${formatPrice(item.price, decimals)}/month, ${formatPrice(BigInt(item.price) * 10n, decimals)}/year${state}`;
	if (kind === 'lifetime')
		return `${head}  ${formatPrice(item.price, decimals)} once, owned forever${state}`;
	return `${head}  ${formatPrice(item.price, decimals)} per pack of ${item.credits} credits${state}`;
}

const OPTIONS = {
	url: { type: 'string' },
	'pay-to': { type: 'string' },
	name: { type: 'string' },
	tier: { type: 'string', multiple: true },
	lifetime: { type: 'string', multiple: true },
	pack: { type: 'string', multiple: true },
	inactive: { type: 'boolean' },
	from: { type: 'string' },
	send: { type: 'boolean' },
	help: { type: 'boolean', short: 'h' }
};

export function parseCommandLine(argv) {
	try {
		const { values, positionals } = parseArgs({
			args: argv,
			options: OPTIONS,
			allowPositionals: true,
			strict: true
		});
		return { args: positionals, options: values };
	} catch (error) {
		throw new UsageError(error.message);
	}
}

/** The API origin for an environment, or SUB3_API. */
export function apiFrom(env = process.env) {
	if (env.SUB3_API) return env.SUB3_API.replace(/\/+$/, '');
	const environment = env.SUB3_ENVIRONMENT || DEFAULT_ENVIRONMENT;
	if (!APIS[environment])
		throw new UsageError(
			`SUB3_ENVIRONMENT must be production, sandbox or local (got "${environment}")`
		);
	return APIS[environment];
}

// --- /.well-known/sub3.json (INTERFACES §4) ---

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const MAX_LOGO_BYTES = 256 * 1024;

/** Checks what sub3 checks. Returns { domain, problems, notes }; no problems means it should verify. */
export async function checkWellKnown(handle, url, fetchImpl = fetch, local = false) {
	const problems = [];
	const notes = [];
	const example = JSON.stringify({ merchant: handle, logo: '/logo.png' });
	let site;
	try {
		site = new URL(url);
	} catch {
		return {
			domain: null,
			problems: [`The merchant URL "${url}" is not a URL.`],
			notes
		};
	}
	if (site.protocol !== 'https:' && !(local && loopback(site))) {
		problems.push(
			`The merchant URL must start with https:// (it is ${url}). Fix it: merchant set ${handle} --url https://${site.host}`
		);
		return { domain: site.host, problems, notes };
	}
	const domain = site.host;
	const fileUrl = `${site.origin}/.well-known/sub3.json`;
	const get = async (target) => {
		try {
			return await fetchImpl(target, { signal: AbortSignal.timeout(10_000) });
		} catch (error) {
			problems.push(`Could not fetch ${target}: ${error.cause?.message ?? error.message}`);
			return null;
		}
	};
	const response = await get(fileUrl);
	if (!response) return { domain, problems, notes };
	if (response.redirected)
		notes.push(
			`${fileUrl} redirects to ${response.url}. Serve the file at this exact URL if possible.`
		);
	if (response.status !== 200) {
		problems.push(
			`${fileUrl} answered HTTP ${response.status}. Publish it with this content: ${example}`
		);
		return { domain, problems, notes };
	}
	let body;
	try {
		body = JSON.parse(await response.text());
	} catch {
		problems.push(`${fileUrl} is not valid JSON. It must be exactly like: ${example}`);
		return { domain, problems, notes };
	}
	if (body?.merchant !== handle)
		problems.push(
			`"merchant" in ${fileUrl} is ${JSON.stringify(body?.merchant)}; it must be "${handle}".`
		);
	const logo = body?.logo;
	let logoUrl = null;
	if (typeof logo !== 'string' || !logo)
		problems.push(`"logo" is missing. Use a path such as "/logo.png".`);
	else if (/^https?:\/\//.test(logo)) {
		logoUrl = new URL(logo);
		// Any HTTPS host is fine (a CDN, the brand's main site); plain HTTP only on the site itself (local).
		if (logoUrl.protocol !== 'https:' && logoUrl.origin !== site.origin)
			problems.push(`The logo ${logo} must be served over https://.`);
	} else if (logo.startsWith('/') && !logo.startsWith('//')) logoUrl = new URL(logo, site.origin);
	else
		problems.push(
			`"logo" is ${JSON.stringify(logo)}; use a path on ${domain} starting with "/" or an https:// URL.`
		);
	if (logoUrl) {
		const image = await get(logoUrl.href);
		if (image && image.status !== 200)
			problems.push(`The logo ${logoUrl.href} answered HTTP ${image.status}.`);
		else if (image) {
			const type = (image.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
			const size = (await image.arrayBuffer()).byteLength;
			if (!LOGO_TYPES.includes(type))
				problems.push(
					`The logo is served as "${type || 'no content type'}"; use PNG, JPEG, WebP or SVG with the matching Content-Type.`
				);
			if (size > MAX_LOGO_BYTES)
				problems.push(`The logo is ${Math.ceil(size / 1024)} KB; the limit is 256 KB.`);
		}
	}
	return { domain, problems, notes };
}

// --- talking to the API and the chain ---

async function apiGet(context, path, { allowMissing = false } = {}) {
	let response;
	try {
		response = await context.fetch(context.api + path, {
			signal: AbortSignal.timeout(15_000)
		});
	} catch (error) {
		throw new Error(`Could not reach ${context.api}: ${error.cause?.message ?? error.message}`);
	}
	const body = await response.json().catch(() => ({}));
	if (response.status === 404 && allowMissing) return null;
	if (!response.ok)
		throw new Error(
			`${path}: ${body.error ?? `HTTP ${response.status}`}${body.code ? ` (${body.code})` : ''}`
		);
	return body;
}

async function network(context) {
	if (context.network) return context.network;
	const info = await apiGet(context, '/v1/network');
	const wanted = context.env.SUB3_ENVIRONMENT;
	if (wanted && info.environment !== wanted)
		throw new Error(`${context.api} serves "${info.environment}", not SUB3_ENVIRONMENT=${wanted}`);
	if (!isAddress(info.contract ?? '') || !isAddress(info.token ?? ''))
		throw new Error(`${context.api} has no contract deployed yet`);
	const rpc =
		context.env.SUB3_RPC_URL ||
		info.addEthereumChain?.rpcUrls?.[0] ||
		`${context.api}/v1/rpc/${info.chainId}`;
	const chain = defineChain({
		id: info.chainId,
		name: info.name ?? `Chain ${info.chainId}`,
		nativeCurrency: info.addEthereumChain?.nativeCurrency ?? {
			name: info.symbol ?? 'USDC',
			symbol: info.symbol ?? 'USDC',
			decimals: 18
		},
		rpcUrls: { default: { http: [rpc] } }
	});
	context.client = createPublicClient({ chain, transport: http(rpc) });
	// The token has 6 to 18 decimals: never assume 6.
	const decimals =
		info.decimals ??
		(await context.client.readContract({
			address: info.token,
			abi: erc20Abi,
			functionName: 'decimals'
		}));
	context.network = { ...info, decimals: Number(decimals), rpc, chain };
	context.log(
		`${info.environment} · ${info.name ?? 'chain'} ${info.chainId} · contract ${info.contract} · ${context.api}`
	);
	return context.network;
}

/** { decimals, minimum } for parsing prices on this network; minimum is the contract's minPrice(). */
async function prices(context) {
	const net = await network(context);
	const minimum = await context.client.readContract({
		address: net.contract,
		abi,
		functionName: 'minPrice'
	});
	return { decimals: net.decimals, minimum };
}

// Before any request: the syntax and the $0.10 minimum, whatever the token's decimals.
const OFFLINE = { decimals: 18, minimum: minimumPrice(18) };

function signer(context) {
	const key = context.env.SUB3_PRIVATE_KEY;
	if (!key) return null;
	if (!/^(0x)?[0-9a-fA-F]{64}$/.test(key))
		throw new UsageError('SUB3_PRIVATE_KEY must be 32 bytes of hex');
	return privateKeyToAccount(key.startsWith('0x') ? key : `0x${key}`);
}

/** The wallet a write is simulated (and sent) from. */
function sender(context, fallback) {
	const account = signer(context);
	if (context.options.send && !account)
		throw new UsageError('--send needs SUB3_PRIVATE_KEY (the owner wallet) in the environment');
	if (account) return account.address;
	if (context.options.from) return checkAddress(context.options.from, '--from');
	return fallback ?? null;
}

const HINTS = {
	HandleTaken: 'This handle is already registered.',
	InvalidKey: 'Keys use a-z, 0-9 and inner hyphens; handles are 3-32 characters, other keys 1-32.',
	UrlTooLong: `The URL is longer than ${MAX_URL_BYTES} bytes.`,
	NameTooLong: `Names are at most ${MAX_NAME_BYTES} bytes.`,
	ZeroAddress: 'The pay-to address cannot be zero.',
	NotMerchantOwner: 'This wallet does not own the merchant. Use the owner key.',
	ProductExists: 'The product already exists. Add or change items with "item set".',
	UnknownProduct: 'The product does not exist. Create it with "product create".',
	InvalidItem:
		'Tiers need a level and no credits; lifetime items neither; packs need credits and no level.',
	DuplicateItem: 'Two items use the same key.',
	TooManyItems: `A product has at most ${MAX_ITEMS} items.`,
	WrongKind: 'An item never changes kind. Use a new key for the new item.',
	PriceTooLow: 'Prices are at least $0.10.',
	ERC20InsufficientBalance: 'The wallet does not have enough stablecoin.',
	ERC20InsufficientAllowance: 'The stablecoin allowance is too low.'
};

function explain(error) {
	if (error instanceof BaseError) {
		const revert = error.walk((e) => e instanceof ContractFunctionRevertedError);
		const name = revert?.data?.errorName;
		if (name) return `The contract would reject this: ${name}. ${HINTS[name] ?? ''}`.trim();
		return error.shortMessage;
	}
	return error.message;
}

/**
 * Simulate a call from `from`, explain it, and send it only with --send. Returns the receipt, or null when
 * only simulated.
 */
async function write(context, { address, abi: callAbi = abi, functionName, args, from, summary }) {
	const net = await network(context);
	const to = address ?? net.contract;
	const data = encodeFunctionData({ abi: callAbi, functionName, args });
	context.log(`\n${summary}`);
	context.log(`  call ${functionName} on ${to}`);
	if (!from) {
		context.log('  not simulated: set SUB3_PRIVATE_KEY (or --from <owner address>) to simulate');
		context.log(`  transaction: ${JSON.stringify({ to, data, chainId: net.chainId })}`);
		return null;
	}
	let request;
	try {
		({ request } = await context.client.simulateContract({
			address: to,
			abi: callAbi,
			functionName,
			args,
			account: from
		}));
	} catch (error) {
		throw new Error(explain(error));
	}
	if (!context.options.send) {
		context.log(`  simulation from ${from}: OK`);
		context.log(`  transaction: ${JSON.stringify({ from, to, data, chainId: net.chainId })}`);
		return null;
	}
	const account = signer(context);
	const wallet = createWalletClient({
		account,
		chain: net.chain,
		transport: http(net.rpc)
	});
	// Sign locally: the simulated request names `from` as a bare address, which would make viem ask the node to sign
	// (eth_sendTransaction) — Anvil accepts that, public RPCs do not.
	const hash = await wallet.writeContract({ ...request, account });
	context.log(
		`  sent ${hash}${net.explorer ? ` (${net.explorer.replace(/\/$/, '')}/tx/${hash})` : ''}`
	);
	const receipt = await context.client.waitForTransactionReceipt({ hash });
	if (receipt.status !== 'success') throw new Error(`Transaction ${hash} failed`);
	context.log(`  confirmed in block ${receipt.blockNumber}`);
	return receipt;
}

async function merchantOrFail(context, handle) {
	const merchant = await apiGet(context, `/v1/merchants/${handle}`, {
		allowMissing: true
	});
	if (!merchant)
		throw new Error(
			`@${handle} is not registered. Register it: merchant register ${handle} --url … --pay-to …`
		);
	return merchant;
}

async function productOrNull(context, handle, key) {
	return apiGet(context, `/v1/products/${handle}/${key}`, {
		allowMissing: true
	});
}

/** API items (decimal strings) → contract ItemInput. */
function itemInput(item, active = item.active) {
	return {
		kind: KIND[item.kind],
		level: Number(item.level ?? 0),
		price: BigInt(item.priceUnits),
		credits: BigInt(item.credits ?? 0),
		active,
		key: item.key,
		name: item.name
	};
}

function ownerCheck(context, merchant, from) {
	if (from && from.toLowerCase() !== merchant.owner.toLowerCase())
		throw new Error(`${from} does not own @${merchant.handle}; the owner is ${merchant.owner}`);
}

// --- commands ---

async function merchantRegister(context, [handle]) {
	checkHandle(handle);
	const { url = '', 'pay-to': payTo } = context.options;
	if (!payTo)
		throw new UsageError(
			'merchant register needs --pay-to <address> (and optionally --url <https://…>)'
		);
	if (url) checkUrl(url, isLocal(context));
	const payout = checkAddress(payTo);
	const net = await network(context);
	const existing = await apiGet(context, `/v1/merchants/${handle}`, {
		allowMissing: true
	});
	if (existing)
		throw new Error(
			`@${handle} is already registered (owner ${existing.owner}). Handles are permanent.`
		);
	const fee = await context.client.readContract({
		address: net.contract,
		abi,
		functionName: 'merchantFee'
	});
	const from = sender(context);
	context.log(`\nRegister @${handle}: website ${url || '(none yet)'}, payments to ${payout}.`);
	context.log(
		`The handle is permanent. Registration costs ${formatPrice(fee, net.decimals)} ${net.symbol ?? ''}, once, paid to sub3.`
	);
	const register = {
		functionName: 'registerMerchant',
		args: [handle, url, payout],
		from,
		summary: `Register @${handle}`
	};
	if (!from) return write(context, register);
	const [balance, allowance] = await Promise.all([
		context.client.readContract({
			address: net.token,
			abi: erc20Abi,
			functionName: 'balanceOf',
			args: [from]
		}),
		context.client.readContract({
			address: net.token,
			abi: erc20Abi,
			functionName: 'allowance',
			args: [from, net.contract]
		})
	]);
	if (balance < fee)
		throw new Error(
			`${from} has ${formatPrice(balance, net.decimals)}; registering needs ${formatPrice(fee, net.decimals)} ${net.symbol ?? ''}`
		);
	if (allowance < fee) {
		await write(context, {
			address: net.token,
			abi: erc20Abi,
			functionName: 'approve',
			args: [net.contract, fee],
			from,
			summary: `Approve the sub3 contract to take the ${formatPrice(fee, net.decimals)} fee`
		});
		if (!context.options.send) {
			context.log(
				`\nThen: registerMerchant("${handle}", "${url}", ${payout}) (simulated after the approval is sent).`
			);
			context.log('\nNothing was sent. Re-run with --send to approve and register.');
			return;
		}
	}
	await write(context, register);
	if (!context.options.send)
		return context.log('\nNothing was sent. Re-run with --send to register.');
	context.log(`\nRegistered @${handle}. Next:`);
	context.log(
		url
			? `  1. Publish https://${new URL(url).host}/.well-known/sub3.json: ${JSON.stringify({ merchant: handle, logo: '/logo.png' })}`
			: `  1. Set your website (node sub3.mjs merchant set ${handle} --url https://your.site), then publish its /.well-known/sub3.json: ${JSON.stringify({ merchant: handle, logo: '/logo.png' })}`
	);
	context.log(`  2. node sub3.mjs verify ${handle}`);
	context.log(
		`  3. node sub3.mjs product create ${handle}/app --name "My App" --tier pro:1:10:Pro`
	);
}

async function merchantSet(context, [handle]) {
	checkHandle(handle);
	const { url, 'pay-to': payTo } = context.options;
	if (!url && !payTo) throw new UsageError('merchant set needs --url and/or --pay-to');
	if (url) checkUrl(url, isLocal(context));
	await network(context);
	const merchant = await merchantOrFail(context, handle);
	const from = sender(context, merchant.owner);
	ownerCheck(context, merchant, from);
	const next = {
		url: url ?? merchant.url,
		payTo: payTo ? checkAddress(payTo) : getAddress(merchant.payTo)
	};
	await write(context, {
		functionName: 'setMerchant',
		args: [merchantIdOf(handle), next.payTo, next.url],
		from,
		summary: `Update @${handle}: website ${merchant.url} → ${next.url}, payments ${merchant.payTo} → ${next.payTo}`
	});
	if (!context.options.send) context.log('\nNothing was sent. Re-run with --send to apply.');
}

async function merchantShow(context, [handle]) {
	checkHandle(handle);
	const merchant = await merchantOrFail(context, handle);
	const { products } = await apiGet(context, `/v1/merchants/${handle}/products`);
	context.log(`@${merchant.handle}  ${merchant.merchantId}`);
	context.log(`  owner      ${merchant.owner}`);
	if (merchant.pendingOwner && merchant.pendingOwner !== zeroAddress)
		context.log(`  transfer   pending to ${merchant.pendingOwner}`);
	context.log(`  payments   ${merchant.payTo}`);
	context.log(`  website    ${merchant.url}`);
	context.log(
		`  verified   ${merchant.verified ? `${merchant.verified.domain} ✓` : `no (run: node sub3.mjs verify ${handle})`}`
	);
	context.log(`  registered ${new Date(merchant.registeredAt * 1000).toISOString()}`);
	context.log(
		`  products   ${products.length ? products.map((p) => `${handle}/${p.key} "${p.name}"`).join(', ') : 'none'}`
	);
}

async function productCreate(context, [ref]) {
	const { handle, key } = parseProduct(ref);
	const name = checkName(context.options.name, '--name');
	itemsFromOptions(context.options, OFFLINE);
	const net = await network(context);
	const items = itemsFromOptions(context.options, await prices(context));
	const merchant = await merchantOrFail(context, handle);
	if (await productOrNull(context, handle, key))
		throw new Error(
			`${handle}/${key} already exists. Add or change items with: item set ${handle}/${key} …`
		);
	const from = sender(context, merchant.owner);
	ownerCheck(context, merchant, from);
	context.log(`\nProduct ${handle}/${key} "${name}" (productId ${productIdOf(handle, key)})`);
	for (const item of items) context.log(`  ${describeItem(item, net.decimals)}`);
	if (!items.length) context.log('  (no items yet: add them later with "item set")');
	await write(context, {
		functionName: 'createProduct',
		args: [merchantIdOf(handle), key, name, items],
		from,
		summary: `Create ${handle}/${key}`
	});
	if (!context.options.send)
		return context.log('\nNothing was sent. Re-run with --send to create it.');
	const site =
		context.env.SUB3_SITE ||
		(context.env.SUB3_API
			? '<sub3 site>'
			: SITES[context.env.SUB3_ENVIRONMENT || DEFAULT_ENVIRONMENT]);
	context.log(
		`\nCreated. Sell an item with: ${site}/checkout?product=${handle}/${key}&item=<item key>`
	);
}

async function productShow(context, [ref]) {
	const { handle, key } = parseProduct(ref);
	const net = await network(context);
	const product = await productOrNull(context, handle, key);
	if (!product) throw new Error(`${handle}/${key} does not exist`);
	context.log(`${product.product} "${product.name}"  ${product.productId}`);
	for (const item of product.items) context.log(`  ${describeItem(itemInput(item), net.decimals)}`);
}

async function itemSet(context, [ref, kind, spec]) {
	const { handle, key } = parseProduct(ref);
	if (!KIND[kind]) throw new UsageError('item set <handle>/<key> tier|lifetime|pack <spec>');
	const active = !context.options.inactive;
	parseItem(kind, spec, { active, ...OFFLINE });
	const net = await network(context);
	const item = parseItem(kind, spec, { active, ...(await prices(context)) });
	const product = await productOrNull(context, handle, key);
	if (!product)
		throw new Error(`${handle}/${key} does not exist. Create it with "product create".`);
	const current = product.items.find((i) => i.key === item.key);
	if (current && current.kind !== kind)
		throw new Error(
			`"${item.key}" is a ${current.kind}; an item never changes kind. Use a new key.`
		);
	if (!current && product.items.length >= MAX_ITEMS)
		throw new Error(`${handle}/${key} already has ${MAX_ITEMS} items`);
	const from = sender(context, product.merchant.owner);
	ownerCheck(context, product.merchant, from);
	context.log(`\n${current ? 'Change' : 'Add'} ${handle}/${key} item:`);
	if (current) context.log(`  now:   ${describeItem(itemInput(current), net.decimals)}`);
	context.log(`  ${current ? 'after: ' : ''}${describeItem(item, net.decimals)}`);
	if (current && kind === 'tier' && BigInt(current.priceUnits) !== item.price)
		context.log(
			'  Existing memberships keep their end date; the new price applies to later payments.'
		);
	await write(context, {
		functionName: 'setItem',
		args: [productIdOf(handle, key), item],
		from,
		summary: `Set item ${item.key}`
	});
	if (!context.options.send) context.log('\nNothing was sent. Re-run with --send to apply.');
}

async function itemDisable(context, [ref, itemKey]) {
	const { handle, key } = parseProduct(ref);
	checkKey(itemKey, 'item key');
	await network(context);
	const product = await productOrNull(context, handle, key);
	if (!product) throw new Error(`${handle}/${key} does not exist`);
	const current = product.items.find((i) => i.key === itemKey);
	if (!current) throw new Error(`${handle}/${key} has no item "${itemKey}"`);
	if (!current.active) return context.log(`${itemKey} is already not for sale.`);
	const from = sender(context, product.merchant.owner);
	ownerCheck(context, product.merchant, from);
	context.log(
		`\nStop selling ${handle}/${key} ${itemKey}. Items are never deleted: memberships, lifetime`
	);
	context.log('purchases and receipts stay valid; "item set" puts it back on sale.');
	await write(context, {
		functionName: 'setItem',
		args: [productIdOf(handle, key), itemInput(current, false)],
		from,
		summary: `Disable item ${itemKey}`
	});
	if (!context.options.send) context.log('\nNothing was sent. Re-run with --send to apply.');
}

async function stats(context, [ref]) {
	let query = '';
	if (ref?.includes('/')) {
		const { handle, key } = parseProduct(ref);
		query = `?product=${handle}/${key}`;
	} else if (ref) query = `?merchant=${checkHandle(ref)}`;
	const s = await apiGet(context, `/v1/stats${query}`);
	context.log(ref ? `Statistics for ${ref}` : 'sub3 totals');
	for (const field of ['merchants', 'products', 'payments', 'customers'])
		if (s[field] !== undefined) context.log(`  ${field.padEnd(10)} ${s[field]}`);
	// Display strings from the API are already in dollars, whatever the token's decimals.
	if (s.revenue !== undefined) context.log(`  revenue    $${s.revenue} (what customers paid)`);
	if (s.fees !== undefined) context.log(`  fees       $${s.fees} (sub3's share)`);
	for (const item of s.items ?? [])
		context.log(
			`  ${item.key.padEnd(16)} $${item.revenue} from ${item.payments} payments, ${item.customers} customers`
		);
}

async function verify(context, [handle]) {
	checkHandle(handle);
	const merchant = context.options.url ? null : await merchantOrFail(context, handle);
	const url = context.options.url ? checkUrl(context.options.url, isLocal(context)) : merchant.url;
	const { domain, problems, notes } = await checkWellKnown(
		handle,
		url,
		context.fetch,
		isLocal(context)
	);
	context.log(`@${handle} · ${url}`);
	for (const note of notes) context.log(`  note: ${note}`);
	if (problems.length) {
		for (const problem of problems) context.log(`  ✗ ${problem}`);
		context.exitCode = 1;
		return;
	}
	context.log(
		`  ✓ https://${domain}/.well-known/sub3.json names @${handle} and its logo is valid.`
	);
	if (merchant && !merchant.verified)
		context.log(
			'  sub3 has not seen it yet: results are cached for 10 minutes. Check again later.'
		);
	else if (merchant?.verified)
		context.log(`  sub3 shows @${handle} as verified for ${merchant.verified.domain}.`);
}

const COMMANDS = {
	'merchant register': merchantRegister,
	'merchant set': merchantSet,
	'merchant show': merchantShow,
	'product create': productCreate,
	'product show': productShow,
	'item set': itemSet,
	'item disable': itemDisable,
	stats,
	verify
};

/** Runs one command line. Returns the process exit code. */
export async function main(
	argv,
	{ env = process.env, fetch: fetchImpl = fetch, log = console.log } = {}
) {
	const context = { env, fetch: fetchImpl, log, exitCode: 0 };
	try {
		const { args, options } = parseCommandLine(argv);
		context.options = options;
		if (options.help || !args.length || args[0] === 'help') {
			log(USAGE);
			return 0;
		}
		const two = `${args[0]} ${args[1]}`;
		const [command, rest] = COMMANDS[two]
			? [COMMANDS[two], args.slice(2)]
			: [COMMANDS[args[0]], args.slice(1)];
		if (!command || ['merchant', 'product', 'item'].includes(args[0]) !== !!COMMANDS[two])
			throw new UsageError(`Unknown command "${args.join(' ')}". Run: node sub3.mjs help`);
		context.api = apiFrom(env);
		await command(context, rest);
		return context.exitCode;
	} catch (error) {
		console.error(`error: ${error.message}`);
		if (error instanceof UsageError) console.error('Run "node sub3.mjs help" for usage.');
		return error instanceof UsageError ? 2 : 1;
	}
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))
	process.exitCode = await main(process.argv.slice(2));
