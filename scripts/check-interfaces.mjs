// Repository-wide consistency checks for the frozen interfaces (docs/INTERFACES.md). Run from anywhere:
//   node scripts/check-interfaces.mjs
// 1. deployments/<chainId>.json agree with server/wrangler.toml NETWORK (chain, token, contract).
// 2. Nobody hand-writes the contract ABI: website, server and examples import interfaces/abi/*.json.
// 3. Every function and event the docs name exists in the ABI.
// (The ABI itself is compared with the compiled contract in CI: forge inspect … | diff.)
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];
const read = (path) => readFile(join(root, path), 'utf8');

// 1. deployments vs wrangler.toml
const toml = await read('server/wrangler.toml');
function network(section) {
	// The NETWORK value of [vars] (production) or [env.testnet.vars] (sandbox), a JSON object in a ''' string.
	const start = section === 'production' ? toml.indexOf('[vars]') : toml.indexOf('[env.testnet.vars]');
	if (start < 0) return undefined;
	const match = /NETWORK\s*=\s*'''([\s\S]*?)'''/.exec(toml.slice(start));
	if (!match) return undefined;
	try {
		return JSON.parse(match[1]);
	} catch (e) {
		problems.push(`server/wrangler.toml ${section} NETWORK is not valid JSON: ${e.message}`);
	}
}
for (const file of (await readdir(join(root, 'deployments'))).filter((f) => f.endsWith('.json'))) {
	const d = JSON.parse(await read(`deployments/${file}`));
	// Local development gets its NETWORK from this file (website/scripts/dev.mjs), not from wrangler.toml.
	if (d.environment === 'local') continue;
	const n = network(d.environment);
	const where = `deployments/${file} vs server/wrangler.toml (${d.environment})`;
	if (!n) {
		problems.push(`${where}: no NETWORK found`);
		continue;
	}
	if (n.id !== d.chainId) problems.push(`${where}: chain ${n.id} != ${d.chainId}`);
	if ((n.token ?? '').toLowerCase() !== d.token.toLowerCase()) problems.push(`${where}: token differs`);
	// The server computes fees from NETWORK.decimals; it must be the token's real precision.
	if ((n.decimals ?? 6) !== d.decimals) problems.push(`${where}: decimals ${n.decimals ?? 6} != ${d.decimals}`);
	if ((n.contract || null)?.toLowerCase() !== (d.address || null)?.toLowerCase())
		problems.push(`${where}: contract ${n.contract || '""'} != ${d.address ?? 'null'}`);
}

// 2. no hand-written ABI fragments
async function* files(dir) {
	for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (['node_modules', '.svelte-kit', 'target', 'build', 'dist', 'pair'].includes(entry.name)) continue;
		if (entry.isDirectory()) yield* files(path);
		else if (/\.(ts|js|mjs|svelte|rs)$/.test(entry.name) && !/\.test\.|\.spec\./.test(entry.name)) yield path;
	}
}
const handWritten = /['"`]\s*(function|event|error)\s+[A-Za-z]+\(/;
for (const dir of ['website/src', 'server/src', 'examples']) {
	for await (const path of files(dir)) {
		const text = await read(path);
		const lines = text.split('\n');
		lines.forEach((line, i) => {
			if (handWritten.test(line) && !/ERC20|IERC1271|isValidSignature|approve|allowance|balanceOf|decimals|transfer/.test(line))
				problems.push(`${relative(root, join(root, path))}:${i + 1}: hand-written ABI fragment; import interfaces/abi/Sub3Checkout.v2.json`);
		});
	}
}

// 3. names used in the docs exist in the ABI
const abi = JSON.parse(await read('interfaces/abi/Sub3Checkout.v2.json'));
const names = new Set(abi.filter((e) => e.name).map((e) => e.name));
const interfaces = await read('docs/INTERFACES.md');
for (const [, name] of interfaces.matchAll(/`([a-z][A-Za-z]+)\(/g)) {
	if (!names.has(name) && !['keccak256', 'bytes', 'abi'].includes(name))
		problems.push(`docs/INTERFACES.md names ${name}(), which is not in the ABI`);
}
for (const event of ['Paid', 'MembershipChanged', 'MerchantRegistered', 'ProductCreated', 'ItemSet', 'Initialized'])
	if (!names.has(event)) problems.push(`ABI lacks event ${event}`);

if (problems.length) {
	console.error(`Interface checks failed:\n  ${problems.join('\n  ')}`);
	process.exit(1);
}
console.log('Interface checks passed.');
