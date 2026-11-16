// Differential oracle for elume's ERC-7730 port: runs the reference
// implementation (@ethereum-sourcify/clear-signing 0.3.0) over every real
// test input in the registry clone and writes {kind, input, expected} lines.
// usage: node rust/tools/erc7730-oracle.mjs <reference package dir> <registry clone> <out.jsonl>
import fs from 'node:fs';
import path from 'node:path';

const [pkgDir, reg, outFile] = process.argv.slice(2);
const lib = await import(path.join(pkgDir, 'dist/index.js'));

const read = (p) => JSON.parse(fs.readFileSync(path.join(reg, p), 'utf8'));
const index = { calldataIndex: read('index.calldata.json'), typedDataIndex: read('index.eip712.json') };
const resolver = {
	index,
	fetchDescriptor: async (p) => read(p),
	fetchAttestation: async (p, attester) => {
		const f = path.join(reg, lib.attestationPathForDescriptor(p, attester));
		return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
	}
};

// Deterministic external data, mirrored in elume's test (clear_signing/tests.rs).
const hexDigit = (a) => parseInt(a.slice(-1), 16);
const provider = {
	resolveToken: async (chainId, a) =>
		hexDigit(a) < 12
			? { name: `Token ${a.slice(-4)}`, symbol: `T${a.slice(-4).toUpperCase()}`, decimals: parseInt(a.slice(-2), 16) % 19 }
			: null,
	resolveChainInfo: async (id) =>
		id < 100000 ? { name: `Chain ${id}`, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } } : null,
	resolveLocalName: async (a, types) =>
		a.endsWith('0') ? { name: `local-${a.slice(2, 6)}`, typeMatch: !types || types.length === 0 || types.includes('eoa') } : null,
	resolveEnsName: async (a) => (a.endsWith('1') ? { name: `${a.slice(2, 6)}.eth`, typeMatch: true } : null),
	resolveNftCollectionName: async (chainId, a) => ('2345'.includes(a.slice(-1)) ? { name: `Coll ${a.slice(-4)}` } : null),
	resolveBlockTimestamp: async (chainId, h) => ({ timestamp: Number(h % 2000000000n) })
};
const opts = { descriptorResolverOptions: { type: 'custom', resolver }, externalDataProvider: provider };

// Minimal RLP for signed transactions (legacy, 2930, 1559, 4844, 7702).
function rlp(bytes, i = 0) {
	const b = bytes[i];
	if (b < 0x80) return [bytes.slice(i, i + 1), i + 1];
	if (b < 0xb8) return [bytes.slice(i + 1, i + 1 + b - 0x80), i + 1 + b - 0x80];
	if (b < 0xc0) {
		const n = b - 0xb7, len = Number(BigInt('0x' + Buffer.from(bytes.slice(i + 1, i + 1 + n)).toString('hex')));
		return [bytes.slice(i + 1 + n, i + 1 + n + len), i + 1 + n + len];
	}
	let len, start;
	if (b < 0xf8) [len, start] = [b - 0xc0, i + 1];
	else {
		const n = b - 0xf7;
		len = Number(BigInt('0x' + Buffer.from(bytes.slice(i + 1, i + 1 + n)).toString('hex')));
		start = i + 1 + n;
	}
	const items = [];
	let j = start;
	while (j < start + len) {
		const [item, next] = rlp(bytes, j);
		items.push(item);
		j = next;
	}
	return [items, start + len];
}
const hex = (b) => '0x' + Buffer.from(b).toString('hex');
const big = (b) => (b.length ? BigInt(hex(b)) : 0n);
function parseRawTx(raw) {
	const bytes = Buffer.from(raw.slice(2), 'hex');
	if (bytes[0] >= 0xc0) {
		const [f] = rlp(bytes);
		const v = big(f[6]);
		const chainId = v >= 35n ? (v - 35n) / 2n : 1n;
		return { chainId: Number(chainId), to: hex(f[3]), value: big(f[4]), data: hex(f[5]) };
	}
	const [f] = rlp(bytes, 1);
	const type = bytes[0];
	const [toI, valueI, dataI] = type === 1 ? [4, 5, 6] : [5, 6, 7];
	return { chainId: Number(big(f[0])), to: hex(f[toI]), value: big(f[valueI]), data: hex(f[dataI]) };
}

