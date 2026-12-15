#!/usr/bin/env bun
/**
 * Spec 110 I1: run the SignThis requests vela-core builds through SignThis's
 * OWN page code, so that agreement is not merely the core agreeing with
 * itself.
 *
 * For every case of `crates/vela-core/tests/vectors/signthis/requests.json`
 * and `ceremonies.json` (written by `cargo test --test signthis_requests`),
 * the request's exact bytes go through SignThis's `prepare(bytes, rpId)`
 * (`src/core/request.ts`): the strict parse of SPEC §1–§3, the recipe
 * evaluation, every refusal of SPEC §5 (`analyse`), and the comparison with
 * `expect`. A case passes only when the page
 *
 *   (a) refuses none of them — no `malformed`, `unsupported`, `refused`,
 *       `wrong_rp` or `mismatch` — and
 *   (b) builds exactly the challenge the core computed (`expect`), and
 *       reports the same `id` and the `requestHash` of those bytes;
 *
 * and, the other way round, the same request with one bit of `expect`
 * flipped is answered `mismatch`: the comparison is real.
 *
 * It also checks that `tests/vectors/signthis/recipes.json` (which the Rust
 * test evaluator is held to) is byte for byte SignThis's `vectors/recipes.json`,
 * and that every answer the Rust tests accept (`answers.json`) is exactly what
 * SignThis's own `getAnswer` / `createAnswer` return for the same
 * authenticator output; and that every request SignThis keeps among its own
 * vectors as produced by Vela (`vectors/vela/*.json`) is byte for byte the
 * same-named case of `requests.json`.
 *
 * SignThis runs on Bun only (no other dependency), so this script does too:
 *
 *   SIGNTHIS_DIR=/path/to/signthis.dev bun rust/scripts/signthis-crosscheck.mjs
 *
 * It refuses to run over a SignThis checkout whose `src/core` or `vectors`
 * has uncommitted changes, and prints the commit it ran against.
 *
 * Last run (2026-12-03): SignThis `ef41de2` (its page is `25768ce`'s,
 * H = 624cc5a6…, the version the core opens; the answers carry that
 * version), Bun 1.4.4 — 36 of 36 checks pass (17 requests, 17 answers, 2 of
 * SignThis's vectors/vela).
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Spec 114: each request names its own rpId (`signthis.getvela.app` for every
// new key); the page serves the rpId the request names.
const rpOf = (request) => JSON.parse(request).rpId;
const RUST_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const VECTORS = join(RUST_DIR, 'crates', 'vela-core', 'tests', 'vectors', 'signthis');

const dir = process.env.SIGNTHIS_DIR;
if (!dir) {
  console.error('SIGNTHIS_DIR must name a SignThis checkout (e.g. /path/to/signthis.dev)');
  process.exit(2);
}

const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'src/core', 'vectors');
if (dirty !== '') {
  console.error(`SignThis ${commit}: src/core or vectors has uncommitted changes:\n${dirty}`);
  process.exit(2);
}
console.log(`SignThis ${commit} (${dir}), src/core and vectors clean; Bun ${Bun.version}`);

const core = await import(pathToFileURL(join(dir, 'src', 'core', 'index.ts')).href);
const { prepare, RequestError, bytesToHex } = core;

let failures = 0;
const fail = (line) => {
  failures++;
  console.log(`  FAIL ${line}`);
};

// The Rust evaluator's vectors are SignThis's, byte for byte.
const ours = readFileSync(join(VECTORS, 'recipes.json'));
const theirs = readFileSync(join(dir, 'vectors', 'recipes.json'));
if (Buffer.compare(ours, theirs) === 0) {
  console.log(`recipes.json: identical to SignThis vectors/recipes.json (${theirs.length} bytes)`);
} else {
  fail('tests/vectors/signthis/recipes.json differs from SignThis vectors/recipes.json');
}

const sha256 = (bytes) => new Bun.CryptoHasher('sha256').update(bytes).digest('hex');

function check(file) {
  const { cases } = JSON.parse(readFileSync(join(VECTORS, file), 'utf8'));
  console.log(`${file}: ${cases.length} cases`);
  for (const c of cases) {
    const bytes = new TextEncoder().encode(c.request);
    let prepared;
    try {
      prepared = prepare(bytes, rpOf(c.request));
    } catch (error) {
      if (error instanceof RequestError) {
        fail(`${c.name}: the page answers ${error.code} / ${error.reason} (${error.message})`);
        continue;
      }
      throw error;
    }
    const challenge = bytesToHex(prepared.challenge);
    const id = JSON.parse(c.request).id;
    if (challenge !== c.expect) {
      fail(`${c.name}: the page built ${challenge}, the core expects ${c.expect}`);
      continue;
    }
    if (prepared.id !== id || prepared.requestHash !== `0x${sha256(bytes)}`) {
      fail(`${c.name}: id or requestHash differ (${prepared.id}, ${prepared.requestHash})`);
      continue;
    }
    // The comparison is real: one bit of `expect` flipped is a mismatch.
    const tampered = JSON.parse(c.request);
    const last = parseInt(tampered.params.expect.slice(-1), 16) ^ 1;
    tampered.params.expect = tampered.params.expect.slice(0, -1) + last.toString(16);
    try {
      prepare(new TextEncoder().encode(JSON.stringify(tampered)), rpOf(c.request));
      fail(`${c.name}: a flipped expect was not refused`);
      continue;
    } catch (error) {
      if (!(error instanceof RequestError) || error.code !== 'mismatch') {
        fail(`${c.name}: a flipped expect gave ${error.code ?? error}, not mismatch`);
        continue;
      }
    }
    const findings = prepared.view.findings.map((f) => f.kind ?? f.type ?? JSON.stringify(f)).join(',');
    console.log(
      `  ok   ${c.name.padEnd(44)} ${prepared.method} ${prepared.view.fingerprint}` +
        ` opaque=${prepared.view.opaque}${findings ? ` findings=${findings}` : ''}`,
    );
  }
  return cases.length;
}

/** SignThis's own copies of Vela requests (vectors/vela/) are Vela's bytes. */
function checkVelaVectors() {
  const where = join(dir, 'vectors', 'vela');
  if (!existsSync(where)) return 0;
  const ours = new Map(JSON.parse(readFileSync(join(VECTORS, 'requests.json'), 'utf8')).cases.map((c) => [c.name, c]));
  const files = readdirSync(where).filter((f) => f.endsWith('.json')).sort();
  console.log(`SignThis vectors/vela: ${files.length} requests`);
  for (const file of files) {
    const theirs = JSON.parse(readFileSync(join(where, file), 'utf8'));
    const mine = ours.get(theirs.name);
    if (mine === undefined) fail(`${file}: no case ${theirs.name} in requests.json`);
    else if (mine.request !== theirs.request || mine.expect !== theirs.expect) fail(`${file}: not the bytes vela-core builds for ${theirs.name}`);
    else console.log(`  ok   ${theirs.name.padEnd(44)} identical (${mine.request.length} bytes)`);
  }
  return files.length;
}

