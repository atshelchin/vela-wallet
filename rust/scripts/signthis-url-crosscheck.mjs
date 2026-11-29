#!/usr/bin/env bun
/**
 * Spec 110, Desktop: run the URL channel the core writes
 * (`crates/vela-core/tests/vectors/signthis/url.json`, written by
 * `cargo test --test signthis_url`) through SignThis's OWN page code, so that
 * agreement is not the core agreeing with itself.
 *
 *   (a) every `fragment` the core writes is read by SignThis's
 *       `parseFragment` (`src/page/fragment.ts`) as the URL channel with
 *       `z=1` and `a=vela`, and `readUrlRequest` (`src/page/channel-url.ts`,
 *       deflate-raw through the browser's DecompressionStream) gives back the
 *       request's exact bytes;
 *   (b) every answer SignThis returns travels as `returnUrl('vela', answer)`,
 *       which is exactly the `link` the core reads back verbatim;
 *   (c) the address is the checked page of the version the core opens.
 *
 *   SIGNTHIS_DIR=/path/to/signthis.dev bun rust/scripts/signthis-url-crosscheck.mjs
 *
 * Refuses a SignThis checkout whose `src/page` or `src/core` has uncommitted
 * changes, and prints the commit it ran against.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RUST_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const VECTORS = join(RUST_DIR, 'crates', 'vela-core', 'tests', 'vectors', 'signthis', 'url.json');

const dir = process.env.SIGNTHIS_DIR;
if (!dir) {
  console.error('SIGNTHIS_DIR must name a SignThis checkout (e.g. /path/to/signthis.dev)');
  process.exit(2);
}
const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'src/page', 'src/core');
if (dirty !== '') {
  console.error(`SignThis ${commit}: src/page or src/core has uncommitted changes:\n${dirty}`);
  process.exit(2);
}
console.log(`SignThis ${commit} (${dir}), src/page and src/core clean; Bun ${Bun.version}`);

const page = (file) => import(pathToFileURL(join(dir, 'src', 'page', file)).href);
const { parseFragment, returnUrl } = await page('fragment.ts');
const { readUrlRequest } = await page('channel-url.ts');

const vectors = JSON.parse(readFileSync(VECTORS, 'utf8'));
let failures = 0;
let checks = 0;
const fail = (line) => {
  failures++;
  console.log(`  FAIL ${line}`);
};

if (!/^https:\/\/signthis\.getvela\.app\/b\/[0-9a-f]{64}\/sign\.html$/.test(vectors.page)) {
  fail(`the page ${vectors.page} is not a version address of signthis.getvela.app`);
}

for (const c of [...vectors.cases, ...vectors.limit]) {
  checks++;
  const parsed = parseFragment(`#${c.fragment}`);
  if (parsed.kind !== 'url' || !parsed.compressed || parsed.app !== 'vela') {
    fail(`${c.name}: SignThis reads the fragment as ${JSON.stringify(parsed)}`);
    continue;
  }
  const read = await readUrlRequest(parsed.payload, parsed.compressed);
  if ('error' in read) {
    fail(`${c.name}: SignThis cannot read the request (${read.error})`);
    continue;
  }
  const text = new TextDecoder().decode(read.bytes);
  if (text !== c.request) {
    fail(`${c.name}: SignThis reads other bytes than the core sent`);
    continue;
  }
  if (c.opens !== c.fragment.length <= vectors.maxFragmentBytes) {
    fail(`${c.name}: "opens" disagrees with the bound`);
    continue;
  }
  console.log(`  ok   ${c.name.padEnd(52)} ${String(c.fragment.length).padStart(5)} bytes${c.opens ? '' : ' (refused: past the bound)'}`);
}

for (const l of vectors.links) {
  checks++;
  const link = returnUrl('vela', new TextEncoder().encode(l.answer));
  if (link !== l.link) {
    fail(`${l.name}: SignThis writes ${link.slice(0, 60)}…, the core reads ${l.link.slice(0, 60)}…`);
    continue;
  }
  console.log(`  ok   answer ${l.name.padEnd(45)} ${link.length} bytes`);
}

console.log(`${checks - failures} of ${checks} checks pass`);
process.exit(failures === 0 ? 0 : 1);
