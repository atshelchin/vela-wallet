#!/usr/bin/env bun
/**
 * Spec 110 S3: the core's Lumen Code (`vela_core::lumen`, through the example
 * `lumen_crosscheck`, the code the phones' library runs) against SignThis's
 * OWN Lumen Code (`src/lumen`, `src/page/lumen-plan.ts`), both ways, so that
 * agreement is not the core agreeing with itself:
 *
 *   (a) the same frames: for every size, the core's frames are, cell for
 *       cell, the frames SignThis's `Sender` makes from the same payload,
 *       grid, transfer id and first frame number (rendered one pixel a cell
 *       by SignThis's `FrameRenderer.cellPixels`);
 *   (b) a phone's code, filmed by a computer: the core's code as a phone shows
 *       it (1080 × 1700 px at 420 dpi, Slow, the phone's own grid), drawn as
 *       the shell draws it (each cell `cellPx` pixels, nearest), seen by a
 *       1280 × 720 webcam (the phone 640 px tall, turned 4°, a camera's
 *       contrast, colour cast and noise), read by SignThis's `scanImage` and
 *       `Receiver` with the page's 64 KiB limit, as `src/page/camera.ts`
 *       drives them;
 *   (c) a computer's code, filmed by a phone: SignThis's answer code as the
 *       page shows it on a laptop (`planCode`: 2880 × 1500 device pixels,
 *       dpr 2, 0.25 mm a CSS pixel, Fast, `FrameRenderer.draw`), seen by a
 *       phone's camera at 1920 × 1440 held upright (the code's long side
 *       along the picture's short side, turned 3°, the same degradations),
 *       as I420 planes, read by the core's `Reception` with SignThis's 64 KiB
 *       limit;
 *   (d) the limit: 65,537 bytes is refused by both receivers from its
 *       descriptor.
 *
 * Sizes: 200 B, 1,500 B, 4 KiB, 16 KiB, 48 KiB and 64 KiB (65,536 bytes),
 * random bytes (incompressible) and, for (a), a JSON text as well.
 *
 * (e) the vectors the core's tests read (`crates/vela-core/tests/vectors/lumen/
 *     frames.json`: SignThis's frames for two answers, by the SHA-256 of
 *     their cells, and the core's frames for one request, checked against
 *     SignThis's in (a)) are what this checkout makes; `--write` writes them.
 *
 *   SIGNTHIS_DIR=/path/to/signthis.dev bun rust/scripts/lumen-crosscheck.mjs [--write]
 *
 * Refuses a SignThis checkout whose `src/lumen` or `src/page` has uncommitted
 * changes, and prints the commit it ran against.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RUST_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const dir = process.env.SIGNTHIS_DIR;
if (!dir) {
  console.error('SIGNTHIS_DIR must name a SignThis checkout (e.g. /path/to/signthis.dev)');
  process.exit(2);
}
const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'src/lumen', 'src/page');
if (dirty !== '') {
  console.error(`SignThis ${commit}: src/lumen or src/page has uncommitted changes:\n${dirty}`);
  process.exit(2);
}
console.log(`SignThis ${commit} (${dir}), clean; Bun ${Bun.version}`);

const lumen = await import(pathToFileURL(join(dir, 'src', 'lumen', 'index.ts')).href);
const { Sender, FrameRenderer, Receiver, scanImage, gridLayout } = lumen;
const { planCode, MODE, QUIET } = await import(pathToFileURL(join(dir, 'src', 'page', 'lumen-plan.ts')).href);
const { ANSWER_FILE, REQUEST_FILE, MAX_FILMED_BYTES } = await import(pathToFileURL(join(dir, 'src', 'page', 'channel-camera.ts')).href);

console.log('building the core example (release)…');
execFileSync('cargo', ['build', '--release', '-q', '-p', 'vela-core', '--features', 'lumen', '--example', 'lumen_crosscheck'], {
  cwd: RUST_DIR,
  stdio: 'inherit',
});
const CORE = join(RUST_DIR, 'target', 'release', 'examples', 'lumen_crosscheck');
const work = mkdtempSync(join(tmpdir(), 'lumen-crosscheck-'));

let failures = 0;
let checks = 0;
const fail = (line) => {
  failures++;
  console.log(`  FAIL ${line}`);
};
const ok = (line) => console.log(`  ok   ${line}`);
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

// A deterministic generator: the same bytes and the same camera noise on every run.
const rng = (seed) => () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const randomBytes = (n, seed) => {
  const r = rng(seed);
  return Uint8Array.from({ length: n }, () => Math.floor(r() * 256));
};

// ---- a camera: contrast and black level, a colour cast, noise ----------------

function film(r, g, b, noise) {
  const n = () => (noise() - 0.5) * 8;
  return [18 + 0.86 * r * 0.97 + n(), 16 + 0.86 * g + n(), 22 + 0.86 * b * 1.03 + n()];
}

/** RGBA → I420 (full-range BT.601), as a camera's Y′CbCr planes. */
function i420(rgba, w, h) {
  const cw = Math.ceil(w / 2);
  const ch = Math.ceil(h / 2);
  const y = new Uint8Array(w * h);
  const u = new Uint8Array(cw * ch);
  const v = new Uint8Array(cw * ch);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const o = (py * w + px) * 4;
      const [r, g, b] = [rgba[o], rgba[o + 1], rgba[o + 2]];
      y[py * w + px] = Math.max(0, Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
      if (py % 2 === 0 && px % 2 === 0) {
        const c = (py / 2) * cw + px / 2;
        u[c] = Math.max(0, Math.min(255, Math.round(128 - 0.168736 * r - 0.331264 * g + 0.5 * b)));
        v[c] = Math.max(0, Math.min(255, Math.round(128 + 0.5 * r - 0.418688 * g - 0.081312 * b)));
      }
    }
  }
  return { y, u, v };
}

