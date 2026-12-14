#!/usr/bin/env node
// Creates elume's sub3 merchant handle, product and items with sub3's own
// management CLI (https://sub3.dev/examples/create-product.md), so the same
// setup can be repeated on production later.
//
//   SUB3_OWNER_KEY=0x… node scripts/sub3/setup.mjs            # dry run: validate and simulate
//   SUB3_OWNER_KEY=0x… node scripts/sub3/setup.mjs --send     # broadcast
//
// Environment:
//   SUB3_OWNER_KEY     the owner wallet's private key (never commit it; read from your shell)
//   SUB3_ENVIRONMENT   sandbox (default) or production
//   SUB3_HANDLE        merchant handle, default "elume" (permanent; $20 once on each network)
//   SUB3_PAY_TO        payout address, default the owner's address
//   SUB3_MERCHANT_URL  optional https URL of the merchant's website
//   SUB3_TOOLS         private directory (0700) for the CLI's one dependency (viem) and
//                      its checked source; default ~/.cache/elume-sub3-tools. See tools.mjs
//
// Items (keys are permanent; prices can change later with `item set`):
//   tier  pro      level 1, $9 / month        (elume: PLAN_POINTS, 300 points per cycle)
//   pack  credits  $2 for 100 credits         (elume: 100 points; a top-up, usable with a plan)
// elume charges 1 point per request (src/lib/server/pricing.ts).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { install, sub3Cli, toolsDir, withoutSecrets } from './tools.mjs';

const SITES = { sandbox: 'https://sub3.dev/sandbox', production: 'https://sub3.dev' };
const environment = process.env.SUB3_ENVIRONMENT ?? 'sandbox';
const site = SITES[environment];
if (!site) throw new Error('SUB3_ENVIRONMENT must be sandbox or production');
const send = process.argv.includes('--send');
const handle = process.env.SUB3_HANDLE ?? 'elume';
const product = `${handle}/app`;
const key = process.env.SUB3_OWNER_KEY ?? '';
if (!/^0x[0-9a-fA-F]{64}$/.test(key)) {
	console.error(
		'Set SUB3_OWNER_KEY to the owner wallet key (0x + 64 hex). It is read, never printed.'
	);
	process.exit(2);
}

// viem and sub3's CLI source live in a private directory, checked (tools.mjs).
const dir = toolsDir();
install(dir, ['viem@2.38.0']);
const cli = await sub3Cli(dir);

const { privateKeyToAccount } = createRequire(path.join(dir, 'package.json'))('viem/accounts');
const owner = privateKeyToAccount(key).address;
const payTo = process.env.SUB3_PAY_TO ?? owner;

// The CLI gets the owner key, and its network set explicitly; nothing else secret.
const env = { ...withoutSecrets(), SUB3_ENVIRONMENT: environment, SUB3_PRIVATE_KEY: key };
const run = (args) => {
	console.log(`\n$ node sub3.mjs ${args.join(' ')}`);
	execFileSync(process.execPath, [cli, ...args, ...(send ? ['--send'] : [])], {
		cwd: dir,
		env,
		stdio: 'inherit'
	});
};
const exists = async (url) => (await fetch(url)).status === 200;

console.log(`sub3 ${environment} (${site}); owner ${owner}; ${send ? 'SENDING' : 'dry run'}`);

if (await exists(`${site}/v1/merchants/${handle}`)) {
	console.log(`merchant ${handle} exists: skipped`);
} else {
	const url = process.env.SUB3_MERCHANT_URL;
	run(['merchant', 'register', handle, '--pay-to', payTo, ...(url ? ['--url', url] : [])]);
}

if (await exists(`${site}/v1/products/${product}`)) {
	console.log(`product ${product} exists: skipped (change items with \`item set\`)`);
} else {
	run([
		'product',
		'create',
		product,
		'--name',
		'Elume',
		'--tier',
		'pro:1:9:Pro',
		'--pack',
		'credits:2:100:100 credits'
	]);
}

if (send) {
	const answer = await fetch(`${site}/v1/products/${product}`);
	console.log(`\n${site}/v1/products/${product} → ${answer.status}`);
	if (answer.ok) {
		const { items } = await answer.json();
		for (const i of items)
			console.log(
				`  ${i.kind} ${i.key}: ${i.name}, $${i.price}, credits ${i.credits}, level ${i.level}`
			);
	}
}
