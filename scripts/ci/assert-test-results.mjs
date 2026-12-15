#!/usr/bin/env node
/**
 * A suite that runs NOTHING passes. This reads what a required job actually
 * ran and fails when a test that must run did not — skipped, filtered away,
 * renamed, or never compiled into the target.
 *
 *   node scripts/ci/assert-test-results.mjs --platform web --junit <vitest junit file>
 *   node scripts/ci/assert-test-results.mjs --self-test
 *
 * What must have run comes from docs/scenarios/scenarios.yaml:
 *
 *   - `vector_replays.web`: every suite that replays the core's shared
 *     vectors (rust/crates/vela-core/tests/vectors). Each must have run at
 *     least one test, with none skipped and none failed.
 *   - every `web-unit` scenario entry marked `ci: required`: that test must
 *     have run and not been skipped.
 *
 * The web is the one shell with a machine-readable report (vitest's JUnit).
 * cargo test has none on stable, so the core's entries are
 * held to existence by check-scenarios.mjs. (The Android JUnit and iOS
 * xcresult readers went with those apps, spec 111 D8.)
 *
 * Exit 1 with a list of what is missing; 0 with a one-line tally.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { entries, loadManifest, vectorReplays } from './scenarios-lib.mjs';

const args = process.argv.slice(2);
const option = (name) => {
	const at = args.indexOf(name);
	return at >= 0 ? args[at + 1] : undefined;
};

/** Which scenario-manifest platform a runner's required job covers. */
const RUNNER_PLATFORM = { web: 'web-unit' };

// ---------------------------------------------------------------------------
// Readers: every result as { suite, name, status: passed|failed|skipped }.

const unescapeXml = (s) =>
	s
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
		.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
		.replace(/&amp;/g, '&');

