#!/usr/bin/env node
/**
 * VELA-ACCOUNT-001: re-read the chain-side values of the account specification
 * from public RPCs. READ-ONLY: it sends only eth_chainId, eth_getCode,
 * eth_getStorageAt and eth_call; it never signs or sends a transaction.
 *
 *   node scripts/spec/verify-account-001-onchain.mjs [--json <path>] [--chains 1,100]
 *
 * Inputs: docs/spec/VELA-ACCOUNT-001/parameters.json (the contract set),
 * scripts/chain-rpcs.json (public RPCs per chain, tried in order), and the
 * names / testnet flags / default RPC of rust/crates/vela-core/src/app/
 * network_admin.rs BUILTIN_CHAINS (the default RPC is the last fallback).
 *
 * For every chain id in chain-rpcs.json it checks:
 *   a. eth_chainId of each RPC used equals the chain id;
 *   b. each contract's runtime code: keccak256 ("codehash") and byte length,
 *      or "absent" when the code is 0x;
 *   c. the P-256 verifier precompile at 0x…0100 (RIP-7212 / EIP-7951): a
 *      deterministic valid input (noble p256, fixed key and message, low-s)
 *      must return 32-byte 1, and the same input with one bit of s flipped
 *      must not; "present" only when both hold;
 *   d. every present contract has Ethereum's (chain 1) codehash.
 * On Ethereum and Gnosis it also reads the wiring: SafeL2.VERSION(),
 * Safe4337Module.SUPPORTED_ENTRYPOINT(), SafeWebAuthnSignerFactory.SINGLETON(),
 * keccak256(SafeProxyFactory.proxyCreationCode()); the configuration of three
 * real Vela Safes (owners, their P-256 keys in canonical order, threshold,
 * modules, fallback handler, guard, singleton; each signer proxy checked
 * against SafeWebAuthnSignerFactory.getSigner); and the legacy key registry.
 *
 * Exit status 1 when: Ethereum lacks any contract; any present contract's
 * codehash differs from Ethereum's; Ethereum's P-256 verifier is not present;
 * or a wiring read on Ethereum returns a value other than the expected one.
 * A contract or the precompile absent on some other chain is recorded, not an
 * error. Exit status 2 when Ethereum cannot be reached at all.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { keccak_256 } from '@noble/hashes/sha3.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PARAMS_PATH = resolve(ROOT, 'docs/spec/VELA-ACCOUNT-001/parameters.json');
const RPCS_PATH = resolve(ROOT, 'scripts/chain-rpcs.json');
const CHAINS_RS = resolve(ROOT, 'rust/crates/vela-core/src/app/network_admin.rs');
const SAFE_RS = resolve(ROOT, 'rust/crates/vela-core/src/safe.rs');

const TIMEOUT_MS = 10_000;
const ROUNDS = 3; // passes over a chain's RPC list before a read is given up
const CONCURRENCY = 8; // chains read at once

const P256_VERIFIER = '0x0000000000000000000000000000000000000100';
const SLOT_SINGLETON = '0x0';
const SLOT_FALLBACK_HANDLER = '0x6c9a6c4a39284e37ed1cf53d337577d14212a4870fb976a4366c693b939918d5';
const SLOT_GUARD = '0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8';
const SENTINEL = '0x0000000000000000000000000000000000000001';

/** Real Vela Safes whose configuration is read back (chain id, address, label). */
const SAFES = [
	{ chainId: 1, address: '0x88cCA0EeDbF2C4426110bbFc998F048689266894', label: 'Ethereum Vela Safe' },
	{ chainId: 100, address: '0x509eaA52ff83FCfa74148549EFb397B6B1dAe74a', label: 'Gnosis 3-key Safe' },
	{ chainId: 100, address: '0x19E5BF2278b2cB5E302f50a656b004D5333646BF', label: 'Gnosis 13-key Safe' }
];
const WIRING_CHAINS = [1, 100];

