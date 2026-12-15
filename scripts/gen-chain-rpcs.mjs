#!/usr/bin/env node
/**
 * Generate the core's built-in RPC table: a handful of public RPCs for every
 * network Vela ships (spec 111 B3) — the RPC pool's `builtin` tier.
 *
 *   node scripts/gen-chain-rpcs.mjs           write the Rust table from the list
 *   node scripts/gen-chain-rpcs.mjs --check   the table matches the list, and
 *                                             every URL still serves its chain
 *   node scripts/gen-chain-rpcs.mjs --bake    rebuild the list (see below)
 *
 * The list is `scripts/chain-rpcs.json`, checked in: `{ "<chain id>": [url…] }`.
 * Besides the built-in networks it carries the legacy registry's chain
 * (`registry_chain.rs` `REGISTRY_CHAIN`, Gnosis): no longer a network the
 * person sees (spec 111 D14), still read, read-only, at sign-in (D6).
 * The wallet never fetches a chain's RPCs at runtime; a refresh of this list
 * is a reviewable commit.
 *
 * `--bake` made the list once, on 2026-12-06, from the last copy of the chain
 * documents the shells used to read at runtime
 * (`https://ethereum-data.getvela.app/chains/eip155-<id>.json`, retired by
 * spec 111): for each network in `network_admin.rs BUILTIN_CHAINS`, the
 * document's `rpc` entries in its order that are
 *
 * - `https://`, with no key placeholder (`${…}`, `API_KEY`) and no user-info;
 * - not on a host the core knows is dead (`DEAD_RPC_HOSTS`);
 * - not already one of the network's higher tiers (its built-in default,
 *   `rpc_url`, or its curated `PUBLIC_RPCS`);
 * - answering `eth_chainId` with the network's own id, with a CORS header a
 *   browser accepts (the web wallet reads through every pool tier);
 *
 * at most `KEEP` of them. Keep `--bake` for the day the list is rebuilt from
 * another source; it is not part of any gate.
 *
 * `--check` needs the network: every URL must still answer `eth_chainId`, and
 * with its own chain's id. A URL that names another chain fails the run; one
 * that does not answer is reported, and fails the run only when it leaves its
 * network with no answering URL at all.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NETWORKS = join(root, 'rust/crates/vela-core/src/app/network_admin.rs');
const REGISTRY = join(root, 'rust/crates/vela-core/src/registry_chain.rs');
const LIST = join(root, 'scripts/chain-rpcs.json');
const TARGET = join(root, 'rust/crates/vela-core/src/app/chain_rpcs/table.rs');
const CHAIN_DOCS = 'https://ethereum-data.getvela.app/chains';
const KEEP = 5;
const ORIGIN = 'https://wallet.getvela.app';

/**
 * `{ chainId, rpcUrl }` for every built-in network, in the core's order, then
 * the legacy registry's chain (no built-in default: `rpcUrl` is empty).
 */