/**
 * A camera picture `cw` × `ch` of a screen `sample(x, y) → [r, g, b]` that is `sw` × `sh`
 * pixels, shown `scale` camera pixels a screen pixel, turned `deg`, centred; 2 × 2 samples
 * a pixel (the lens's blur); a dim room around it.
 */
function picture(cw, ch, sw, sh, scale, deg, sample, seed) {
  const out = new Uint8ClampedArray(cw * ch * 4);
  const noise = rng(seed);
  const a = (deg * Math.PI) / 180;
  const cos = Math.cos(a) / scale;
  const sin = Math.sin(a) / scale;
  for (let py = 0; py < ch; py++) {
    for (let px = 0; px < cw; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let s = 0; s < 4; s++) {
        const dx = px + 0.25 + (s & 1) * 0.5 - cw / 2;
        const dy = py + 0.25 + (s >> 1) * 0.5 - ch / 2;
        const sx = cos * dx + sin * dy + sw / 2;
        const sy = -sin * dx + cos * dy + sh / 2;
        const [cr, cg, cb] = sx >= 0 && sy >= 0 && sx < sw && sy < sh ? sample(sx, sy) : [70, 66, 60];
        r += cr;
        g += cg;
        b += cb;
      }
      const [fr, fg, fb] = film(r / 4, g / 4, b / 4, noise);
      const o = (py * cw + px) * 4;
      out[o] = fr;
      out[o + 1] = fg;
      out[o + 2] = fb;
      out[o + 3] = 255;
    }
  }
  return out;
}

// ---- the core, by its example --------------------------------------------------

const PHONE = { width: 1080, height: 1700, scale: 2.625, mmPerPx: 25.4 / 420, refreshHz: 60 };

function coreMake(bytes, name, frames, seed) {
  const input = join(work, 'in.bin');
  const out = join(work, 'code.bin');
  writeFileSync(input, bytes);
  execFileSync(CORE, ['make', input, name, PHONE.width, PHONE.height, PHONE.scale, PHONE.mmPerPx, PHONE.refreshHz, seed, frames, out].map(String));
  const all = readFileSync(out);
  const nl = all.indexOf(10);
  const head = JSON.parse(all.subarray(0, nl).toString());
  const size = head.width * head.height * 4;
  const list = [];
  for (let i = 0; i < head.frames; i++) list.push(new Uint8Array(all.subarray(nl + 1 + i * size, nl + 1 + (i + 1) * size)));
  return { head, frames: list, payload: new Uint8Array(readFileSync(`${out}.payload`)) };
}

function coreRead(frames, max) {
  const parts = [];
  for (const f of frames) {
    const head = Buffer.alloc(20);
    head.writeUInt32LE(f.width, 0);
    head.writeUInt32LE(f.height, 4);
    head.writeUInt32LE(f.rotation, 8);
    head.writeBigUInt64LE(BigInt(f.timeMs), 12);
    parts.push(head, f.y, f.u, f.v);
  }
  const input = join(work, 'frames.bin');
  writeFileSync(input, Buffer.concat(parts));
  return JSON.parse(execFileSync(CORE, ['read', input, String(max)], { encoding: 'utf8', maxBuffer: 1 << 28 }));
}