// ---------------------------------------------------------------- helpers

const enc = new TextEncoder();
const hexToBytes = (hex) => {
	const h = hex.startsWith('0x') ? hex.slice(2) : hex;
	if (h.length % 2) throw new Error(`odd-length hex: ${hex.slice(0, 20)}…`);
	const out = new Uint8Array(h.length / 2);
	for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16);
	return out;
};
const bytesToHex = (b) => '0x' + Buffer.from(b).toString('hex');
const keccakHex = (hex) => bytesToHex(keccak_256(hexToBytes(hex)));
const selector = (sig) => bytesToHex(keccak_256(enc.encode(sig)).slice(0, 4));
const pad32 = (hex) => (hex.startsWith('0x') ? hex.slice(2) : hex).toLowerCase().padStart(64, '0');
const word = (data, i) => data.slice(2 + 64 * i, 2 + 64 * (i + 1));
const wordBig = (data, i) => BigInt('0x' + word(data, i));
const wordAddr = (data, i) => '0x' + word(data, i).slice(24);
const lc = (a) => a.toLowerCase();

/** ABI-decode a dynamic `bytes` or `string` return value. */
function decodeDynamicBytes(data) {
	const off = Number(wordBig(data, 0)) / 32;
	const len = Number(wordBig(data, off));
	return '0x' + data.slice(2 + 64 * (off + 1), 2 + 64 * (off + 1) + 2 * len);
}
/** ABI-decode an `address[]` at word index `at` (its head word holds the offset). */
function decodeAddressArray(data, at = 0) {
	const off = Number(wordBig(data, at)) / 32;
	const n = Number(wordBig(data, off));
	return Array.from({ length: n }, (_, k) => wordAddr(data, off + 1 + k));
}

async function pool(items, n, fn) {
	const out = new Array(items.length);
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(n, items.length) }, async () => {
			while (next < items.length) {
				const i = next++;
				out[i] = await fn(items[i]);
			}
		})
	);
	return out;
}

// ---------------------------------------------------------------- inputs

const params = JSON.parse(readFileSync(PARAMS_PATH, 'utf8'));
const rpcList = JSON.parse(readFileSync(RPCS_PATH, 'utf8'));

/** BUILTIN_CHAINS order, display names, testnet flags and default RPCs. */
function readBuiltinChains() {
	const src = readFileSync(CHAINS_RS, 'utf8');
	const start = src.indexOf('pub const BUILTIN_CHAINS');
	const body = src.slice(start, src.indexOf('\n];', start));
	const chains = [];
	for (const block of body.split('NetBuiltinChain {').slice(1)) {
		const get = (k) => block.match(new RegExp(`\\b${k}:\\s*("([^"]*)"|[^,]+),`))?.[2] ?? block.match(new RegExp(`\\b${k}:\\s*([^,]+),`))?.[1];
		const chainId = Number(get('chain_id'));
		if (!Number.isFinite(chainId)) continue;
		chains.push({ chainId, name: get('display_name'), testnet: get('testnet') === 'true', defaultRpc: get('rpc_url') });
	}
	return chains;
}
let builtin = [];
try {
	builtin = readBuiltinChains();
} catch (e) {
	console.warn(`(could not read BUILTIN_CHAINS: ${e.message}; using chain ids only)`);
}
const builtinById = new Map(builtin.map((c) => [c.chainId, c]));
const rank = (id) => {
	const i = builtin.findIndex((c) => c.chainId === id);
	return i < 0 ? builtin.length + id : i;
};

const args = process.argv.slice(2);
const argVal = (flag) => {
	const i = args.indexOf(flag);
	return i >= 0 ? args[i + 1] : undefined;
};
const jsonPath = argVal('--json');
const onlyChains = argVal('--chains')?.split(',').map(Number);
const chainIds = Object.keys(rpcList)
	.map(Number)
	.filter((id) => !onlyChains || onlyChains.includes(id))
	.sort((a, b) => rank(a) - rank(b));

