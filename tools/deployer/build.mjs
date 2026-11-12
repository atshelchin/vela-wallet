// Builds the deployer page into dist/: compiles the contract with forge, takes the standard JSON input Blockscout
// verifies against, and bundles the page. Everything the page deploys comes from this checkout of the repository.
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { deployment } from './src/lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const contracts = join(root, 'contracts');
const read = (path) => readFile(join(root, path), 'utf8');
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });

// The treasury and salt label are the deploy script's, so the page and `forge script` deploy the same contract.
const script = await read('contracts/script/Deploy.s.sol');
const treasury = /SUB3_TREASURY\s*=\s*(0x[0-9a-fA-F]{40})/.exec(script)?.[1];
const saltLabel = /SALT_LABEL\s*=\s*"([^"]+)"/.exec(script)?.[1];
const solc = /^solc\s*=\s*"([^"]+)"/m.exec(await read('contracts/foundry.toml'))?.[1];
if (!treasury || !saltLabel || !solc) throw new Error('Could not read the treasury, salt label or solc version');

console.log('forge build…');
run('forge', ['build', '--quiet'], contracts);
const artifact = JSON.parse(await read('contracts/out/Sub3Checkout.sol/Sub3Checkout.json'));
const standardJson = JSON.parse(
	run(
		'forge',
		['verify-contract', '--show-standard-json-input', treasury, 'src/Sub3Checkout.sol:Sub3Checkout'],
		contracts
	)
);
const abi = JSON.parse(await read('interfaces/abi/Sub3Checkout.v2.json'));

// The public networks are server/wrangler.toml's NETWORK values (production, then the sandbox).
const toml = await read('server/wrangler.toml');
const networks = [...toml.matchAll(/NETWORK\s*=\s*'''([\s\S]*?)'''/g)].map((m) => JSON.parse(m[1]));
for (const n of networks) {
	try {
		n.record = JSON.parse(await read(`deployments/${n.id}.json`));
	} catch {
		n.record = {};
	}
}

// Which source this is: the page warns when the contract has changes that are not committed.
const commit = run('git', ['rev-parse', '--short', 'HEAD']).trim();
const dirty = run('git', ['status', '--porcelain', '--', 'contracts/src', 'contracts/foundry.toml', 'contracts/lib']).trim();

const d = deployment({ bytecode: artifact.bytecode.object, treasury, saltLabel });
const data = {
	builtAt: new Date().toISOString(),
	commit,
	dirty: dirty.length > 0,
	solc,
	contractName: 'Sub3Checkout',
	treasury,
	saltLabel,
	bytecode: artifact.bytecode.object,
	address: d.address,
	initCodeHash: d.initCodeHash,
	abi,
	standardJson,
	safe: JSON.parse(await read('deployments/treasury-safe.json')),
	networks
};

const dist = join(here, 'dist');
await mkdir(dist, { recursive: true });
await writeFile(join(dist, 'data.json'), JSON.stringify(data));
await cp(join(here, 'src/index.html'), join(dist, 'index.html'));
await cp(join(here, 'src/style.css'), join(dist, 'style.css'));
await build({
	entryPoints: [join(here, 'src/app.js')],
	bundle: true,
	format: 'esm',
	target: 'es2022',
	outfile: join(dist, 'app.js'),
	logLevel: 'warning'
});

console.log(`Sub3Checkout ${d.address} (salt "${saltLabel}", treasury ${treasury})`);
console.log(`init code hash ${d.initCodeHash}, commit ${commit}${data.dirty ? ' with uncommitted contract changes' : ''}`);