const out = fs.createWriteStream(outFile);
const files = [];
(function walk(dir) {
	for (const e of fs.readdirSync(path.join(reg, dir), { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) walk(p);
		else if (p.endsWith('.tests.json')) files.push(p);
	}
})('registry');
let n = 0, skipped = 0;
for (const file of files) {
	let tests;
	try {
		tests = read(file).tests ?? [];
	} catch {
		continue;
	}
	for (const t of tests) {
		try {
			if (t.rawTx) {
				const tx = parseRawTx(t.rawTx);
				if (!tx.to || tx.to === '0x' || tx.data.length < 10) { skipped++; continue; }
				const from = typeof t.from === 'string' ? t.from : undefined;
				const input = { chainId: tx.chainId, to: tx.to, data: tx.data, value: tx.value.toString(), ...(from ? { from } : {}) };
				const expected = await lib.format({ ...input, value: tx.value }, opts);
				out.write(JSON.stringify({ kind: 'calldata', file, input, expected }) + '\n');
				n++;
			} else if (t.data) {
				const d = typeof t.data === 'string' ? JSON.parse(t.data) : t.data;
				const typed = { account: t.from ?? '0x0000000000000000000000000000000000000000', types: d.types, primaryType: d.primaryType, domain: d.domain, message: d.message };
				const expected = await lib.formatTypedData(typed, opts);
				out.write(JSON.stringify({ kind: 'typed', file, input: typed, expected }, (k, v) => (typeof v === 'bigint' ? v.toString() : v)) + '\n');
				n++;
			}
		} catch {
			skipped++;
		}
	}
}

// ERC-8176: every attestation in the registry, through the reference's policy.
const chainClient = { call: async () => '0x' + '00'.repeat(32) };
const sigs = [];
(function walk(dir) {
	for (const e of fs.readdirSync(path.join(reg, dir), { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) walk(p);
		else if (p.includes('/sigs/')) {
			const m = p.match(/^(.*)\/sigs\/(.*)\.eip155-1-(0x[0-9a-fA-F]{40})\.json$/);
			if (m) sigs.push({ descriptor: `${m[1]}/${m[2]}.json`, attester: m[3] });
		}
	}
})('registry');
for (const { descriptor, attester } of sigs) {
	if (!fs.existsSync(path.join(reg, descriptor))) continue;
	const deployments = read(descriptor).context;
	const dep = deployments?.contract?.deployments?.[0] ?? deployments?.eip712?.deployments?.[0];
	let result;
	try {
		const options = { type: 'custom', resolver, attestations: { trustedAttesters: [attester] } };
		// Resolve through the policy by a synthetic index entry for this very path.
		const r = { ...resolver, index: { calldataIndex: { [`eip155:${dep?.chainId}:${(dep?.address ?? '').toLowerCase()}`]: descriptor }, typedDataIndex: {} } };
		const res = await lib.resolveCalldataDescriptor(dep?.chainId ?? 1, dep?.address ?? '0x0000000000000000000000000000000000000000', { ...options, resolver: r }, chainClient);
		result = 'warning' in res ? { ok: false, code: res.warning.code } : { ok: true, hash: lib.computeDescriptorHash(res.descriptor) };
	} catch (e) {
		result = { ok: false, code: 'THROW', message: String(e) };
	}
	out.write(JSON.stringify({ kind: 'attest', input: { descriptor, attester }, expected: result }) + '\n');
}
out.end();
console.error(`cases ${n}, skipped ${skipped}, attestations ${sigs.length}`);
