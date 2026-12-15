#!/usr/bin/env bun
/**
 * Spec 110 step 6: run the channels the core writes for SignThis `25768ce`
 * (`crates/vela-core/tests/vectors/signthis/channels.json`, written by
 * `cargo test -p vela-core --features crux --test signthis_channels`) through
 * SignThis's OWN page code, so that agreement is not the core agreeing with
 * itself:
 *
 *   (a) paste (CHANNELS §4): every `pasteText` is read by SignThis's
 *       `readPastedRequest` (`src/page/channel-paste.ts`) as a request of
 *       exactly `request`, and is what its `requestText` writes;
 *   (b) camera (§3.3): the file names and the limit are the page's, and a
 *       request the core shows fits what the page films;
 *   (c) the copy of SignThis's own `vectors/channels.json` the core's tests
 *       read is byte for byte the checkout's.
 *
 * (Native messaging, §5, was the desktop app's; it went in spec 111 D9.)
 *
 *   SIGNTHIS_DIR=/path/to/signthis.dev bun rust/scripts/signthis-channels-crosscheck.mjs
 *
 * Refuses a SignThis checkout whose `src/page`, `src/core`, `dev` or
 * `vectors` has uncommitted changes, and prints the commit it ran against.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RUST_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const VECTORS_DIR = join(RUST_DIR, 'crates', 'vela-core', 'tests', 'vectors', 'signthis');
const OURS = join(VECTORS_DIR, 'channels.json');
const COPY = join(VECTORS_DIR, 'signthis-channels.json');

const dir = process.env.SIGNTHIS_DIR;
if (!dir) {
  console.error('SIGNTHIS_DIR must name a SignThis checkout (e.g. /path/to/signthis.dev)');
  process.exit(2);
}
const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'src/page', 'src/core', 'dev', 'vectors');
if (dirty !== '') {
  console.error(`SignThis ${commit}: src/page, src/core, dev or vectors has uncommitted changes:\n${dirty}`);
  process.exit(2);
}
console.log(`SignThis ${commit} (${dir}), clean; Bun ${Bun.version}`);

const page = (file) => import(pathToFileURL(join(dir, 'src', 'page', file)).href);
const { readPastedRequest, requestText } = await page('channel-paste.ts');
const camera = await page('channel-camera.ts');

const vectors = JSON.parse(readFileSync(OURS, 'utf8'));
let failures = 0;
let checks = 0;
const fail = (line) => {
  failures++;
  console.log(`  FAIL ${line}`);
};
const ok = (line) => console.log(`  ok   ${line}`);
const utf8 = new TextDecoder('utf-8', { fatal: true });

// (c) the copy of SignThis's vectors.
checks++;
if (readFileSync(COPY, 'utf8') !== readFileSync(join(dir, 'vectors', 'channels.json'), 'utf8')) {
  fail('tests/vectors/signthis/signthis-channels.json is not SignThis vectors/channels.json');
} else ok('signthis-channels.json is SignThis vectors/channels.json, byte for byte');

for (const c of vectors.cases) {
  // (a) paste.
  checks++;
  const pasted = readPastedRequest(c.pasteText);
  if (pasted.kind !== 'request' || !('bytes' in pasted.request)) {
    fail(`${c.name}: SignThis reads the paste text as ${JSON.stringify(pasted)}`);
  } else if (utf8.decode(pasted.request.bytes) !== c.request) {
    fail(`${c.name}: SignThis reads other bytes from the paste text`);
  } else if (requestText(new TextEncoder().encode(c.request)) !== c.pasteText) {
    fail(`${c.name}: SignThis writes another text for the same request`);
  } else {
    // (b) the camera file.
    const size = new TextEncoder().encode(c.request).length;
    const shows = c.cameraFile !== null;
    if (shows !== size <= camera.MAX_FILMED_BYTES || (shows && !camera.isRequestFile(c.cameraFile))) {
      fail(`${c.name}: the camera file ${c.cameraFile} for ${size} bytes`);
    } else {
      ok(`${c.name.padEnd(52)} paste ${String(c.pasteText.length).padStart(5)} chars${shows ? ', camera' : ''}`);
    }
  }
}

checks++;
if (camera.ANSWER_FILE !== 'signthis-answer.json' || camera.MAX_FILMED_BYTES !== 65536 || !camera.isRequestFile('signthis-request.json')) {
  fail('the camera files');
} else ok('camera: signthis-request.json, signthis-answer.json, 65536 bytes');

console.log(`${checks - failures} of ${checks} checks pass`);
process.exit(failures === 0 ? 0 : 1);