export function readJunitXml(xml) {
	const results = [];
	const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
	for (const m of xml.matchAll(re)) {
		const attrs = {};
		for (const a of m[1].matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[a[1]] = unescapeXml(a[2]);
		const body = m[3] ?? '';
		const status = /<skipped\b/.test(body)
			? 'skipped'
			: /<(failure|error)\b/.test(body)
				? 'failed'
				: 'passed';
		results.push({ suite: attrs.classname ?? '', name: attrs.name ?? '', status });
	}
	return results;
}

function readJunitPath(path) {
	const files = statSync(path).isDirectory()
		? readdirSync(path)
				.filter((f) => f.endsWith('.xml'))
				.map((f) => join(path, f))
		: [path];
	return files.flatMap((f) => readJunitXml(readFileSync(f, 'utf8')));
}

// ---------------------------------------------------------------------------
// Matching.

/** Does a result belong to the suite a manifest entry names? */
function inSuite(platform, result, suite) {
	return result.suite === suite;
}

/** Does a result's name match a manifest test identifier? vitest nests titles with " > ". */
function isTest(platform, result, test) {
	const n = result.name;
	return n === test || n.endsWith(` > ${test}`);
}

/** The suite a manifest entry's results are reported under: its `suite`, else its path under the app. */
function suiteOf(platform, entry) {
	if (entry.suite) return entry.suite;
	return entry.file.replace(/^app-web\/vela-wallet\//, '');
}

export function assess(platform, results, manifest) {
	const problems = [];
	let checked = 0;
	for (const v of vectorReplays(manifest, platform)) {
		const suite = suiteOf(platform, v);
		const mine = results.filter((r) => inSuite(platform, r, suite));
		checked++;
		if (mine.length === 0) {
			problems.push(`vector replay ${suite} (${v.file}): no test ran`);
			continue;
		}
		const skipped = mine.filter((r) => r.status === 'skipped');
		const failed = mine.filter((r) => r.status === 'failed');
		if (skipped.length)
			problems.push(
				`vector replay ${suite}: ${skipped.length} skipped — ${skipped
					.slice(0, 3)
					.map((r) => r.name)
					.join('; ')}`
			);
		if (failed.length) problems.push(`vector replay ${suite}: ${failed.length} failed`);
	}
	const scenarioPlatform = RUNNER_PLATFORM[platform];
	for (const e of entries(manifest)) {
		if (e.platform !== scenarioPlatform || e.gap || e.ci !== 'required') continue;
		checked++;
		const suite = suiteOf(platform, e);
		const inThatSuite = results.filter((r) => inSuite(platform, r, suite));
		const hit = inThatSuite.filter((r) => isTest(platform, r, e.test));
		if (hit.length === 0) {
			const seen = inThatSuite.length
				? `${inThatSuite.length} other tests ran in ${suite}`
				: `no test ran in ${suite}`;
			problems.push(`scenario ${e.scenario}: ${e.file} › ${e.test} did not run (${seen})`);
		} else if (hit.every((r) => r.status === 'skipped')) {
			problems.push(`scenario ${e.scenario}: ${e.file} › ${e.test} was skipped`);
		}
	}
	return { problems, checked };
}

// ---------------------------------------------------------------------------

function selfTest() {
	const manifest = {
		vector_replays: { web: [{ file: 'app-web/vela-wallet/src/lib/x/vectors.test.ts' }] },
		scenarios: [
			{
				id: 's',
				covers: {
					'web-unit': [{ file: 'app-web/vela-wallet/src/lib/x/foo.test.ts', test: 'it works', ci: 'required' }]
				}
			}
		]
	};
	const xml = (cases) =>
		`<testsuite>${cases
			.map(
				([c, n, body]) =>
					`<testcase name="${n}" classname="${c}" time="0">${body ?? ''}</testcase>`
			)
			.join('')}</testsuite>`;
	const ok = readJunitXml(
		xml([
			['src/lib/x/vectors.test.ts', 'a'],
			['src/lib/x/foo.test.ts', 'outer &gt; it works']
		])
	);
	const skipped = readJunitXml(
		xml([
			['src/lib/x/vectors.test.ts', 'a', '<skipped/>'],
			['src/lib/x/foo.test.ts', 'it works']
		])
	);
	const missing = readJunitXml(xml([['src/lib/x/vectors.test.ts', 'a']]));
	const cases = [
		['all ran', assess('web', ok, manifest).problems.length === 0],
		['a skipped vector test is caught', assess('web', skipped, manifest).problems.length === 1],
		['a scenario test that never ran is caught', assess('web', missing, manifest).problems.length === 1],
		['vitest names match by their last segment', isTest('web', { name: 'outer > inner' }, 'inner')],
		['a prefix is not a match', !isTest('web', { name: 'outer > inner more' }, 'inner')]
	];
	let bad = 0;
	for (const [name, pass] of cases) {
		if (!pass) bad++;
		console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}`);
	}
	process.exit(bad ? 1 : 0);
}

if (args.includes('--self-test')) selfTest();

const platform = option('--platform');
if (!RUNNER_PLATFORM[platform]) {
	console.error('usage: assert-test-results.mjs --platform web --junit <path>');
	process.exit(2);
}

if (!option('--junit')) {
	console.error('assert-test-results: give --junit <vitest junit file or dir>');
	process.exit(2);
}
const results = readJunitPath(option('--junit'));
if (results.length === 0) {
	console.error(`assert-test-results (${platform}): the report holds no test at all`);
	process.exit(1);
}

const { problems, checked } = assess(platform, results, loadManifest(option('--manifest')));
const tally = `${results.length} results read, ${results.filter((r) => r.status === 'skipped').length} skipped overall`;
if (problems.length) {
	console.error(`assert-test-results (${platform}): ${problems.length} of ${checked} requirements not met (${tally})`);
	for (const p of problems) console.error(`  - ${p}`);
	console.error('The list is docs/scenarios/scenarios.yaml (vector_replays, and scenario entries marked ci: required).');
	process.exit(1);
}
console.log(`assert-test-results (${platform}): ${checked} requirements met (${tally})`);
