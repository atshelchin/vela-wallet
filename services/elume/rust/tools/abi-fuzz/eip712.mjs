// Differential fuzzing of elume_core::eip712 against ethers and viem.
//
// Generates random typed data (seeded, so runs reproduce): random struct
// types (nested structs, fixed and dynamic arrays, every atomic type), random
// domains, values in the forms wallets send (decimal and hex strings, small
// JSON numbers), and damaged variants (out of range, wrong lengths, missing
// fields). Each case is hashed by both libraries; one JSON line per case:
//
//   agreed:        both libraries hash it to the same digest; elume must too.
//   refused:       both libraries refuse it; elume must refuse it.
//   libs-disagree: one refuses, or their digests differ; elume must refuse
//                  or match one of them.
//
// usage: node eip712.mjs <seed> <cases> <out.jsonl>
import fs from 'node:fs';
import { TypedDataEncoder } from 'ethers';
import { domainSeparator, hashTypedData } from 'viem';

const [seedArg = '1', countArg = '1000', outFile = 'eip712.jsonl'] = process.argv.slice(2);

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
const hexBytes = (n) =>
	'0x' +
	Array.from({ length: n }, () =>
		int(256)
			.toString(16)
			.padStart(2, '0')
	).join('');
const bigBelow = (bits) => {
	let n = 0n;
	for (let i = 0; i < bits; i += 8) n = (n << 8n) | BigInt(int(256));
	return n & ((1n << BigInt(bits)) - 1n);
};
const address = () => hexBytes(20);

// --- Types --------------------------------------------------------------------
const ATOMIC = () => {
	const r = int(7);
	if (r === 0) return `uint${8 * (1 + int(32))}`;
	if (r === 1) return `int${8 * (1 + int(32))}`;
	if (r === 2) return `bytes${1 + int(32)}`;
	return pick(['address', 'bool', 'string', 'bytes', 'uint256']);
};

/** Random struct types; struct k may reference only structs after it (no cycles). */
function structs() {
	const n = 1 + int(3);
	const names = Array.from({ length: n }, (_, i) => (i === 0 ? 'Main' : `S${i}`));
	const types = {};
	for (let k = n - 1; k >= 0; k--) {
		const fields = [];
		const count = 1 + int(5);
		for (let f = 0; f < count; f++) {
			let ty = k + 1 < n && rand() < 0.3 ? names[k + 1 + int(n - k - 1)] : ATOMIC();
			const r = rand();
			if (r < 0.15) ty += '[]';
			else if (r < 0.25) ty += `[${1 + int(3)}]`;
			if (rand() < 0.05) ty += '[]';
			fields.push({ name: `f${f}`, type: ty });
		}
		types[names[k]] = fields;
	}
	// Only types reachable from Main (ethers refuses unused types).
	const reach = new Set();
	const visit = (t) => {
		if (reach.has(t)) return;
		reach.add(t);
		for (const f of types[t]) {
			const b = f.type.replace(/(\[\d*\])+$/, '');
			if (types[b]) visit(b);
		}
	};
	visit('Main');
	return Object.fromEntries(Object.entries(types).filter(([t]) => reach.has(t)));
}

function value(ty, types) {
	const arr = ty.match(/^(.*)\[(\d*)\]$/);
	if (arr) {
		const n = arr[2] === '' ? int(3) : Number(arr[2]);
		return Array.from({ length: n }, () => value(arr[1], types));
	}
	if (types[ty]) return Object.fromEntries(types[ty].map((f) => [f.name, value(f.type, types)]));
	if (ty === 'address') return address();
	if (ty === 'bool') return rand() < 0.5;
	if (ty === 'string') return pick(['', 'hello', 'Ünïcødé ✓', 'a'.repeat(int(80)), '0x1234']);
	if (ty === 'bytes') return hexBytes(int(70));
	let m = ty.match(/^bytes(\d+)$/);
	if (m) return hexBytes(Number(m[1]));
	m = ty.match(/^(u?)int(\d+)$/);
	if (m) {
		const bits = Number(m[2]);
		let n = m[1] ? bigBelow(int(bits) + 1) : bigBelow(int(bits - 1) + 1) * (rand() < 0.4 ? -1n : 1n);
		if (rand() < 0.1) n = m[1] ? (1n << BigInt(bits)) - 1n : -(1n << BigInt(bits - 1));
		const r = rand();
		if (r < 0.2 && n >= -(2n ** 31n) && n < 2n ** 31n) return Number(n);
		if (r < 0.5 && n >= 0n) return '0x' + n.toString(16);
		return n.toString();
	}
	throw new Error(`no value for ${ty}`);
}