// ---- (a) the same frames --------------------------------------------------------

function sameFrames(label, bytes, name) {
  checks++;
  const seed = 0x5eed0000 + bytes.length;
  const core = coreMake(bytes, name, 6, seed);
  const { tid, firstSeq, x, y, deflated } = core.head;
  const sender = new Sender(name, bytes, { X: x, Y: y, mode: MODE, eccLevel: 1, tid, firstSeq, ...(deflated ? { deflated: core.payload } : {}) });
  const renderer = new FrameRenderer(gridLayout(x, y), MODE, 1, QUIET);
  const theirs = new Uint8ClampedArray(renderer.width * renderer.height * 4);
  for (let i = 0; i < core.frames.length; i++) {
    const frame = sender.nextFrame();
    theirs.fill(0);
    renderer.cellPixels(frame.cells, theirs);
    // the quiet zone: SignThis leaves it transparent for the canvas's ink background; the core paints it ink
    const mine = core.frames[i];
    let same = renderer.width === core.head.width && renderer.height === core.head.height;
    for (let p = 0; same && p < mine.length; p += 4) {
      if (theirs[p + 3] === 0) continue;
      same = mine[p] === theirs[p] && mine[p + 1] === theirs[p + 1] && mine[p + 2] === theirs[p + 2];
    }
    if (!same) {
      fail(`(a) ${label}: frame ${i} differs from SignThis's Sender (grid ${x}×${y}, tid ${tid}, seq ${firstSeq})`);
      return;
    }
  }
  ok(`(a) ${label}: ${core.frames.length} frames, cell for cell SignThis's (grid ${x}×${y}, ${deflated ? 'deflated' : 'stored'} ${core.head.payloadLength} B)`);
}

// ---- (b) the phone's code, filmed by a computer --------------------------------

function phoneToComputer(label, bytes, name, expectFile) {
  checks++;
  const frames = Math.max(12, Math.ceil(bytes.length / 400) + 16);
  const core = coreMake(bytes, name, Math.min(frames, 400), 0x0b0b0000 + bytes.length);
  const { width: cw, height: chh, cellPx } = core.head;
  // the shell's drawing: the cell image `cellPx` times, centred on the code's own ink
  const ox = Math.floor((PHONE.width - cw * cellPx) / 2);
  const oy = Math.floor((PHONE.height - chh * cellPx) / 2);
  const receiver = new Receiver({ maxSize: MAX_FILMED_BYTES });
  let got = null;
  let refused = false;
  const ms = [];
  let n = 0;
  for (const cells of core.frames) {
    n++;
    const sample = (sx, sy) => {
      const cx = Math.floor((sx - ox) / cellPx);
      const cy = Math.floor((sy - oy) / cellPx);
      if (cx < 0 || cy < 0 || cx >= cw || cy >= chh) return [10, 13, 20];
      const o = (cy * cw + cx) * 4;
      return [cells[o], cells[o + 1], cells[o + 2]];
    };
    const img = picture(1280, 720, PHONE.width, PHONE.height, 640 / PHONE.height, 4, sample, n * 7919);
    const t0 = performance.now();
    const result = scanImage(img, 1280, 720, {
      headerHint: receiver.headerHint(),
      timeMs: n * 83,
      decodedCodewords: (header) => receiver.decodedCodewords(header, n * 83),
    });
    if (result.found) {
      const report = receiver.pushFrame(result.frame);
      refused ||= report.refusals > 0;
      if (report.file !== null) got = report.file;
    }
    ms.push(performance.now() - t0);
    if (got) break;
  }
  const mean = ms.reduce((s, v) => s + v, 0) / ms.length;
  const timing = `${mean.toFixed(1)} ms a scan (max ${Math.max(...ms).toFixed(1)})`;
  if (!expectFile) {
    if (got === null && (refused || receiver.progress()?.state === 'refused')) ok(`(d) ${label}: SignThis's receiver refused the core's code from its descriptor (${n} frames)`);
    else fail(`(d) ${label}: SignThis's receiver did not refuse (${got ? 'read it' : 'nothing'})`);
    return;
  }
  if (got === null) fail(`(b) ${label}: SignThis read nothing in ${n} frames (grid ${core.head.x}×${core.head.y}, ${cellPx} px a cell)`);
  else if (got.name !== name || !equal(got.bytes, bytes)) fail(`(b) ${label}: SignThis read ${got.name}, ${got.bytes.length} B, not the file`);
  else ok(`(b) ${label}: SignThis read ${name} from the phone's code in ${n} frames (grid ${core.head.x}×${core.head.y}, ${(cellPx * 640 / PHONE.height).toFixed(1)} webcam px a cell); ${timing}`);
}

