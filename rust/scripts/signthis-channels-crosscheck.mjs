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
 *   (b) native messaging (§5): every `nativeFrameHex` is one frame of
 *       `dev/native-host.ts`'s `FrameReader`, which `readMessage`
 *       (`src/page/channel-post.ts`) takes as a well-formed request whose
 *       UTF-8 is exactly `request`, under Chrome's 1 MiB; `open` is read by
 *       `parseFragment` as the native channel of app `vela`, whose host is
 *       `nativeHost('vela')`; the `bye` frame is `encodeFrame({signthis:'bye'})`;
 *       the manifest names `dev.signthis.vela` for the extension's origin;
 *   (c) camera (§3.3): the file names and the limit are the page's, and a
 *       request the core shows fits what the page films;
 *   (d) the copy of SignThis's own `vectors/channels.json` the core's tests
 *       read is byte for byte the checkout's.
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
const { readMessage, requestBytes } = await page('channel-post.ts');
const { nativeHost, MAX_HOST_MESSAGE_BYTES } = await page('channel-native.ts');
const { parseFragment } = await page('fragment.ts');
const camera = await page('channel-camera.ts');
const { encodeFrame, FrameReader } = await import(pathToFileURL(join(dir, 'dev', 'native-host.ts')).href);

const vectors = JSON.parse(readFileSync(OURS, 'utf8'));
let failures = 0;
let checks = 0;
const fail = (line) => {
  failures++;
  console.log(`  FAIL ${line}`);
};
const ok = (line) => console.log(`  ok   ${line}`);
const hex = (bytes) => Buffer.from(bytes).toString('hex');
const utf8 = new TextDecoder('utf-8', { fatal: true });

// (d) the copy of SignThis's vectors.
checks++;
if (readFileSync(COPY, 'utf8') !== readFileSync(join(dir, 'vectors', 'channels.json'), 'utf8')) {
  fail('tests/vectors/signthis/signthis-channels.json is not SignThis vectors/channels.json');
} else ok('signthis-channels.json is SignThis vectors/channels.json, byte for byte');

// (b) the page the app opens, its host, the manifest, bye.
checks++;
const opened = vectors.open.split('#');
const parsed = parseFragment(`#${opened[1]}`);
if (opened[0] !== 'chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/sign.html' || parsed.kind !== 'native' || parsed.app !== 'vela') {
  fail(`the page opened, ${vectors.open}, reads as ${JSON.stringify(parsed)}`);
} else if (nativeHost(parsed.app) !== vectors.host) {
  fail(`SignThis connects to ${nativeHost(parsed.app)}, the core installs ${vectors.host}`);
} else ok(`${vectors.open} → ${nativeHost(parsed.app)}`);
checks++;
const manifest = JSON.parse(vectors.manifest);
if (manifest.name !== vectors.host || manifest.type !== 'stdio' || JSON.stringify(manifest.allowed_origins) !== JSON.stringify([vectors.callerOrigin])
  || vectors.callerOrigin !== 'chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl/') {
  fail(`the manifest ${vectors.manifest}`);
} else ok('the manifest names the host and the extension only');
checks++;
if (hex(encodeFrame({ signthis: 'bye' })) !== vectors.byeHex) fail('bye');
else ok('bye frame');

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
    // (b) the native message.
    const frame = Buffer.from(c.nativeFrameHex, 'hex');
    const reader = new FrameReader();
    const messages = reader.push(new Uint8Array(frame));
    const message = messages.length === 1 ? readMessage(messages[0]) : null;
    if (message === null || message.kind !== 'request' || message.request === null) {
      fail(`${c.name}: SignThis does not take the native frame as a request (${JSON.stringify(message)})`);
    } else if (frame.length - 4 > MAX_HOST_MESSAGE_BYTES) {
      fail(`${c.name}: the frame is past Chrome's limit`);
    } else {
      const bytes = requestBytes(message.request);
      if (!('bytes' in bytes) || utf8.decode(bytes.bytes) !== c.request) {
        fail(`${c.name}: SignThis reads other bytes from the native message`);
      } else if (hex(encodeFrame({ signthis: 'request', request: c.request })) !== c.nativeFrameHex) {
        fail(`${c.name}: SignThis's host would frame the same request otherwise`);
      } else {
        // (c) the camera file.
        const size = new TextEncoder().encode(c.request).length;
        const shows = c.cameraFile !== null;
        if (shows !== size <= camera.MAX_FILMED_BYTES || (shows && !camera.isRequestFile(c.cameraFile))) {
          fail(`${c.name}: the camera file ${c.cameraFile} for ${size} bytes`);
        } else {
          ok(`${c.name.padEnd(52)} paste ${String(c.pasteText.length).padStart(5)} chars, native ${String(frame.length).padStart(5)} bytes${shows ? ', camera' : ''}`);
        }
      }
    }
  }
}

checks++;
if (camera.ANSWER_FILE !== 'signthis-answer.json' || camera.MAX_FILMED_BYTES !== 65536 || !camera.isRequestFile('signthis-request.json')) {
  fail('the camera files');
} else ok('camera: signthis-request.json, signthis-answer.json, 65536 bytes');

console.log(`${checks - failures} of ${checks} checks pass`);
process.exit(failures === 0 ? 0 : 1);
