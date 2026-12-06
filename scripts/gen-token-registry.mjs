#!/usr/bin/env node
/**
 * Generate the core's token registry: the stablecoins the wallet names by
 * itself (spec 097 part D, narrowed by spec 111 B4).
 *
 *   node scripts/gen-token-registry.mjs           write the table from SOURCE
 *   node scripts/gen-token-registry.mjs --check   the table matches SOURCE, and
 *                                                 every row still reads so on chain
 *
 * The source is the checked-in list below (`SOURCE`): USDC, USDT, USDT0
 * (where that is Tether's deployment) and DAI, each on the chains where its
 * issuer deployed it. They are the rows of the table this generator last
 * made from Vela's chain-data service (2026-12-06, the stablecoins it listed
 * per network, issuer-listed and `decimals()`-verified) whose symbol is one
 * of those four — bridged variants (USDC.e), the wrapped native coins and
 * every other token were dropped. Nothing is read from that service any
 * more: the wallet's networks and tokens are built in (spec 111 B3, B4).
 *
 * Every run reads each row's `decimals()` and `symbol()` on its chain, over
 * the network's built-in RPCs (`network_admin.rs` `rpc_url`, then
 * `scripts/chain-rpcs.json`), and stops on any difference: a wrong
 * stablecoin address or width is a loss of funds. A row whose contract
 * spells its symbol another way records that spelling (`onchain`).
 *
 * Output: `rust/crates/vela-core/src/app/token_registry/table.rs`, committed.
 * `--check` regenerates in memory and fails when the committed table differs
 * or the chain disagrees (it needs the network).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NETWORKS = join(root, 'rust/crates/vela-core/src/app/network_admin.rs');
const RPC_LIST = join(root, 'scripts/chain-rpcs.json');
const TARGET = join(root, 'rust/crates/vela-core/src/app/token_registry/table.rs');

/**
 * `[chainId, address, symbol, decimals, onchain?]`: the address lowercased,
 * the symbol the wallet writes, the contract's own `decimals()`, and — only
 * where the contract spells it differently — its own `symbol()`.
 */