// ---- (c) the computer's code, filmed by a phone --------------------------------

async function computerToPhone(label, bytes, name, expectFile) {
  checks++;
  const plan = planCode({ width: 2880, height: 1500, dpr: 2, mmPerCssPx: 0.25, payloadLength: bytes.length, speed: 'fast', refreshHz: 60 });
  const zlib = await import('node:zlib');
  const deflated = new Uint8Array(zlib.deflateRawSync(bytes, { level: 9 }));
  const sender = new Sender(name, bytes, { X: plan.X, Y: plan.Y, mode: MODE, eccLevel: 1, tid: (bytes.length * 2654435761) & 0xffff, firstSeq: 17, deflated });
  const renderer = new FrameRenderer(gridLayout(plan.X, plan.Y), MODE, plan.cellPx, QUIET);
  const screen = new Uint8ClampedArray(renderer.width * renderer.height * 4);
  const [sw, sh] = [renderer.width, renderer.height];
  // upright: the code's long side along the picture's short side (1440), 92 % of it
  const scale = (1440 * 0.92) / sw;
  const frames = [];
  const count = Math.min(Math.ceil((bytes.length / plan.bytesPerFrame) * 1.6) + 6, 120);
  for (let i = 0; i < count; i++) {
    renderer.draw(sender.nextFrame().cells, screen);
    const sample = (sx, sy) => {
      // bilinear over the screen
      const x0 = Math.min(sw - 2, Math.max(0, Math.floor(sx - 0.5)));
      const y0 = Math.min(sh - 2, Math.max(0, Math.floor(sy - 0.5)));
      const fx = Math.min(1, Math.max(0, sx - 0.5 - x0));
      const fy = Math.min(1, Math.max(0, sy - 0.5 - y0));
      const px = (x, y, c) => screen[(y * sw + x) * 4 + c];
      return [0, 1, 2].map((c) => (px(x0, y0, c) * (1 - fx) + px(x0 + 1, y0, c) * fx) * (1 - fy) + (px(x0, y0 + 1, c) * (1 - fx) + px(x0 + 1, y0 + 1, c) * fx) * fy);
    };
    const img = picture(1920, 1440, sw, sh, scale, 93, sample, (i + 1) * 104729);
    frames.push({ width: 1920, height: 1440, rotation: 90, timeMs: i * 50, ...i420(img, 1920, 1440) });
  }
  const read = coreRead(frames, MAX_FILMED_BYTES);
  const timing = `${read.msMean} ms a frame in the core (max ${read.msMax})`;
  if (!expectFile) {
    if (read.name === null && read.refused) ok(`(d) ${label}: the core refused SignThis's code from its descriptor (${read.frames} frames; ${timing})`);
    else fail(`(d) ${label}: the core did not refuse (${read.name ?? 'nothing'}, refused ${read.refused})`);
    return;
  }
  const px = ((1440 * 0.92) / (plan.X + 2 * QUIET)).toFixed(1);
  if (read.name === null) fail(`(c) ${label}: the core read nothing in ${read.frames} frames (grid ${plan.X}×${plan.Y}, ${px} camera px a cell, located ${read.located})`);
  else if (read.name !== name || read.bytes !== Buffer.from(bytes).toString('hex')) fail(`(c) ${label}: the core read ${read.name}, not the file`);
  else ok(`(c) ${label}: the core read ${name} from SignThis's code in ${read.frame} frames (grid ${plan.X}×${plan.Y}, ${px} camera px a cell); ${timing}`);
}

// ---- (e) the vectors ------------------------------------------------------------------

const VECTORS = join(RUST_DIR, 'crates', 'vela-core', 'tests', 'vectors', 'lumen', 'frames.json');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const hexOf = (bytes) => Buffer.from(bytes).toString('hex');

