#!/usr/bin/env node
// Records the showcase's reports: runs each case of src/lib/ui/showcase/cases.ts through the real
// engine (src/lib/server/engine.ts, as the server runs it) and writes
// src/lib/ui/showcase/snapshots/<id>.json.
//
//   node scripts/showcase/record.mjs              every case
//   node scripts/showcase/record.mjs bybit-2025   only these ids
//   … --explain        also record an AI explanation per locale (en, zh)
//   … --explain-only   add AI explanations to the files already recorded
//   … --meta-only      refresh only each file's source metadata (a fixture's wording)
//   … --measure        explain cold, stage by stage, and print what each stage cost: writes no
//                      file of the repository (SHOWCASE_MEASURE_OUT: a JSON line a run;
//                      SHOWCASE_EXTRA: a JSON file of other requests to run first)
//
// Pacing of the retries of a re-recording that lost something to its RPCs
// (record.task.ts): SHOWCASE_RETRY_PAUSE_MS (60000 × round), SHOWCASE_PACE_MS
// (5000 between cases), SHOWCASE_EXPLAIN_PAUSE_MS (20000 × attempt);
// SHOWCASE_BASELINE_DIR compares with a known-good copy instead of the files
// in place. Checks without the network:
//   npx vitest --run -c scripts/showcase/vitest.unit.config.ts
//
// Needs the network (honours HTTPS_PROXY through NODE_USE_ENV_PROXY=1) and the
// private RPC key, read here from .env (`alchemy_key`) and handed to the run
// in its environment: it is never printed (likewise `openrouter_key` for
// --explain). Billing is off (ELUME_BILLING=off);
// nothing is charged, and no AI is called without --explain.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const explain = flags.includes('--explain-only')
	? 'only'
	: flags.includes('--explain')
		? 'with'
		: '';

/** KEY=value lines of .env; values are never printed. */
function readEnv(file) {
	if (!fs.existsSync(file)) return {};
	const out = {};
	for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
		const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
		if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
	}
	return out;
}
const dotenv = readEnv(path.join(root, '.env'));
if (!dotenv.alchemy_key && !process.env.alchemy_key) {
	console.error('alchemy_key is not set in .env: historical state cannot be read');
	process.exit(2);
}

console.log(`recording ${ids.length ? ids.join(', ') : 'every case'}…`);
const result = spawnSync(
	path.join(root, 'node_modules/.bin/vitest'),
	['run', '-c', 'scripts/showcase/vitest.config.ts', '--reporter=dot', '--silent=false'],
	{
		cwd: root,
		stdio: 'inherit',
		env: {
			...process.env,
			alchemy_key: process.env.alchemy_key || dotenv.alchemy_key,
			openrouter_key: process.env.openrouter_key || dotenv.openrouter_key || '',
			SHOWCASE_EXPLAIN: explain,
			SHOWCASE_META: flags.includes('--meta-only') ? '1' : '',
			// --measure: cold explanations, stage by stage, printed (record.task.ts); writes nothing.
			SHOWCASE_MEASURE: flags.includes('--measure') ? '1' : '',
			NODE_USE_ENV_PROXY: '1',
			ELUME_BILLING: 'off',
			SHOWCASE_IDS: ids.join(',')
		}
	}
);
process.exit(result.status ?? 1);