function builtinChains() {
	const source = readFileSync(NETWORKS, 'utf8');
	const block = source.slice(source.indexOf('pub const BUILTIN_CHAINS'));
	const body = block.slice(0, block.indexOf('\n];'));
	const chains = [...body.matchAll(/chain_id: (\d+),\s*native_symbol: "[^"]*",\s*rpc_url: "([^"]+)"/g)].map(
		(m) => ({ chainId: Number(m[1]), rpcUrl: m[2] })
	);
	if (chains.length === 0) throw new Error('no BUILTIN_CHAINS found in network_admin.rs');
	const registry = readFileSync(REGISTRY, 'utf8').match(/pub const REGISTRY_CHAIN: u32 = (\d+);/);
	if (!registry) throw new Error('no REGISTRY_CHAIN found in registry_chain.rs');
	const registryChain = Number(registry[1]);
	if (!chains.some((c) => c.chainId === registryChain)) chains.push({ chainId: registryChain, rpcUrl: '' });
	return chains;
}

/** `chainId` → the curated `PUBLIC_RPCS` URLs. */
function publicRpcs() {
	const source = readFileSync(NETWORKS, 'utf8');
	const block = source.slice(source.indexOf('pub const PUBLIC_RPCS'));
	const body = block.slice(0, block.indexOf('\n];'));
	const out = new Map();
	for (const m of body.matchAll(/\(\s*(\d+),\s*&\[([^\]]*)\]/g)) {
		out.set(Number(m[1]), [...m[2].matchAll(/"([^"]+)"/g)].map((u) => u[1]));
	}
	return out;
}

/** The hosts `DEAD_RPC_HOSTS` names. */
function deadHosts() {
	const source = readFileSync(NETWORKS, 'utf8');
	const line = source.match(/pub const DEAD_RPC_HOSTS: &\[&str\] = &\[([^\]]*)\]/);
	return line ? [...line[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
}

function hostOf(url) {
	try {
		return new URL(url).hostname.toLowerCase();
	} catch {
		return '';
	}
}

/** A URL this table may carry at all. */
function usable(url, dead) {
	if (typeof url !== 'string' || !url.startsWith('https://')) return false;
	if (url.includes('${') || url.includes('API_KEY') || /\s/.test(url)) return false;
	let parsed;
	try {
		parsed = new URL(url);
	} catch {
		return false;
	}
	if (parsed.username || parsed.password) return false;
	const host = hostOf(url);
	return !dead.some((d) => host === d || host.endsWith(`.${d}`));
}

/** `eth_chainId` of `url` as a number, with whether a browser may read it. */
async function chainIdOf(url) {
	try {
		const res = await fetch(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: ORIGIN, 'user-agent': 'vela-gen-chain-rpcs' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
			signal: AbortSignal.timeout(10_000)
		});
		if (!res.ok) return { id: null, cors: false };
		const allow = res.headers.get('access-control-allow-origin');
		const cors = allow === '*' || allow === ORIGIN;
		const reply = await res.json();
		const id = typeof reply?.result === 'string' && /^0x[0-9a-f]+$/i.test(reply.result) ? Number(BigInt(reply.result)) : null;
		return { id, cors };
	} catch {
		return { id: null, cors: false };
	}
}

async function bake() {
	const dead = deadHosts();
	const curated = publicRpcs();
	const list = {};
	for (const { chainId, rpcUrl } of builtinChains()) {
		const res = await fetch(`${CHAIN_DOCS}/eip155-${chainId}.json`, { signal: AbortSignal.timeout(15_000) });
		if (!res.ok) throw new Error(`eip155-${chainId}: HTTP ${res.status}`);
		const doc = await res.json();
		const higher = new Set([rpcUrl, ...(curated.get(chainId) ?? [])]);
		const candidates = (doc.rpc ?? []).filter((u, i, all) => usable(u, dead) && !higher.has(u) && all.indexOf(u) === i);
		const kept = [];
		for (const url of candidates) {
			if (kept.length >= KEEP) break;
			const { id, cors } = await chainIdOf(url);
			if (id === chainId && cors) kept.push(url);
		}
		list[chainId] = kept;
		console.log(`eip155-${chainId}: kept ${kept.length} of ${candidates.length}`);
	}
	writeFileSync(LIST, `${JSON.stringify(list, null, '\t')}\n`);
	console.log(`wrote ${LIST}`);
}

/** The checked-in list, held to the core's network list. */
function readList() {
	const list = JSON.parse(readFileSync(LIST, 'utf8'));
	const dead = deadHosts();
	const chains = builtinChains();
	const problems = [];
	for (const { chainId } of chains) {
		if (!Array.isArray(list[chainId])) problems.push(`eip155-${chainId}: not in ${LIST}`);
	}
	for (const [chainId, urls] of Object.entries(list)) {
		if (!chains.some((c) => c.chainId === Number(chainId))) problems.push(`eip155-${chainId}: not a built-in network or the registry's chain`);
		for (const url of urls) {
			if (!usable(url, dead)) problems.push(`eip155-${chainId}: ${url} is not a URL this table may carry`);
		}
		if (new Set(urls).size !== urls.length) problems.push(`eip155-${chainId}: a URL listed twice`);
	}
	if (problems.length > 0) {
		console.error(problems.join('\n'));
		process.exit(1);
	}
	return chains.map(({ chainId }) => ({ chainId, urls: list[chainId] }));
}

function render(rows) {
	const sorted = [...rows].sort((a, b) => a.chainId - b.chainId);
	const count = sorted.reduce((n, r) => n + r.urls.length, 0);
	const lines = sorted.map(
		(r) => `    (${r.chainId}, &[${r.urls.map((u) => JSON.stringify(u)).join(', ')}]),`
	);
	return `//! @generated by \`scripts/gen-chain-rpcs.mjs\` from \`scripts/chain-rpcs.json\` — do not edit.
//!
//! ${count} public RPCs on ${sorted.length} networks, each answering \`eth_chainId\`
//! with its network's id when the list was made. Regenerate with
//! \`node scripts/gen-chain-rpcs.mjs\`.

/// \`(chain id, RPC URLs)\`, sorted by chain id — strictly, so a lookup can
/// binary-search and no network is listed twice. One network per line
/// (\`rustfmt::skip\`), so a refresh diffs by network.
#[rustfmt::skip]
pub(super) static TABLE: [(u32, &[&str]); ${sorted.length}] = [
${lines.join('\n')}
];
`;
}

if (process.argv.includes('--bake')) {
	await bake();
	process.exit(0);
}

const rows = readList();
const text = render(rows);

if (process.argv.includes('--check')) {
	let current = '';
	try {
		current = readFileSync(TARGET, 'utf8');
	} catch {
		// Missing counts as stale.
	}
	if (current !== text) {
		console.error('the RPC table differs from scripts/chain-rpcs.json — run `node scripts/gen-chain-rpcs.mjs`');
		process.exit(1);
	}
	const failures = [];
	await Promise.all(
		rows.map(async ({ chainId, urls }) => {
			const answers = await Promise.all(urls.map(async (url) => ({ url, ...(await chainIdOf(url)) })));
			for (const { url, id } of answers) {
				if (id !== null && id !== chainId) failures.push(`eip155-${chainId}: ${url} serves chain ${id}`);
				else if (id === null) console.warn(`eip155-${chainId}: ${url} did not answer`);
			}
			if (urls.length > 0 && answers.every((a) => a.id === null)) {
				failures.push(`eip155-${chainId}: no listed RPC answered`);
			}
		})
	);
	if (failures.length > 0) {
		console.error(failures.join('\n'));
		process.exit(1);
	}
	console.log(`RPC table in sync (${rows.length} networks), every answering URL serves its own chain`);
} else {
	writeFileSync(TARGET, text);
	console.log(`wrote ${TARGET}`);
}