const CONTRACTS = Object.entries(params.contracts).map(([key, v]) => ({ key, address: v.address }));
const addr = Object.fromEntries(CONTRACTS.map((c) => [c.key, c.address]));

// ---------------------------------------------------------------- JSON-RPC

class RevertError extends Error {}

/** One chain's reader: tries its RPCs in order, checks eth_chainId once per RPC. */
function makeClient(chainId) {
	const urls = [...(rpcList[String(chainId)] ?? [])];
	const dflt = builtinById.get(chainId)?.defaultRpc;
	if (dflt && !urls.includes(dflt)) urls.push(dflt);
	const status = new Map(); // url -> 'ok' | 'wrong-chain:<id>' | 'dead'
	let preferred = null;
	let id = 0;

	async function post(url, method, p) {
		const ctl = new AbortController();
		const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
		try {
			const res = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params: p }),
				signal: ctl.signal
			});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const j = await res.json();
			if (j.error) {
				const m = `${j.error.code ?? ''} ${j.error.message ?? JSON.stringify(j.error)}`;
				if (method === 'eth_call' && (j.error.code === 3 || /revert/i.test(m))) throw new RevertError(m);
				throw new Error(m);
			}
			if (!('result' in j)) throw new Error('no result');
			return j.result;
		} finally {
			clearTimeout(t);
		}
	}

	async function ensureChain(url) {
		const s = status.get(url);
		if (s === 'ok') return true;
		if (s?.startsWith('wrong-chain')) return false;
		const got = Number(BigInt(await post(url, 'eth_chainId', [])));
		status.set(url, got === chainId ? 'ok' : `wrong-chain:${got}`);
		return got === chainId;
	}

	async function call(method, p) {
		let lastErr;
		for (let round = 0; round < ROUNDS; round++) {
			const order = preferred ? [preferred, ...urls.filter((u) => u !== preferred)] : urls;
			for (const url of order) {
				try {
					if (!(await ensureChain(url))) continue;
					const r = await post(url, method, p);
					preferred = url;
					return r;
				} catch (e) {
					if (e instanceof RevertError) throw e;
					lastErr = e;
					if (!status.has(url)) status.set(url, 'dead');
					if (preferred === url) preferred = null;
				}
			}
		}
		throw new Error(`all RPCs failed for ${method}: ${lastErr?.message ?? 'no RPC answered with this chain id'}`);
	}

	return {
		chainId,
		urls,
		status,
		get preferred() {
			return preferred;
		},
		call,
		ethCall: (to, data) => call('eth_call', [{ to, data }, 'latest']),
		getCode: (a) => call('eth_getCode', [a, 'latest']),
		getStorageAt: (a, slot) => call('eth_getStorageAt', [a, slot, 'latest'])
	};
}

// ---------------------------------------------------------------- P-256 vector

/** A deterministic, valid P256VERIFY input (hash ‖ r ‖ s ‖ x ‖ y) and a corrupted copy. */
function p256Vector() {
	const sk = sha256(enc.encode('VELA-ACCOUNT-001 P-256 verifier probe key'));
	const hash = sha256(enc.encode('VELA-ACCOUNT-001 P-256 verifier probe message'));
	const sig = p256.sign(hash, sk, { prehash: false, lowS: true }); // r ‖ s, 64 bytes
	const pub = p256.getPublicKey(sk, false); // 04 ‖ x ‖ y
	if (!p256.verify(sig, hash, pub, { prehash: false })) throw new Error('p256 self-check failed');
	const valid = new Uint8Array(160);
	valid.set(hash, 0);
	valid.set(sig, 32);
	valid.set(pub.slice(1), 96);
	const invalid = valid.slice();
	invalid[95] ^= 0x01; // lowest bit of s
	return { valid: bytesToHex(valid), invalid: bytesToHex(invalid) };
}
const P256_VECTOR = p256Vector();
const ONE = '0x' + '0'.repeat(63) + '1';

