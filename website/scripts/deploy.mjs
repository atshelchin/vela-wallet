// Deploys the sub3 Worker (server/): the website and the API together, for both environments at once.
//
//   node scripts/deploy.mjs production   https://sub3.dev and https://sub3.dev/sandbox
//   node scripts/deploy.mjs staging      https://staging.sub3.dev/sandbox (the next release, tested first)
//
// It checks the interfaces, builds the sites from this checkout (build-sites.mjs) and runs `wrangler deploy`, which
// compiles the Rust Worker and uploads it with the files. Add --dry-run to stop before uploading.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const website = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(website, '..');
const target = process.argv[2];
const dryRun = process.argv.includes('--dry-run');
if (!['production', 'staging'].includes(target)) {
	console.error('usage: node scripts/deploy.mjs production|staging [--dry-run]');
	process.exit(2);
}

function run(command, args, cwd) {
	const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
	if (result.status !== 0) process.exit(result.status ?? 1);
}

run('node', ['scripts/check-interfaces.mjs'], root);
run('node', ['scripts/build-sites.mjs', target], website);
const args = [
	'deploy',
	...(target === 'staging' ? ['--env', 'staging'] : []),
	...(dryRun ? ['--dry-run'] : [])
];
run(join(website, 'node_modules/.bin/wrangler'), args, join(root, 'server'));