const SOURCE = [
	[1, '0x6b175474e89094c44da98b954eedeac495271d0f', 'DAI', 18],
	[1, '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', 'USDC', 6],
	[1, '0xdac17f958d2ee523a2206206994597c13d831ec7', 'USDT', 6],
	[10, '0x01bff41798a0bcf287b996046ca68b395dbc1071', 'USDT0', 6, 'USD₮0'],
	[10, '0x0b2c639c533813f4aa9d7837caf62653d097ff85', 'USDC', 6],
	[10, '0x94b008aa00579c1307b0ef2c499ad98a8ce58e58', 'USDT', 6],
	[10, '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1', 'DAI', 18],
	[56, '0x1af3f329e8be154074d8769d1ffa4ee058b1dbc3', 'DAI', 18],
	[56, '0x55d398326f99059ff775485246999027b3197955', 'USDT', 18],
	[56, '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', 'USDC', 18],
	[100, '0x4ecaba5870353805a9f068101a40e0f32ed605c6', 'USDT', 6],
	[100, '0xddafbb505ad214d7b80b1f830fccc89b60fb7a83', 'USDC', 6],
	[130, '0x078d782b760474a361dda0af3839290b0ef57ad6', 'USDC', 6],
	[130, '0x20cab320a855b39f724131c69424240519573f81', 'DAI', 18],
	[130, '0x588ce4f028d8e7b53b687865d6a67b3a54c75518', 'USDT', 6],
	[137, '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', 'USDC', 6],
	[137, '0x8f3cf7ad23cd3cadbd9735aff958023239c6a063', 'DAI', 18],
	[137, '0xc2132d05d31c914a87c6611c10748aeb04b58e8f', 'USDT', 6, 'USDT0'],
	[143, '0x754704bc059f8c67012fed69bc8a327a5aafb603', 'USDC', 6],
	[143, '0xe7cd86e13ac4309349f30b3435a9d337750fc82d', 'USDT0', 6],
	[196, '0x1e4a5963abfd975d8c9021ce480b42188849d41d', 'USDT', 6],
	[196, '0x74b7f16337b8972027f6196a17a631ac6de26d22', 'USDC', 6],
	// USDT0 on X Layer: Tether's deployment per docs.usdt0.to/technical-documentation/deployments
	// ("XLayer … Token: 0x779Ded0c…3736"), checked on chain 2026-12-06.
	[196, '0x779ded0c9e1022225f8e0630b35a9b54be713736', 'USDT0', 6, 'USD₮0'],
	[196, '0xc5015b9d9161dca7e18e32f6f25c4ad850731fd4', 'DAI', 18],
	[480, '0x79a02482a880bce3f13e09da970dc34db4cd24d1', 'USDC', 6],
	[1868, '0x102d758f688a4c1c5a80b116bd945d4455460282', 'USDT', 6, 'USD₮0'],
	[4217, '0x20c00000000000000000000014f22ca97301eb73', 'USDT0', 6],
	[4326, '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb', 'USDT0', 6],
	[5000, '0x09bc4e0d864854c6afb6eb9a9cdf58ac190d0df9', 'USDC', 6],
	[5000, '0x201eba5cc46d216ce6dc03f6a759e8e766e956ae', 'USDT', 6],
	[5000, '0x779ded0c9e1022225f8e0630b35a9b54be713736', 'USDT0', 6],
	[8217, '0x6270b58be569a7c0b8f47594f191631ae5b2c86c', 'USDC', 6],
	[8217, '0xd077a400968890eacc75cdc901f0356c943e4fdb', 'USDT', 6, 'USD₮'],
	[8453, '0x50c5725949a6f0c72e6c4a641f24049a917db0cb', 'DAI', 18],
	[8453, '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', 'USDC', 6],
	[8453, '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2', 'USDT', 6],
	[42161, '0xaf88d065e77c8cc2239327c5edb3a432268e5831', 'USDC', 6],
	[42161, '0xda10009cbd5d07dd0cecc66161fc93d7c9000da1', 'DAI', 18],
	[42161, '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9', 'USDT', 6, 'USD₮0'],
	[42220, '0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e', 'USDT', 6, 'USD₮'],
	[42220, '0xceba9300f2b948710d2653dd7b07f33a8b32118c', 'USDC', 6],
	[43114, '0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7', 'USDT', 6, 'USDt'],
	[43114, '0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e', 'USDC', 6],
	[57073, '0x0200c29006150606b650577bbe7b6248f58470c1', 'USDT0', 6, 'USD₮0'],
	[57073, '0x2d270e6886d130d724215a266106e6832161eaed', 'USDC', 6],
	[98866, '0x222365ef19f7947e5484218551b56bb3965aa7af', 'USDC', 6],
	[98866, '0xda6087e69c51e7d31b6dbad276a3c44703dfdcad', 'USDT', 6],
	[1440000, '0xa16148c6ac9ede0d82f0c52899e22a575284f131', 'USDC', 6],
	[5042002, '0x3600000000000000000000000000000000000000', 'USDC', 6],
];

const SYMBOLS = new Set(['USDC', 'USDT', 'USDT0', 'DAI']);
const DECIMALS = '0x313ce567';
const SYMBOL = '0x95d89b41';

/** chainId → its RPCs: the built-in default, then the built-in public list. */
function chainRpcs() {
	const source = readFileSync(NETWORKS, 'utf8');
	const block = source.slice(source.indexOf('pub const BUILTIN_CHAINS'));
	const body = block.slice(0, block.indexOf('\n];'));
	const list = JSON.parse(readFileSync(RPC_LIST, 'utf8'));
	const out = new Map();
	for (const m of body.matchAll(/chain_id: (\d+),\s*native_symbol: "[^"]*",\s*rpc_url: "([^"]+)"/g)) {
		out.set(Number(m[1]), [m[2], ...(list[m[1]] ?? [])]);
	}
	if (out.size === 0) throw new Error('no BUILTIN_CHAINS found in network_admin.rs');
	return out;
}

/** One `eth_call`, tried on each RPC in turn; `null` when none answers. */
async function call(rpcs, to, data) {
	for (const rpc of rpcs) {
		try {
			const res = await fetch(rpc, {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'user-agent': 'vela-gen-token-registry' },
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }),
				signal: AbortSignal.timeout(15_000)
			});
			if (!res.ok) continue;
			const reply = await res.json();
			if (typeof reply.result === 'string' && reply.result.length > 2) return reply.result;
		} catch {
			// The next RPC.
		}
	}
	return null;
}