async function probeP256(client) {
	const run = async (data) => {
		try {
			return await client.ethCall(P256_VERIFIER, data);
		} catch (e) {
			if (e instanceof RevertError) return `revert: ${e.message}`;
			throw e;
		}
	};
	const validOut = await run(P256_VECTOR.valid);
	const invalidOut = await run(P256_VECTOR.invalid);
	return { present: lc(validOut) === ONE && lc(invalidOut) !== ONE, validOut, invalidOut };
}

// ---------------------------------------------------------------- per chain

async function readChain(chainId) {
	const client = makeClient(chainId);
	const meta = builtinById.get(chainId) ?? {};
	const out = { chainId, name: meta.name ?? null, testnet: meta.testnet ?? null, reachable: false, contracts: {}, p256: null, errors: [] };
	try {
		await client.call('eth_chainId', []);
		out.reachable = true;
	} catch (e) {
		out.errors.push(`unreachable: ${e.message}`);
		out.rpcStatus = Object.fromEntries(client.status);
		return { out, client };
	}
	for (const c of CONTRACTS) {
		try {
			const code = await client.getCode(c.address);
			out.contracts[c.key] =
				code === '0x' || code === '0x0' ? { present: false } : { present: true, codehash: keccakHex(code), bytes: (code.length - 2) / 2 };
		} catch (e) {
			out.contracts[c.key] = { present: null, error: e.message };
			out.errors.push(`${c.key}: ${e.message}`);
		}
	}
	try {
		out.p256 = await probeP256(client);
	} catch (e) {
		out.p256 = { present: null, error: e.message };
		out.errors.push(`p256: ${e.message}`);
	}
	out.rpcUsed = client.preferred;
	out.rpcStatus = Object.fromEntries(client.status);
	return { out, client };
}

// ---------------------------------------------------------------- wiring

async function tryCall(client, to, data) {
	try {
		return { ok: true, data: await client.ethCall(to, data) };
	} catch (e) {
		return { ok: false, error: e.message, revert: e instanceof RevertError };
	}
}

function expectedProxyCreationKeccak() {
	if (params.proxyCreationCodeKeccak) return { value: lc(params.proxyCreationCodeKeccak), source: 'parameters.json proxyCreationCodeKeccak' };
	try {
		const src = readFileSync(SAFE_RS, 'utf8');
		const hex = src.match(/pub const PROXY_CREATION_CODE: &str = "([0-9a-fA-F]+)"/)?.[1];
		if (hex) return { value: keccakHex(hex), source: 'keccak256(PROXY_CREATION_CODE) in rust/crates/vela-core/src/safe.rs' };
	} catch {}
	return { value: null, source: 'none (printed only)' };
}

async function readWiring(client) {
	const w = {};
	const check = (name, actual, expected, note) => {
		w[name] = { actual, expected, ok: expected == null ? null : lc(String(actual)) === lc(String(expected)), ...(note ? { note } : {}) };
	};

	let r = await tryCall(client, addr.SafeL2, selector('VERSION()'));
	check('SafeL2.VERSION()', r.ok ? Buffer.from(hexToBytes(decodeDynamicBytes(r.data))).toString('utf8') : `error: ${r.error}`, params.safeVersion ?? '1.4.1');

	r = await tryCall(client, addr.Safe4337Module, selector('SUPPORTED_ENTRYPOINT()'));
	check('Safe4337Module.SUPPORTED_ENTRYPOINT()', r.ok ? wordAddr(r.data, 0) : `error: ${r.error}`, addr.EntryPoint);

	r = await tryCall(client, addr.SafeWebAuthnSignerFactory, selector('SINGLETON()'));
	if (r.ok && r.data.length >= 66) check('SafeWebAuthnSignerFactory.SINGLETON()', wordAddr(r.data, 0), addr.SafeWebAuthnSignerSingleton);
	else w['SafeWebAuthnSignerFactory.SINGLETON()'] = { skipped: true, note: `getter not available (${r.ok ? `returned ${r.data}` : r.error})`, ok: null };

	r = await tryCall(client, addr.SafeProxyFactory, selector('proxyCreationCode()'));
	const exp = expectedProxyCreationKeccak();
	check(
		'keccak256(SafeProxyFactory.proxyCreationCode())',
		r.ok ? keccakHex(decodeDynamicBytes(r.data)) : `error: ${r.error}`,
		exp.value,
		`expected from ${exp.source}`
	);
	return w;
}

