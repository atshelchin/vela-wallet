// Differential fuzzing of elume_core::calldata against viem and ethers.
//
// Generates random parameter types and values (seeded, so runs reproduce),
// encodes them with both libraries, and writes one JSON line per case:
//
//   canonical: both encoders produced the same bytes; elume must decode
//              them cleanly to the same values.
//   mutated:   those bytes damaged (flipped bytes, rewritten offsets and
//              lengths, truncation, appended or inserted words), with how
//              each library decodes them; elume's verdicts are compared in
//              `cargo test -p elume-core abi_fuzz -- --ignored`.
//
// usage: node fuzz.mjs <seed> <cases> <out.jsonl>
import fs from 'node:fs';
import { AbiCoder } from 'ethers';
import { decodeAbiParameters, encodeAbiParameters } from 'viem';

const [seedArg = '1', countArg = '1000', outFile = 'cases.jsonl'] = process.argv.slice(2);

// --- Seeded randomness (mulberry32) -----------------------------------------
let state = Number(seedArg) >>> 0;
const rand = () => {
	state = (state + 0x6d2b79f5) >>> 0;
	let t = state;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (n) => Math.floor(rand() * n);
const pick = (xs) => xs[int(xs.length)];
const hexBytes = (n) => Array.from({ length: n }, () => int(256).toString(16).padStart(2, '0')).join('');
const bigBelow = (bits) => {
	let n = 0n;
	for (let i = 0; i < bits; i += 8) n = (n << 8n) | BigInt(int(256));
	return n & ((1n << BigInt(bits)) - 1n);
};

// --- Types --------------------------------------------------------------------
function type(depth = 0) {
	const r = rand();
	if (depth < 3 && r < 0.12) return { t: 'array', elem: type(depth + 1), size: null };
	if (depth < 3 && r < 0.2) return { t: 'array', elem: type(depth + 1), size: 1 + int(3) };
	if (depth < 3 && r < 0.3) {
		return { t: 'tuple', comps: Array.from({ length: 1 + int(4) }, () => type(depth + 1)) };
	}
	return pick([
		{ t: 'address' },
		{ t: 'bool' },
		{ t: 'uint', bits: pick([8, 16, 24, 32, 64, 96, 128, 160, 248, 256]) },
		{ t: 'int', bits: pick([8, 16, 32, 64, 128, 256]) },
		{ t: 'fixedbytes', n: pick([1, 2, 4, 8, 20, 31, 32]) },
		{ t: 'bytes' },
		{ t: 'bytes' },
		{ t: 'string' },
		{ t: 'string' }
	]);
}

function canonical(node) {
	switch (node.t) {
		case 'uint':
		case 'int':
			return `${node.t}${node.bits}`;
		case 'fixedbytes':
			return `bytes${node.n}`;
		case 'array':
			return `${canonical(node.elem)}[${node.size ?? ''}]`;
		case 'tuple':
			return `(${node.comps.map(canonical).join(',')})`;
		default:
			return node.t;
	}
}

function viemParam(node) {
	let suffix = '';
	while (node.t === 'array') {
		suffix = `[${node.size ?? ''}]${suffix}`;
		node = node.elem;
	}
	return node.t === 'tuple'
		? { type: `tuple${suffix}`, components: node.comps.map(viemParam) }
		: { type: `${canonical(node)}${suffix}` };
}

// --- Values -------------------------------------------------------------------
const STRINGS = ['', 'hello', 'ünïcødé', '日本語', '😀 emoji', 'approve‮lla', 'zero​width', 'a'.repeat(33)];

function value(node) {
	switch (node.t) {
		case 'address':
			return `0x${hexBytes(20)}`;
		case 'bool':
			return rand() < 0.5;
		case 'uint':
			return pick([0n, 1n, (1n << BigInt(node.bits)) - 1n, bigBelow(node.bits), bigBelow(node.bits)]);
		case 'int': {
			const half = 1n << BigInt(node.bits - 1);
			return pick([0n, -1n, -half, half - 1n, bigBelow(node.bits - 1), -bigBelow(node.bits - 1)]);
		}
		case 'fixedbytes':
			return `0x${hexBytes(node.n)}`;
		case 'bytes':
			return `0x${hexBytes(pick([0, 1, 4, 31, 32, 33, 64, 100]))}`;
		case 'string':
			return rand() < 0.6
				? pick(STRINGS)
				: Array.from({ length: int(70) }, () => String.fromCharCode(32 + int(95))).join('');
		case 'array':
			return Array.from({ length: node.size ?? int(4) }, () => value(node.elem));
		case 'tuple':
			return node.comps.map(value);
	}
}

/** The form elume's test compares against: addresses and bytes lowercase hex, numbers decimal. */
function normalize(node, v) {
	switch (node.t) {
		case 'address':
		case 'fixedbytes':
		case 'bytes':
			return String(v).toLowerCase();
		case 'uint':
		case 'int':
			return BigInt(v).toString();
		case 'bool':
		case 'string':
			return v;
		case 'array':
			return Array.from(v, (x) => normalize(node.elem, x));
		case 'tuple':
			return node.comps.map((c, i) => normalize(c, v[i]));
	}
}

// --- Mutations -----------------------------------------------------------------
function mutate(hex) {
	let b = Buffer.from(hex.slice(2), 'hex');
	const words = Math.floor(b.length / 32);
	const word = () => int(Math.max(words, 1)) * 32;
	const setWord = (at, w) => {
		if (at + 32 <= b.length) Buffer.from(w, 'hex').copy(b, at);
	};
	const kind = int(8);
	switch (kind) {
		case 0: // one byte
			if (b.length) b[int(b.length)] = int(256);
			break;
		case 1: // a small number: offsets and lengths that point elsewhere
			setWord(word(), int(0x240).toString(16).padStart(64, '0'));
			break;
		case 2: // a huge number
			setWord(word(), pick(['8'.padEnd(64, '0'), 'f'.repeat(64), '1'.padStart(48, '0').padEnd(64, '0')]));
			break;
		case 3: {
			// copy one word over another
			const from = word();
			setWord(word(), b.subarray(from, from + 32).toString('hex'));
			break;
		}
		case 4: // truncate
			b = b.subarray(0, int(b.length + 1));
			break;
		case 5: // append
			b = Buffer.concat([b, Buffer.from(hexBytes(1 + int(40)), 'hex')]);
			break;
		case 6: {
			// insert a word
			const at = word();
			b = Buffer.concat([b.subarray(0, at), Buffer.from(hexBytes(32), 'hex'), b.subarray(at)]);
			break;
		}
		case 7: // dirty the high bytes of a word
			if (words) b[word() + int(12)] = 1 + int(255);
			break;
	}
	return { hex: `0x${b.toString('hex')}`, kind };
}

// --- Decoding with both libraries ---------------------------------------------
const coder = AbiCoder.defaultAbiCoder();
const plain = (v) =>
	typeof v === 'object' && v !== null && typeof v.toArray === 'function' ? Array.from(v.toArray(), plain) : v;

function viemDecode(nodes, data) {
	try {
		const values = decodeAbiParameters(nodes.map(viemParam), data);
		return { ok: nodes.map((n, i) => normalize(n, values[i])) };
	} catch (e) {
		return { error: String(e.shortMessage ?? e.message).split('\n')[0] };
	}
}

function ethersDecode(nodes, data) {
	try {
		const values = plain(coder.decode(nodes.map(canonical), data));
		return { ok: nodes.map((n, i) => normalize(n, values[i])) };
	} catch (e) {
		return { error: String(e.shortMessage ?? e.message).split('\n')[0] };
	}
}

// --- Run ----------------------------------------------------------------------
const out = fs.createWriteStream(outFile);
const stats = { canonical: 0, mutated: 0, encodersDisagree: 0, decodersDisagree: 0 };
for (let i = 0; i < Number(countArg); i++) {
	const nodes = Array.from({ length: int(5) }, () => type());
	const values = nodes.map(value);
	const types = nodes.map(canonical);
	let viemHex, ethersHex;
	try {
		viemHex = encodeAbiParameters(nodes.map(viemParam), values);
		ethersHex = coder.encode(types, values);
	} catch (e) {
		console.error('encode failed', types, String(e.message).split('\n')[0]);
		continue;
	}
	if (viemHex !== ethersHex) {
		stats.encodersDisagree++;
		out.write(JSON.stringify({ kind: 'encoders-disagree', types, viem: viemHex, ethers: ethersHex }) + '\n');
		continue;
	}
	const expected = nodes.map((n, i) => normalize(n, values[i]));
	const [v, e] = [viemDecode(nodes, viemHex), ethersDecode(nodes, viemHex)];
	if (JSON.stringify(v.ok) !== JSON.stringify(expected) || JSON.stringify(e.ok) !== JSON.stringify(expected)) {
		stats.decodersDisagree++;
		console.error('round trip differs', types, v, e);
		continue;
	}
	out.write(JSON.stringify({ kind: 'canonical', types, data: viemHex, expected }) + '\n');
	stats.canonical++;
	for (let m = 0; m < 3; m++) {
		const { hex, kind } = mutate(viemHex);
		if (hex === viemHex) continue;
		out.write(
			JSON.stringify({
				kind: 'mutated',
				mutation: kind,
				types,
				data: hex,
				viem: viemDecode(nodes, hex),
				ethers: ethersDecode(nodes, hex)
			}) + '\n'
		);
		stats.mutated++;
	}
}
out.end();
console.error(JSON.stringify(stats));
