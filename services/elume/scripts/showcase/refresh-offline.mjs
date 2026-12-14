#!/usr/bin/env node
// Refreshes the showcase's recorded reports offline: every sentence of a recorded report that the
// core still makes, at the same place, for the corpus case the snapshot is recorded from
// (`SHOWCASE` in rust/crates/elume-core/src/inspect/msg_tests.rs, replayed from its fixtures as
// the server shell runs, with no network) takes the message the core gives it now. The rest of
// the file stays as recorded: the report's figures, sources and lists as the live run read them,
// `recordedAt`, `engine`, `at`, `input`, `request`, `run`, `meta` and the AI explanations (never
// re-asked here). A sentence the core no longer makes stays the recording's own English until the
// case is re-recorded with the network (`record.mjs`); each case's count is printed, and so is any
// explanation that cites a statement the core now states otherwise.
//
//   node scripts/showcase/refresh-offline.mjs                  every case
//   node scripts/showcase/refresh-offline.mjs siwe lido-stake  only these ids
//
// Steps: `cargo test … write_showcase_reports` writes each corpus report as the bridge sends it
// (bincode) into a temporary directory; `refresh-offline.task.ts` (under Vitest, so the generated
// TypeScript decoder resolves as in the shell; no app plugins, so no environment is loaded)
// decodes it into the plain JSON the snapshots hold (`src/lib/server/json.ts`) and grafts its
// messages on. The keep-in-step check: `cargo test -p elume-core showcase_snapshots_are_in_step`.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elume-showcase-'));

const cargo = spawnSync(
	'cargo',
	[
		'test',
		'--manifest-path',
		path.join(root, 'rust/Cargo.toml'),
		'-p',
		'elume-core',
		'--lib',
		'write_showcase_reports',
		'--',
		'--ignored'
	],
	{ cwd: root, stdio: 'inherit', env: { ...process.env, ELUME_SHOWCASE_OUT: dir } }
);
if (cargo.status !== 0) process.exit(cargo.status ?? 1);

const vitest = spawnSync(
	path.join(root, 'node_modules/.bin/vitest'),
	['run', '-c', 'scripts/showcase/vitest.offline.config.ts', '--reporter=dot', '--silent=false'],
	{
		cwd: root,
		stdio: 'inherit',
		env: { ...process.env, SHOWCASE_REPORTS_DIR: dir, SHOWCASE_IDS: ids.join(',') }
	}
);
fs.rmSync(dir, { recursive: true, force: true });
process.exit(vitest.status ?? 1);