// ---------------------------------------------------------------- Safes

async function readSafe(client, safe) {
	const s = { chainId: safe.chainId, address: safe.address, label: safe.label };
	const call = async (sig, args = '') => {
		const r = await tryCall(client, safe.address, selector(sig) + args);
		if (!r.ok) throw new Error(`${sig}: ${r.error}`);
		return r.data;
	};
	try {
		const code = await client.getCode(safe.address);
		s.deployed = code !== '0x';
		if (!s.deployed) return s;
		s.proxyCodehash = keccakHex(code);
		s.version = Buffer.from(hexToBytes(decodeDynamicBytes(await call('VERSION()')))).toString('utf8');
		s.owners = decodeAddressArray(await call('getOwners()'));
		s.threshold = Number(wordBig(await call('getThreshold()'), 0));
		s.nonce = Number(wordBig(await call('nonce()'), 0));
		const mods = await call('getModulesPaginated(address,uint256)', pad32(SENTINEL) + pad32('0xa'));
		s.modules = decodeAddressArray(mods, 0);
		s.modulesNext = wordAddr(mods, 1);
		s.singleton = '0x' + pad32(await client.getStorageAt(safe.address, SLOT_SINGLETON)).slice(24);
		s.fallbackHandler = '0x' + pad32(await client.getStorageAt(safe.address, SLOT_FALLBACK_HANDLER)).slice(24);
		s.guard = '0x' + pad32(await client.getStorageAt(safe.address, SLOT_GUARD)).slice(24);
		s.keys = [];
		for (const owner of s.owners) {
			const shared = lc(owner) === lc(addr.SafeWebAuthnSharedSigner);
			const r = shared
				? await tryCall(client, owner, selector('getConfiguration(address)') + pad32(safe.address))
				: await tryCall(client, owner, selector('getConfiguration()'));
			const k = { owner, kind: shared ? 'shared-signer' : 'signer-proxy' };
			if (!shared) {
				const oc = await client.getCode(owner);
				k.ownerCodehash = oc === '0x' ? null : keccakHex(oc);
			}
			if (!r.ok || r.data.length < 2 + 64 * 3) {
				k.error = r.ok ? `short return ${r.data}` : r.error;
			} else {
				const x = wordBig(r.data, 0);
				const y = wordBig(r.data, 1);
				const v = wordBig(r.data, 2);
				k.x = '0x' + x.toString(16).padStart(64, '0');
				k.y = '0x' + y.toString(16).padStart(64, '0');
				k.verifiers = '0x' + v.toString(16).padStart(44, '0');
				k.verifiersPrecompile = '0x' + (v >> 160n).toString(16).padStart(4, '0');
				k.verifiersFallback = '0x' + (v & ((1n << 160n) - 1n)).toString(16).padStart(40, '0');
				k.uncompressed = '0x04' + k.x.slice(2) + k.y.slice(2);
				k.configured = !(x === 0n && y === 0n);
				if (!shared) {
					// The factory's own CREATE2 view: this key's proxy is the owner.
					const g = await tryCall(client, addr.SafeWebAuthnSignerFactory, selector('getSigner(uint256,uint256,uint176)') + word(r.data, 0) + word(r.data, 1) + word(r.data, 2));
					k.factoryGetSigner = g.ok ? wordAddr(g.data, 0) : `error: ${g.error}`;
					k.factoryGetSignerMatches = g.ok ? lc(wordAddr(g.data, 0)) === lc(owner) : null;
				}
			}
			s.keys.push(k);
		}
		const sharedKeys = s.keys.filter((k) => k.kind === 'shared-signer' && k.uncompressed);
		const proxyKeys = s.keys
			.filter((k) => k.kind === 'signer-proxy' && k.uncompressed)
			.sort((a, b) => (a.uncompressed < b.uncompressed ? -1 : a.uncompressed > b.uncompressed ? 1 : 0));
		s.canonicalKeys = [...sharedKeys, ...proxyKeys].map((k) => k.uncompressed);
	} catch (e) {
		s.error = e.message;
	}
	return s;
}

