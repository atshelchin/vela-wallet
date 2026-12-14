#!/usr/bin/env node
// Copies the logos the recorded showcase cases and the network picker show
// into this site's static files, so a case page (and the picker's built-in
// networks) asks no third party for an image: nothing leaves the browser
// before the user presses Inspect.
//
//   NODE_USE_ENV_PROXY=1 node scripts/showcase-logos.mjs
//
// Reads src/lib/ui/showcase/snapshots/*.json: each report's chain (its
// "Chain ID" fact, as identity/logos.svelte.ts reads it) and every token
// address the report names (an object with `address` and `symbol` or
// `decimals`, and every `token` address field). Adds the built-in networks of
// src/lib/ui/report/network.ts (NETWORKS). Builds each URL exactly as
// src/lib/hosts.ts does (the token address EIP-55 checksummed, as the live
// page asks), downloads each once, and keeps only real images: the service
// answers a logo it does not have with an HTML page (status 200), which is
// left out (the format is read from the bytes: some "PNG"s are WebP). Writes
//   static/showcase/logos/chains/eip155-<id>.<png|webp|…>
//   static/showcase/logos/tokens/eip155-<id>/<address, lowercase>.<png|webp|…>
//   src/lib/ui/identity/static-logos.json  { chains: { id: path }, tokens: { "id:address": path } }
// Files no longer named are removed from those two folders.
import fs from 'node:fs';
import path from 'node:path';
import { chainLogoUrl, tokenLogoUrl } from '../src/lib/hosts.ts';
import { checksum } from '../src/lib/format/keccak.ts';

const root = path.resolve(import.meta.dirname, '..');
const SNAPSHOTS = path.join(root, 'src/lib/ui/showcase/snapshots');
const OUT = path.join(root, 'static/showcase/logos');
const MANIFEST = path.join(root, 'src/lib/ui/identity/static-logos.json');
const PUBLIC = '/showcase/logos';
const HEX = /^0x[0-9a-fA-F]{40}$/;

/** The report's chain id, from its facts (as `chainIdOfFacts`). */
const chainOfFacts = (facts = []) =>
	facts.find(
		(f) => (f.label === 'Chain ID' || f.label === 'Domain chain ID') && /^\d+$/.test(f.value)
	)?.value ?? '';

/** Every token address the report names. */
function tokensOf(node, out = new Set()) {
	if (Array.isArray(node)) for (const v of node) tokensOf(v, out);
	else if (node && typeof node === 'object') {
		if (
			typeof node.address === 'string' &&
			HEX.test(node.address) &&
			('symbol' in node || 'decimals' in node)
		)
			out.add(node.address.toLowerCase());
		if (typeof node.token === 'string' && HEX.test(node.token)) out.add(node.token.toLowerCase());
		for (const v of Object.values(node)) tokensOf(v, out);
	}
	return out;
}

/** The picker's built-in networks, read from network.ts (it imports the core, so not imported here). */
function builtInChains() {
	const src = fs.readFileSync(path.join(root, 'src/lib/ui/report/network.ts'), 'utf8');
	const block = src.match(/export const NETWORKS[^=]*=\s*\[([\s\S]*?)\];/);
	if (!block) throw new Error('NETWORKS not found in network.ts');
	return [...block[1].matchAll(/id:\s*'(\d+)'/g)].map((m) => m[1]);
}

/** The image format by its first bytes (the service labels WebP files image/png), or null. */
function formatOf(bytes) {
	const at = (i, text) => [...text].every((c, k) => bytes[i + k] === c.charCodeAt(0));
	if (bytes[0] === 0x89 && at(1, 'PNG')) return 'png';
	if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp';
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
	if (at(0, 'GIF8')) return 'gif';
	return null;
}

/** The image at `url` and its format, or null (not found, or the service's HTML page). */
async function image(url) {
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			const res = await fetch(url, { headers: { accept: 'image/*' } });
			if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) return null;
			const bytes = new Uint8Array(await res.arrayBuffer());
			const format = formatOf(bytes);
			return format ? { bytes, format } : null;
		} catch (e) {
			if (attempt === 2) throw e;
		}
	}
	return null;
}

const chains = new Set(builtInChains());
/** chain id → token addresses (lowercase) on it. */
const tokens = new Map();
for (const file of fs
	.readdirSync(SNAPSHOTS)
	.filter((f) => f.endsWith('.json'))
	.sort()) {
	const snap = JSON.parse(fs.readFileSync(path.join(SNAPSHOTS, file), 'utf8'));
	const report = snap.report?.value;
	if (!report) continue;
	const chain = chainOfFacts(report.facts) || (snap.chain ? String(snap.chain) : '');
	if (!/^\d+$/.test(chain)) continue;
	chains.add(chain);
	const set = tokens.get(chain) ?? new Set();
	tokensOf(report, set);
	tokens.set(chain, set);
}

const manifest = { chains: {}, tokens: {} };
const keep = new Set();
const save = (name, { bytes, format }) => {
	const rel = `${name}.${format}`;
	fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
	fs.writeFileSync(path.join(OUT, rel), bytes);
	keep.add(rel);
	return `${PUBLIC}/${rel}`;
};

let missing = 0;
for (const id of [...chains].sort((a, b) => Number(a) - Number(b))) {
	const img = await image(chainLogoUrl(id));
	if (img) manifest.chains[id] = save(`chains/eip155-${id}`, img);
	else missing++;
}
for (const [id, set] of [...tokens].sort((a, b) => Number(a[0]) - Number(b[0]))) {
	for (const address of [...set].sort()) {
		const sum = checksum(address);
		const img = sum ? await image(tokenLogoUrl(id, sum)) : null;
		if (img) manifest.tokens[`${id}:${address}`] = save(`tokens/eip155-${id}/${address}`, img);
		else missing++;
	}
}

// Files a previous run wrote that nothing names now.
for (const dir of ['chains', 'tokens']) {
	const base = path.join(OUT, dir);
	if (!fs.existsSync(base)) continue;
	for (const rel of fs.readdirSync(base, { recursive: true })) {
		const full = path.join(base, rel);
		if (fs.statSync(full).isFile() && !keep.has(`${dir}/${rel}`)) fs.unlinkSync(full);
	}
}

fs.writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, '\t')}\n`);
console.log(
	`${Object.keys(manifest.chains).length} chain logos, ${Object.keys(manifest.tokens).length} token logos; ${missing} not listed`
);