/** A `uint8` answer, or `null` for anything that is not one. */
function decimalsOf(hex) {
	if (!hex || !/^0x[0-9a-f]{64}$/i.test(hex)) return null;
	const n = BigInt(hex);
	return n <= 255n ? Number(n) : null;
}

/** An ABI `string` answer, or a `bytes32` one, as text. */
function symbolOf(hex) {
	if (!hex) return null;
	const bytes = Buffer.from(hex.slice(2), 'hex');
	if (bytes.length >= 96) {
		const len = Number(BigInt('0x' + bytes.subarray(32, 64).toString('hex')));
		return bytes.subarray(64, 64 + len).toString('utf8');
	}
	return bytes.toString('utf8').replace(/\0+$/, '');
}

const rpcs = chainRpcs();
const problems = [];
const keys = new Set();
for (const [chainId, address, symbol, decimals] of SOURCE) {
	const key = `${chainId}:${address}`;
	if (!rpcs.has(chainId)) problems.push(`${key}: not a built-in network`);
	if (!/^0x[0-9a-f]{40}$/.test(address)) problems.push(`${key}: not a lowercased address`);
	if (!SYMBOLS.has(symbol)) problems.push(`${key}: ${symbol} is not one of the built-in stablecoins`);
	if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) problems.push(`${key}: decimals ${decimals}`);
	if (keys.has(key)) problems.push(`${key}: listed twice`);
	keys.add(key);
}
const read = await Promise.all(
	SOURCE.map(async ([chainId, address]) => {
		const urls = rpcs.get(chainId) ?? [];
		const [d, s] = await Promise.all([call(urls, address, DECIMALS), call(urls, address, SYMBOL)]);
		return { decimals: decimalsOf(d), symbol: symbolOf(s) };
	})
);
SOURCE.forEach(([chainId, address, symbol, decimals, onchain], i) => {
	const key = `${chainId}:${address}`;
	const chain = read[i];
	if (chain.decimals === null) problems.push(`${key}: no decimals() answer`);
	else if (chain.decimals !== decimals) problems.push(`${key}: listed with ${decimals} decimals, the chain says ${chain.decimals}`);
	const expected = onchain ?? symbol;
	if (chain.symbol === null) problems.push(`${key}: no symbol() answer`);
	else if (chain.symbol !== expected) problems.push(`${key}: listed as ${expected}, the contract says ${JSON.stringify(chain.symbol)}`);
});
if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}

const rows = [...SOURCE].sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
const rust = (value) => JSON.stringify(value); // Rust and JSON agree on "…"
const networks = new Set(rows.map((r) => r[0])).size;
const text = `//! @generated by \`scripts/gen-token-registry.mjs\` — do not edit.
//!
//! ${rows.length} tokens on ${networks} networks: USDC, USDT, USDT0 and DAI where their
//! issuers deployed them. Decimals are each contract's own \`decimals()\`,
//! re-read on chain with its \`symbol()\` by every run of the generator.
//! Regenerate with \`node scripts/gen-token-registry.mjs\`.

/// \`(chain id, lowercased address, symbol, decimals)\`, sorted by chain id,
/// then address — strictly, so a lookup can binary-search and no token is
/// listed twice. One token per line (\`rustfmt::skip\`), so a refresh diffs
/// by token.
#[rustfmt::skip]
pub(super) static TABLE: [(u32, &str, &str, u32); ${rows.length}] = [
${rows.map((r) => `    (${r[0]}, ${rust(r[1])}, ${rust(r[2])}, ${r[3]}),`).join('\n')}
];
`;

if (process.argv.includes('--check')) {
	let current = '';
	try {
		current = readFileSync(TARGET, 'utf8');
	} catch {
		// Missing counts as stale.
	}
	if (current !== text) {
		console.error('token registry differs from SOURCE — run `node scripts/gen-token-registry.mjs`');
		process.exit(1);
	}
	console.log(`token registry in sync (${rows.length} tokens), every row as the chain reads it`);
} else {
	writeFileSync(TARGET, text);
	console.log(`wrote ${TARGET} (${rows.length} tokens)`);
}