// ---------------------------------------------------------------- main

const results = { spec: params.spec, readAt: new Date().toISOString(), p256Vector: P256_VECTOR, chains: [], wiring: {}, safes: [], legacyRegistry: null, failures: [] };
const clients = new Map();

const chainResults = await pool(chainIds, CONCURRENCY, async (id) => {
	const { out, client } = await readChain(id);
	clients.set(id, client);
	return out;
});
results.chains = chainResults;

const eth = chainResults.find((c) => c.chainId === 1);
if (!eth?.reachable) {
	console.error('Ethereum (chain 1) is unreachable on every RPC; nothing to compare against.');
	if (jsonPath) writeFileSync(jsonPath, JSON.stringify(results, null, '\t') + '\n');
	process.exit(2);
}

// d. consistency against Ethereum
const ethHash = Object.fromEntries(CONTRACTS.map((c) => [c.key, eth.contracts[c.key]?.codehash ?? null]));
for (const c of CONTRACTS) if (!eth.contracts[c.key]?.present) results.failures.push(`Ethereum lacks ${c.key} (${c.address})`);
if (!eth.p256?.present) results.failures.push('Ethereum P-256 verifier at 0x…0100 is not present');
for (const ch of chainResults) {
	ch.mismatches = [];
	for (const c of CONTRACTS) {
		const r = ch.contracts[c.key];
		if (r?.present && ethHash[c.key] && r.codehash !== ethHash[c.key]) {
			ch.mismatches.push(c.key);
			results.failures.push(`chain ${ch.chainId}: ${c.key} codehash ${r.codehash} ≠ Ethereum ${ethHash[c.key]}`);
		}
	}
}

// e. wiring
for (const id of WIRING_CHAINS) {
	const client = clients.get(id);
	if (!client || !chainResults.find((c) => c.chainId === id)?.reachable) continue;
	results.wiring[id] = await readWiring(client);
	if (id === 1)
		for (const [k, v] of Object.entries(results.wiring[id]))
			if (v.ok === false) results.failures.push(`Ethereum wiring ${k}: got ${v.actual}, expected ${v.expected}`);
}

// f. real Safes
for (const safe of SAFES) {
	const client = clients.get(safe.chainId);
	if (!client) continue;
	results.safes.push(await readSafe(client, safe));
}

// g. legacy registry
if (params.legacyRegistry) {
	const lr = params.legacyRegistry;
	const reg = { ...lr };
	for (const id of [lr.chainId, 1]) {
		const client = clients.get(id);
		if (!client) continue;
		try {
			const code = await client.getCode(lr.address);
			reg[`chain${id}`] = code === '0x' ? { present: false } : { present: true, codehash: keccakHex(code), bytes: (code.length - 2) / 2 };
		} catch (e) {
			reg[`chain${id}`] = { present: null, error: e.message };
		}
	}
	results.legacyRegistry = reg;
}

// ---------------------------------------------------------------- report

