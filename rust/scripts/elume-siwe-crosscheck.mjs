#!/usr/bin/env bun
/**
 * Spec 110 I3: run the sign-in messages the core builds for Elume
 * (`crates/vela-core/tests/vectors/elume/siwe.json`, written by
 * `cargo test -p vela-core --test elume_link`) through Elume's OWN code, so
 * that agreement is not the core agreeing with itself:
 *
 *   (a) `formatSiwe` (`src/lib/server/siwe.ts`) writes, from the same
 *       values — the nonce answer's domain, URI, chain, nonce, Issued At and
 *       (as the core adds it) its end as Expiration Time; the address; the
 *       app; `clientResources(installation, label)` — exactly the core's
 *       text, byte for byte;
 *   (b) `parseSiwe` reads the core's text back to those values, with the
 *       statement's app `Vela Wallet` and the resources in their order;
 *   (c) `siweHash` is the core's EIP-191 hash (what the account's
 *       `SafeMessage` is over);
 *   (d) the installation and the label pass the exchange's own rules
 *       (`INSTALLATION`, `checkLabel` in `src/lib/server/clients.ts`).
 *
 *   ELUME_DIR=/path/to/elume.dev bun rust/scripts/elume-siwe-crosscheck.mjs
 *
 * Read only: imports Elume's files where they are and writes nothing there.
 * Elume's working tree is the product (it may hold uncommitted work), so a
 * dirty tree is not refused: the script prints the commit and the SHA-256 of
 * each file it imported, so a run names exactly what it checked against.
 */

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RUST_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const VECTORS = join(RUST_DIR, 'crates', 'vela-core', 'tests', 'vectors', 'elume', 'siwe.json');

const dir = process.env.ELUME_DIR;
if (!dir) {
  console.error('ELUME_DIR must name an Elume checkout (e.g. /path/to/elume.dev)');
  process.exit(2);
}
// `--no-optional-locks`: `git status` must not refresh Elume's index (a write).
const git = (...args) =>
  execFileSync('git', ['--no-optional-locks', '-C', dir, ...args], { encoding: 'utf8' }).trim();
const files = ['src/lib/server/siwe.ts', 'src/lib/server/clients.ts', 'src/lib/airkeys/typed-data.ts'];
const sha = (file) => createHash('sha256').update(readFileSync(join(dir, file))).digest('hex');
const dirty = git('status', '--porcelain', '--', ...files);
console.log(`Elume ${git('rev-parse', 'HEAD')} (${dir}); Bun ${Bun.version}`);
for (const file of files) console.log(`  ${file} sha256 ${sha(file)}`);
console.log(dirty === '' ? '  (those files as committed)' : `  working tree:\n${dirty}`);

const siwe = await import(pathToFileURL(join(dir, 'src', 'lib', 'server', 'siwe.ts')).href);
const clients = await import(pathToFileURL(join(dir, 'src', 'lib', 'server', 'clients.ts')).href);

const { cases } = JSON.parse(readFileSync(VECTORS, 'utf8'));
let failures = 0;
const fail = (name, what) => {
  failures += 1;
  console.error(`FAIL ${name}: ${what}`);
};

for (const c of cases) {
  const n = c.nonceAnswer;
  const values = {
    domain: n.domain,
    address: c.address,
    app: c.app,
    uri: n.uri,
    chainId: n.chainId,
    nonce: n.nonce,
    issuedAt: n.issuedAt,
    expirationTime: n.expiresAt,
    notBefore: null,
    requestId: null,
    resources: siwe.clientResources(c.installation, c.label)
  };
  // (a) the same text from the same values
  const written = siwe.formatSiwe(values);
  if (written !== c.message) fail(c.name, `formatSiwe writes\n${JSON.stringify(written)}\nthe core\n${JSON.stringify(c.message)}`);
  // (b) read back to them
  let parsed = null;
  try {
    parsed = siwe.parseSiwe(c.message);
  } catch (error) {
    fail(c.name, `parseSiwe refuses it: ${error.rule} ${error.message}`);
  }
  if (parsed) {
    for (const [key, want] of Object.entries({ ...values, statement: `Let this ${c.app} use your Elume account.`, version: '1' })) {
      const have = parsed[key];
      if (JSON.stringify(have) !== JSON.stringify(want)) fail(c.name, `${key}: parsed ${JSON.stringify(have)}, want ${JSON.stringify(want)}`);
    }
    if (!siwe.STATEMENT.test(parsed.statement) || !siwe.APP_NAME.test(parsed.app)) fail(c.name, 'statement or app name');
  }
  // (c) the hash the account signs
  const hash = siwe.siweHash(c.message);
  if (hash.toLowerCase() !== c.eip191.toLowerCase()) fail(c.name, `siweHash ${hash}, the core ${c.eip191}`);
  // (d) the exchange's own rules for the installation and the label
  if (!clients.INSTALLATION.test(c.installation)) fail(c.name, `installation ${c.installation} refused`);
  try {
    clients.checkLabel(c.label);
  } catch (error) {
    fail(c.name, `label ${JSON.stringify(c.label)} refused: ${error.message}`);
  }
  if (failures === 0) console.log(`ok  ${c.name}`);
}

if (failures > 0) {
  console.error(`${failures} failure(s) in ${cases.length} cases`);
  process.exit(1);
}
console.log(`${cases.length} cases: the core's messages are Elume's, byte for byte`);