async function vectors() {
  const zlib = await import('node:zlib');
  const answers = [];
  for (const [label, bytes, deflate] of [
    ['an answer of 1,500 random bytes, stored', randomBytes(1500, 77), false],
    ['an answer of JSON text, deflated by zlib', new TextEncoder().encode(JSON.stringify({ v: 1, id: '0x' + 'ab'.repeat(16), ok: true, note: 'y'.repeat(600) })), true],
  ]) {
    const plan = planCode({ width: 2880, height: 1500, dpr: 2, mmPerCssPx: 0.25, payloadLength: bytes.length, speed: 'fast', refreshHz: 60 });
    const deflated = deflate ? new Uint8Array(zlib.deflateRawSync(bytes, { level: 9 })) : undefined;
    const tid = 0x1234 + answers.length;
    const sender = new Sender(ANSWER_FILE, bytes, { X: plan.X, Y: plan.Y, mode: MODE, eccLevel: 1, tid, firstSeq: 17, ...(deflated ? { deflated } : {}) });
    const cells = [];
    for (let i = 0; i < 3; i++) cells.push(sha(sender.nextFrame().cells));
    answers.push({ label, name: ANSWER_FILE, fileHex: hexOf(bytes), deflatedHex: deflated ? hexOf(deflated) : null, x: plan.X, y: plan.Y, cellPx: plan.cellPx, tid, firstSeq: 17, cellsSha256: cells });
  }
  const core = coreMake(json, REQUEST_FILE, 3, 0x5eed0000 + json.length);
  const request = {
    label: 'a request of JSON text as the phone shows it (1080 x 1700 px, 2.625 px a dp, 420 dpi, Slow)',
    name: REQUEST_FILE,
    fileHex: hexOf(json),
    seed: 0x5eed0000 + json.length,
    area: PHONE,
    ...core.head,
    rgbaSha256: core.frames.map(sha),
  };
  return JSON.stringify({ source: `SignThis ${commit} src/lumen (Sender) and the core's lumen::Code; written by rust/scripts/lumen-crosscheck.mjs --write`, signthisAnswers: answers, coreRequest: request }, null, 2) + '\n';
}

// ---- the runs ---------------------------------------------------------------------

const sizes = [200, 1500, 4096, 16384, 49152, 65536];
const json = new TextEncoder().encode(
  JSON.stringify({ v: 1, id: '0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60', method: 'get', rpId: 'getvela.app', challenge: { op: 'eip712', note: 'x'.repeat(900) } }),
);
// LUMEN_ONLY=bc runs only those parts (while measuring); every part by default
const only = (part) => !process.env.LUMEN_ONLY || process.env.LUMEN_ONLY.includes(part);
console.log('(a) the core makes the frames SignThis makes');
if (only('a')) {
  sameFrames(`JSON ${json.length} B`, json, REQUEST_FILE);
  for (const n of sizes) sameFrames(`${n} B`, randomBytes(n, n + 1), REQUEST_FILE);
}
console.log('(b) the phone shows, the computer films');
if (only('b')) {
  phoneToComputer(`JSON ${json.length} B`, json, REQUEST_FILE, true);
  for (const n of sizes) phoneToComputer(`${n} B`, randomBytes(n, n + 3), REQUEST_FILE, true);
}
console.log('(c) the computer shows, the phone films');
if (only('c')) for (const n of sizes) await computerToPhone(`${n} B`, randomBytes(n, n + 5), ANSWER_FILE, true);
console.log('(d) past the limit');
if (only('d')) {
  phoneToComputer('65,537 B', randomBytes(65537, 9), REQUEST_FILE, false);
  await computerToPhone('65,537 B', randomBytes(65537, 11), ANSWER_FILE, false);
}

console.log('(e) the vectors the core reads');
if (only('e')) {
  checks++;
  const want = await vectors();
  if (process.argv.includes('--write')) {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(dirname(VECTORS), { recursive: true });
    writeFileSync(VECTORS, want);
    ok('(e) wrote tests/vectors/lumen/frames.json');
  } else {
    let have = '';
    try {
      have = readFileSync(VECTORS, 'utf8');
    } catch {}
    if (have === want) ok('(e) tests/vectors/lumen/frames.json is what this SignThis and this core make');
    else fail('(e) tests/vectors/lumen/frames.json is stale: run with --write');
  }
}

rmSync(work, { recursive: true, force: true });
console.log(`\n${checks - failures} of ${checks} checks passed`);
process.exit(failures === 0 ? 0 : 1);