const short = (k) => k.replace('SafeWebAuthn', 'WA').replace('Safe', '');
console.log(`VELA-ACCOUNT-001 on-chain check (read-only), ${results.readAt}\n`);
console.log('Contract codehashes on Ethereum:');
for (const c of CONTRACTS) {
	const r = eth.contracts[c.key];
	console.log(`  ${c.key.padEnd(28)} ${c.address}  ${r?.present ? `${r.codehash}  ${r.bytes} B` : 'ABSENT'}`);
}
console.log(`\nP-256 probe input: ${P256_VECTOR.valid}\n`);
console.log('Per chain:');
for (const ch of chainResults) {
	const label = `${String(ch.chainId).padStart(8)} ${(ch.name ?? '?').padEnd(18)}${ch.testnet ? ' (test)' : '       '}`;
	if (!ch.reachable) {
		console.log(`${label}  UNREACHABLE`);
		continue;
	}
	const absent = CONTRACTS.filter((c) => ch.contracts[c.key]?.present === false).map((c) => short(c.key));
	const unknown = CONTRACTS.filter((c) => ch.contracts[c.key]?.present == null).map((c) => short(c.key));
	const p = ch.p256?.present === true ? 'p256 yes' : ch.p256?.present === false ? `p256 NO (valid→${ch.p256.validOut.slice(0, 12)})` : 'p256 ?';
	const contracts = absent.length || unknown.length ? `absent: ${absent.join(',') || '-'}${unknown.length ? ` unknown: ${unknown.join(',')}` : ''}` : 'all contracts';
	console.log(`${label}  ${contracts}; ${p}${ch.mismatches.length ? `; CODEHASH MISMATCH: ${ch.mismatches.join(',')}` : ''}`);
}
for (const [id, w] of Object.entries(results.wiring)) {
	console.log(`\nWiring on chain ${id}:`);
	for (const [k, v] of Object.entries(w))
		console.log(`  ${k}: ${v.skipped ? `skipped — ${v.note}` : `${v.actual}${v.expected != null ? (v.ok ? '  ✓' : `  ✗ expected ${v.expected}`) : ''}`}${v.note && !v.skipped ? `  (${v.note})` : ''}`);
}
for (const s of results.safes) {
	console.log(`\n${s.label} ${s.address} (chain ${s.chainId})`);
	if (s.error) console.log(`  error: ${s.error}`);
	if (s.deployed === false) console.log('  not deployed');
	if (!s.owners) continue;
	console.log(`  version ${s.version}, threshold ${s.threshold} of ${s.owners.length}, nonce ${s.nonce}`);
	console.log(`  singleton ${s.singleton}\n  fallback  ${s.fallbackHandler}\n  guard     ${s.guard}\n  modules   ${s.modules.join(', ') || '(none)'}`);
	for (const k of s.keys)
		console.log(
			`  owner ${k.owner} [${k.kind}] ${k.error ? `error: ${k.error}` : `x=${k.x} y=${k.y} verifiers=${k.verifiers}`}` +
				(k.factoryGetSignerMatches === undefined ? '' : k.factoryGetSignerMatches ? ' (factory.getSigner ✓)' : ` (factory.getSigner → ${k.factoryGetSigner} ✗)`)
		);
	console.log('  canonical key order:');
	s.canonicalKeys.forEach((k, i) => console.log(`    ${i}: ${k}`));
}
if (results.legacyRegistry) {
	const lr = results.legacyRegistry;
	console.log(`\nLegacy registry ${lr.name} ${lr.address}:`);
	for (const id of [lr.chainId, 1]) {
		const r = lr[`chain${id}`];
		console.log(`  chain ${id}: ${r?.present ? `${r.codehash}  ${r.bytes} B` : r?.present === false ? 'no code' : `unknown (${r?.error})`}`);
	}
}

console.log(results.failures.length ? `\nFAIL (${results.failures.length}):\n  ${results.failures.join('\n  ')}` : '\nOK');
if (jsonPath) {
	writeFileSync(jsonPath, JSON.stringify(results, null, '\t') + '\n');
	console.log(`JSON written to ${jsonPath}`);
}
process.exit(results.failures.length ? 1 : 0);
