// Repository-wide consistency checks for the frozen interfaces (docs/INTERFACES.md). Run from anywhere:
//   node scripts/check-interfaces.mjs
// 1. deployments/<chainId>.json agree with server/wrangler.toml NETWORK (chain, token, contract, router, sources).
// 2. Nobody hand-writes the contract ABI: website, server and examples import interfaces/abi/*.json.
// 3. Every function and event the docs name exists in the ABI.
// (The ABIs themselves are compared with the compiled contracts in CI: forge inspect … | diff.)
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const problems = [];
const read = (path) => readFile(join(root, path), 'utf8');

// 1. deployments vs wrangler.toml
const toml = await read('server/wrangler.toml');
// A NETWORK-like variable of a wrangler.toml section, a JSON object in a ''' string.
function variable(section, name) {
	const start = toml.indexOf(section);
	if (start < 0) return undefined;
	const end = toml.indexOf('\n[', start + section.length);
	const body = toml.slice(start, end < 0 ? undefined : end);
	const match = new RegExp(`^${name}\\s*=\\s*'''([\\s\\S]*?)'''`, 'm').exec(body);
	if (!match) return undefined;
	try {
		return JSON.parse(match[1]);
	} catch (e) {
		problems.push(`server/wrangler.toml ${section} ${name} is not valid JSON: ${e.message}`);
	}
}
// Production is NETWORK and the sandbox SANDBOX_NETWORK, both in [vars] (one Worker serves both); staging serves the
// sandbox too and must read the same contract.
function network(environment) {
	if (environment === 'production') return variable('[vars]', 'NETWORK');
	const sandbox = variable('[vars]', 'SANDBOX_NETWORK');
	const staging = variable('[env.staging.vars]', 'SANDBOX_NETWORK');
	if (sandbox && JSON.stringify(sandbox) !== JSON.stringify(staging))
		problems.push('server/wrangler.toml: [env.staging.vars] SANDBOX_NETWORK differs from the sandbox one in [vars]');
	return sandbox;
}
// <chainId>.json and local.json; treasury-safe.json is the Safe's creation record, not a deployment of sub3.
for (const file of (await readdir(join(root, 'deployments'))).filter((f) => /^(\d+|local)\.json$/.test(f))) {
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
	// The router that buys for x402 payments (/v1/x402/…): served exactly where it is deployed.
	if ((n.router || null)?.toLowerCase() !== (d.router || null)?.toLowerCase())
		problems.push(`${where}: router ${n.router || '""'} != ${d.router ?? 'null'}`);
	// The networks x402 purchases can also be paid on: the same portals, tokens and CCTP domains in both.
	const sources = (list, id) =>
		JSON.stringify(
			(list ?? []).map((s) => [s[id], s.domain, s.token.toLowerCase(), s.portal.toLowerCase()]).sort()
		);
	if (sources(n.sources, 'id') !== sources(d.sources, 'chainId')) problems.push(`${where}: sources differ`);
	if ((n.sources ?? []).length && !n.cctp) problems.push(`${where}: sources need cctp`);
	const cctp = (c) => (c ? JSON.stringify([c.domain, c.transmitter.toLowerCase(), c.api]) : 'null');
	if (cctp(n.cctp) !== cctp(d.cctp)) problems.push(`${where}: cctp differs`);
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
const routerAbi = JSON.parse(await read('interfaces/abi/Sub3Router.v1.json'));
const portalAbi = JSON.parse(await read('interfaces/abi/Sub3Portal.v1.json'));
const names = new Set([...abi, ...routerAbi, ...portalAbi].filter((e) => e.name).map((e) => e.name));
const interfaces = await read('docs/INTERFACES.md');
for (const [, name] of interfaces.matchAll(/`([a-z][A-Za-z]+)\(/g)) {
	if (!names.has(name) && !['keccak256', 'bytes', 'abi'].includes(name))
		problems.push(`docs/INTERFACES.md names ${name}(), which is not in the ABI of Sub3Checkout, Sub3Router or Sub3Portal`);
}
for (const event of ['Paid', 'MembershipChanged', 'MerchantRegistered', 'ProductCreated', 'ItemSet', 'Initialized'])
	if (!names.has(event)) problems.push(`ABI lacks event ${event}`);

if (problems.length) {
	console.error(`Interface checks failed:\n  ${problems.join('\n  ')}`);
	process.exit(1);
}
console.log('Interface checks passed.');