/** Compact JSON with sorted keys: two answers are the same when these are. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Each answer the Rust tests accept (answers.json) is exactly what SignThis's
 * own getAnswer / createAnswer return for the same authenticator output: the
 * answer check reads the fields the page writes, in the form it writes them.
 */
function checkAnswers(file) {
  const { cases } = JSON.parse(readFileSync(join(VECTORS, file), 'utf8'));
  const { createAnswer, getAnswer, hexToBytes } = core;
  const bytesOrNull = (hex) => (hex === null ? null : hexToBytes(hex));
  console.log(`${file}: ${cases.length} answers`);
  for (const c of cases) {
    const prepared = prepare(new TextEncoder().encode(c.request), rpOf(c.request));
    const ours = JSON.parse(c.answer);
    let theirs;
    if (ours.result.assertion) {
      const a = ours.result.assertion;
      theirs = getAnswer(prepared, ours.signer, {
        challenge: prepared.challenge,
        credentialId: hexToBytes(a.credentialId),
        authenticatorData: hexToBytes(a.authenticatorData),
        clientDataJSON: hexToBytes(a.clientDataJSON),
        signature: hexToBytes(a.signature),
        userHandle: bytesOrNull(a.userHandle),
        attachment: a.attachment,
      });
    } else {
      const k = ours.result.credential;
      theirs = createAnswer(prepared, ours.signer, {
        id: hexToBytes(k.id),
        alg: k.alg,
        publicKey: bytesOrNull(k.publicKey),
        attestationObject: hexToBytes(k.attestationObject),
        clientDataJSON: hexToBytes(k.clientDataJSON),
        transports: k.transports,
        attachment: k.attachment,
        discoverable: k.discoverable,
      });
    }
    if (canonical(theirs) === canonical(ours)) {
      console.log(`  ok   ${c.name.padEnd(44)} the page's own ${ours.result.assertion ? 'getAnswer' : 'createAnswer'}`);
    } else {
      fail(`${c.name}: SignThis answers ${canonical(theirs)}\n         the tests accept ${canonical(ours)}`);
    }
  }
  return cases.length;
}

const total = check('requests.json') + check('ceremonies.json') + checkAnswers('answers.json') + checkVelaVectors();
console.log(failures === 0 ? `PASS: ${total} of ${total} checks` : `FAILED: ${failures} problem(s) in ${total} checks`);
process.exit(failures === 0 ? 0 : 1);