function domain() {
	const d = {};
	if (rand() < 0.8) d.name = pick(['Permit2', 'USD Coin', 'Seaport', '']);
	if (rand() < 0.6) d.version = pick(['1', '2', '1.6']);
	if (rand() < 0.8) d.chainId = pick([1, 10, 8453, 42161, '0x89']);
	if (rand() < 0.8) d.verifyingContract = address();
	if (rand() < 0.2) d.salt = hexBytes(32);
	return d;
}

/** One damage that conforming encoders should refuse. */
function damage(typed) {
	const leaves = [];
	const walk = (ty, v, set) => {
		const arr = ty.match(/^(.*)\[(\d*)\]$/);
		if (arr) {
			leaves.push({ ty, v, set, array: arr });
			v.forEach((x, i) => walk(arr[1], x, (y) => (v[i] = y)));
			return;
		}
		if (typed.types[ty]) {
			for (const f of typed.types[ty]) {
				leaves.push({ missing: () => delete v[f.name] });
				walk(f.type, v[f.name], (y) => (v[f.name] = y));
			}
			return;
		}
		leaves.push({ ty, v, set });
	};
	walk('Main', typed.message, () => {});
	const l = pick(leaves);
	if (l.missing) return l.missing();
	if (l.array) {
		if (l.array[2] !== '') l.set([...l.v, ...l.v.slice(0, 1), value(l.array[1], typed.types)]);
		return;
	}
	let m = l.ty.match(/^(u?)int(\d+)$/);
	if (m) return l.set(m[1] ? (1n << BigInt(m[2])).toString() : (-(1n << BigInt(m[2] - 1)) - 1n).toString());
	m = l.ty.match(/^bytes(\d+)$/);
	if (m) return l.set(hexBytes(Number(m[1]) + 1));
	if (l.ty === 'address') return l.set(hexBytes(19));
	if (l.ty === 'bool') return l.set('maybe');
}

const out = fs.createWriteStream(outFile);
const tally = { agreed: 0, refused: 0, 'libs-disagree': 0 };
for (let i = 0; i < Number(countArg); i++) {
	const types = structs();
	const typed = { types, primaryType: 'Main', domain: domain(), message: value('Main', types) };
	if (rand() < 0.35) damage(typed);
	const attempt = (f) => {
		try {
			return f();
		} catch {
			return null;
		}
	};
	const plain = JSON.parse(JSON.stringify(typed));
	const ethersDigest = attempt(() => TypedDataEncoder.hash(plain.domain, plain.types, plain.message));
	const viemDigest = attempt(() =>
		hashTypedData({ domain: plain.domain, types: plain.types, primaryType: 'Main', message: plain.message })
	);
	const separator = attempt(() => TypedDataEncoder.hashDomain(plain.domain));
	const viemSeparator = attempt(() => domainSeparator({ domain: plain.domain }));
	let kind;
	if (ethersDigest && viemDigest && ethersDigest === viemDigest && separator === viemSeparator) kind = 'agreed';
	else if (!ethersDigest && !viemDigest) kind = 'refused';
	else kind = 'libs-disagree';
	tally[kind]++;
	// The domain type declared, as wallets need it (MetaMask signs an empty
	// domain without one; elume refuses that case).
	const forElume = JSON.parse(JSON.stringify(plain));
	{
		forElume.types = {
			EIP712Domain: ['name', 'version', 'chainId', 'verifyingContract', 'salt']
				.filter((k) => k in plain.domain)
				.map((k) => ({
					name: k,
					type: { name: 'string', version: 'string', chainId: 'uint256', verifyingContract: 'address', salt: 'bytes32' }[k]
				})),
			...forElume.types
		};
	}
	out.write(
		JSON.stringify({
			kind,
			typed: forElume,
			digest: kind === 'agreed' ? ethersDigest : undefined,
			domainSeparator: kind === 'agreed' ? separator : undefined,
			digests: kind === 'libs-disagree' ? [ethersDigest, viemDigest].filter(Boolean) : undefined
		}) + '\n'
	);
}
out.end();
process.stderr.write(`${countArg} cases: ${JSON.stringify(tally)}\n`);
