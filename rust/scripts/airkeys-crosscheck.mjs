#!/usr/bin/env node
/**
 * Spec 110 I4: the core's AirKeys exchange (`vela_core::airkeys` and
 * `vela_core::lumen`, through the example `airkeys_crosscheck`, the code every
 * shell runs) against AirKeys' OWN code and vectors, read only, so that
 * agreement is not the core agreeing with itself:
 *
 *   (a) AirKeys' §10 vectors: for each Safe transaction among them, the
 *       core's request for the same transaction is reviewed and signed by
 *       AirKeys' signer (`core/wallet/examples/sign.rs`, the phone's signing
 *       path), which shows "Safe transaction" and the core's eight digits;
 *       its reply has the vector's digest and signature, and the core takes
 *       it as the owner's `ecdsa` approval;
 *   (b) the same for random Safe transactions (chains up to and past 2^53,
 *       calls and delegatecalls, data up to 3 KB, quantities up to 2^256 − 1,
 *       refunds), so the core's spelling is never one AirKeys refuses;
 *   (c) another phrase's reply to the same request: AirKeys signs only for
 *       the account it derives, and the core drops what another account
 *       signed;
 *   (d) `accounts`: AirKeys' message for EVM accounts #0–#3, Bitcoin ones,
 *       and both: the core reads exactly the EVM accounts;
 *   (e) wallet → phone: the core's code for a request, drawn as the web
 *       wallet draws it (each cell `cellPx` pixels, nearest), saved as
 *       screenshots and read by AirKeys' `read_screens`: exactly the
 *       request's bytes;
 *   (f) by camera, both ways, with AirKeys' phone app itself (its
 *       `AirkeysCore`, `core/app`, as a library: `airkeys-phone.rs`, a
 *       stand-in phone built here): the phone shows its accounts and the
 *       core's reader reads them from the video; the core's code for a
 *       request, filmed into a video, is read by the phone app's own camera
 *       path, reviewed (the core's digits) and signed; the phone shows its
 *       reply, and the core's reader reads it and the core takes it.
 *
 * (g) `--write` writes `crates/vela-core/tests/vectors/airkeys/answers.json`:
 *     the core's requests for three transactions with AirKeys' replies, which
 *     the core's tests check without AirKeys present.
 *
 *   AIRKEYS_DIR=/path/to/airkeys node rust/scripts/airkeys-crosscheck.mjs [--write]
 *
 * AirKeys is built with its own toolchain into `rust/target/airkeys-crosscheck`
 * (never into its checkout, `--locked`); a checkout whose `core/` has
 * uncommitted changes is refused. The phrases are test phrases: AirKeys'
 * vectors' (`abandon … about`) and its end-to-end checks' (`test … junk`).
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const RUST_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const dir = process.env.AIRKEYS_DIR;
if (!dir) {
	console.error('AIRKEYS_DIR must name an AirKeys checkout (e.g. /path/to/airkeys)');
	process.exit(2);
}
const WRITE = process.argv.includes('--write');
const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'core');
if (dirty !== '') {
	console.error(`AirKeys ${commit}: core/ has uncommitted changes:\n${dirty}`);
	process.exit(2);
}
console.log(`AirKeys ${commit} (${dir}), core/ clean; Node ${process.version}`);

const TARGET = join(RUST_DIR, 'target', 'airkeys-crosscheck');
console.log('building AirKeys\' sign and read_screens (release, into rust/target/airkeys-crosscheck)…');
execFileSync(
	'cargo',
	['build', '--release', '-q', '--locked', '-p', 'airkeys-wallet', '--example', 'sign', '-p', 'airkeys-app', '--example', 'read_screens'],
	{ cwd: join(dir, 'core'), stdio: 'inherit', env: { ...process.env, CARGO_TARGET_DIR: TARGET } }
);
// The stand-in phone: AirKeys' phone app core as a library, built here (its
// manifest names the checkout by path; AirKeys' own lock pins its crates).
const PHONE_DIR = join(TARGET, 'airkeys-phone');
mkdirSync(join(PHONE_DIR, 'src'), { recursive: true });
writeFileSync(
	join(PHONE_DIR, 'Cargo.toml'),
	`[package]\nname = "airkeys-phone"\nversion = "0.0.0"\nedition = "2024"\npublish = false\n\n[workspace]\n\n[dependencies]\nairkeys-app = { path = ${JSON.stringify(join(dir, 'core', 'app'))} }\nserde_json = "1"\n`
);
copyFileSync(join(RUST_DIR, 'scripts', 'airkeys-phone.rs'), join(PHONE_DIR, 'src', 'main.rs'));
copyFileSync(join(dir, 'core', 'Cargo.lock'), join(PHONE_DIR, 'Cargo.lock'));
const toolchain = /channel = "([^"]+)"/.exec(readFileSync(join(dir, 'core', 'rust-toolchain.toml'), 'utf8'))[1];
console.log(`building the stand-in phone (AirKeys' core/app, toolchain ${toolchain})…`);
execFileSync('cargo', [`+${toolchain}`, 'build', '--release', '-q', '--offline'], {
	cwd: PHONE_DIR,
	stdio: 'inherit',
	env: { ...process.env, CARGO_TARGET_DIR: TARGET }
});
const PHONE = join(TARGET, 'release', 'airkeys-phone');
console.log('building the core example (release)…');
execFileSync('cargo', ['build', '--release', '-q', '-p', 'vela-core', '--features', 'lumen', '--example', 'airkeys_crosscheck'], {
	cwd: RUST_DIR,
	stdio: 'inherit'
});
const AK = (name) => join(TARGET, 'release', 'examples', name);
const CORE = join(RUST_DIR, 'target', 'release', 'examples', 'airkeys_crosscheck');
const work = mkdtempSync(join(tmpdir(), 'airkeys-crosscheck-'));

const vectors = JSON.parse(readFileSync(join(dir, 'core/wallet/tests/data/evm-sign-vectors.json'), 'utf8'));
const PHRASE = vectors.recoveryPhrase;
const OTHER = 'test test test test test test test test test test test junk';
const SAFE_VECTORS = ['safeTokenTransfer', 'safeMultiSend', 'safeLongData', 'safeEthWithRefund', 'safeAddOwner'];

let failures = 0;
let checks = 0;
const check = (ok, what) => {
	checks++;
	if (!ok) {
		failures++;
		console.log(`FAIL ${what}`);
	}
};

const core = (...args) => execFileSync(CORE, args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
/** AirKeys' signer (`sign`): its review on stderr, its reply on stdout, a non-zero status when it refuses. */
function signWith(input, phrase = PHRASE) {
	const r = spawnSync(AK('sign'), [], { input, env: { ...process.env, AIRKEYS_PHRASE: phrase }, maxBuffer: 1 << 26 });
	return { status: r.status, stdout: r.stdout.toString().trim(), stderr: r.stderr.toString() };
}
const accountOf = (phrase, index) =>
	JSON.parse(execFileSync(AK('sign'), ['accounts', 'evm', String(index)], { env: { ...process.env, AIRKEYS_PHRASE: phrase } }).toString()).accounts[0];

function ask(account, chainId, safe, tx, random = randomBytes(16).toString('hex')) {
	const out = JSON.parse(core('ask', random, JSON.stringify({ index: account.index, address: account.address }), String(chainId), safe, JSON.stringify(tx)));
	if (!out.ok) throw new Error(`the core refused to ask: ${JSON.stringify(out.error)}`);
	return out.ok;
}
function judge(pending, bytes) {
	const p = join(work, 'pending.json');
	const f = join(work, 'filmed.bin');
	writeFileSync(p, JSON.stringify(pending));
	writeFileSync(f, bytes);
	return JSON.parse(core('judge', p, f)).ok;
}

// ---------------------------------------------------------------- (a) the vectors

const q = (v) => (typeof v === 'number' ? String(v) : v);
function safeTxOf(name) {
	const v = vectors.valid.find((x) => x.name === name);
	const td = JSON.parse(v.request).typedData;
	const m = td.message;
	const chain = q(td.domain.chainId);
	return {
		vector: v,
		chainId: chain.startsWith('0x') ? Number(BigInt(chain)) : Number(chain),
		safe: td.domain.verifyingContract,
		tx: {
			to: m.to,
			value: q(m.value),
			data: m.data,
			operation: m.operation,
			safeTxGas: q(m.safeTxGas),
			baseGas: q(m.baseGas),
			gasPrice: q(m.gasPrice),
			gasToken: m.gasToken,
			refundReceiver: m.refundReceiver,
			nonce: q(m.nonce)
		}
	};
}

const owner = accountOf(PHRASE, 0);
check(owner.address === vectors.account.address, `AirKeys derives the vectors' account #0 (${owner.address})`);
const kept = [];
for (const name of SAFE_VECTORS) {
	const { vector, chainId, safe, tx } = safeTxOf(name);
	const pending = ask(owner, chainId, safe, tx);
	check(pending.safeTxHash === vector.digest, `(a) ${name}: the core's digest is the vector's`);
	check(pending.digits === vector.digits, `(a) ${name}: the core's digits are the vector's`);
	const r = signWith(pending.request, PHRASE);
	check(r.status === 0, `(a) ${name}: AirKeys signs the core's request (${r.stderr.split('\n')[0]})`);
	if (r.status !== 0) continue;
	check(r.stderr.startsWith(`Safe transaction · compare ${pending.digits}`), `(a) ${name}: AirKeys shows a Safe transaction and the core's digits`);
	const reply = JSON.parse(r.stdout);
	check(reply.id === pending.id && reply.digest === vector.digest && reply.signature === vector.signature, `(a) ${name}: AirKeys' reply has the vector's digest and signature`);
	const judged = judge(pending, Buffer.from(r.stdout));
	check(judged.kind === 'approved' && judged.approval.owner === owner.address && judged.approval.signature === vector.signature, `(a) ${name}: the core takes it as the owner's approval`);
}

// ---------------------------------------------------------------- (b) random transactions

let seed = 0x1234567;
const rnd = (n) => {
	seed = (seed * 1103515245 + 12345) >>> 0;
	return seed % n;
};
const bytesHex = (n) => Array.from({ length: n }, () => rnd(256).toString(16).padStart(2, '0')).join('');
const anAddress = (zeroish) => (zeroish && rnd(2) ? '0x' + '00'.repeat(20) : '0x' + bytesHex(20));
const quantity = () =>
	[() => '0', () => String(rnd(1_000_000)), () => '0x' + bytesHex(1 + rnd(32)).replace(/^0+(?=.)/, ''), () => (2n ** 256n - 1n).toString()][rnd(4)]();
const CHAINS = [1, 10, 100, 137, 8453, 42161, 11155111, 5042002, 2 ** 53 - 1, 2 ** 53 + 6];
let randomOk = 0;
for (let i = 0; i < 40; i++) {
	const chainId = CHAINS[i % CHAINS.length];
	const tx = {
		to: anAddress(false),
		value: quantity(),
		data: '0x' + bytesHex([0, 4, 36, 68, 300, 3000][rnd(6)]),
		operation: rnd(2),
		safeTxGas: rnd(3) ? '0' : quantity(),
		baseGas: rnd(3) ? '0' : quantity(),
		gasPrice: rnd(3) ? '0' : quantity(),
		gasToken: anAddress(true),
		refundReceiver: anAddress(true),
		nonce: String(rnd(10_000))
	};
	const safe = anAddress(false);
	let pending;
	try {
		pending = ask(owner, chainId, safe, tx);
	} catch (e) {
		check(false, `(b) #${i}: ${e.message}`);
		continue;
	}
	const r = signWith(pending.request, PHRASE);
	if (r.status !== 0) {
		check(false, `(b) #${i} (chain ${chainId}): AirKeys refused the core's request: ${r.stderr.trim()}`);
		continue;
	}
	const reply = JSON.parse(r.stdout);
	const shows = r.stderr.startsWith(`Safe transaction · compare ${pending.digits}`);
	const same = reply.digest === pending.safeTxHash;
	const judged = judge(pending, Buffer.from(r.stdout));
	check(shows && same && judged.kind === 'approved', `(b) #${i} (chain ${chainId}, op ${tx.operation}, ${(tx.data.length - 2) / 2} B): the same digest, the core's digits, taken`);
	if (shows && same && judged.kind === 'approved') randomOk++;
	if (WRITE && kept.length < 3 && [0, 5, 13].includes(i)) kept.push({ chainId, safe, tx, pending, reply: r.stdout });
}
console.log(`(b) ${randomOk}/40 random Safe transactions signed by AirKeys and taken by the core`);

// ---------------------------------------------------------------- (c) another phrase

{
	const { chainId, safe, tx } = safeTxOf('safeTokenTransfer');
	const stranger = accountOf(OTHER, 0);
	const random = randomBytes(16).toString('hex');
	const mine = ask(owner, chainId, safe, tx, random);
	const theirs = ask(stranger, chainId, safe, tx, random);
	const refused = signWith(mine.request, OTHER);
	check(refused.status !== 0, `(c) AirKeys refuses to sign for an account it does not derive (${refused.stderr.trim().split('\n').at(-1)})`);
	const signed = signWith(theirs.request, OTHER);
	check(signed.status === 0, '(c) the other phrase signs its own request');
	const judged = judge(mine, Buffer.from(signed.stdout));
	check(judged.kind === 'dropped' && judged.why === 'no_match', `(c) its reply to the same id is not this owner's: ${JSON.stringify(judged)}`);
}

// ---------------------------------------------------------------- (d) accounts

{
	const run = (...args) => execFileSync(AK('sign'), args, { env: { ...process.env, AIRKEYS_PHRASE: PHRASE } }).toString();
	const evm = run('accounts', 'evm', '0', '1', '2', '3');
	const btc = run('accounts', 'bitcoin', '0', '1');
	const read = (text) => {
		const f = join(work, 'accounts.json');
		writeFileSync(f, text);
		const r = JSON.parse(core('accounts', f));
		return r.ok ? { ok: r.ok.map((a) => ({ index: a.index, address: a.address })) } : r;
	};
	const expected = JSON.parse(evm).accounts.map((a) => ({ index: a.index, address: a.address }));
	check(JSON.stringify(read(evm).ok) === JSON.stringify(expected), '(d) the core reads AirKeys\' EVM accounts #0–#3, in order');
	check(read(btc).error === 'no_evm', '(d) Bitcoin accounts alone: no EVM account');
	const both = JSON.stringify({ airkeys: 1, type: 'accounts', accounts: [...JSON.parse(btc).accounts, ...JSON.parse(evm).accounts] });
	check(JSON.stringify(read(both).ok) === JSON.stringify(expected), '(d) both networks: the EVM accounts');
}

// ---------------------------------------------------------------- (e) wallet → phone, by screenshots

function png(width, height, rgba) {
	const chunk = (type, data) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length);
		const td = Buffer.concat([Buffer.from(type), data]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(td) >>> 0);
		return Buffer.concat([len, td, crc]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0);
	ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8;
	ihdr[9] = 6;
	const raw = Buffer.alloc((width * 4 + 1) * height);
	for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
	return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** The frames the core makes, each drawn `cellPx` pixels a cell (nearest), as the web wallet draws them. */
function screenshots(framesFile, prefix) {
	const all = readFileSync(framesFile);
	const nl = all.indexOf(10);
	const head = JSON.parse(all.subarray(0, nl).toString());
	const size = head.width * head.height * 4;
	const files = [];
	for (let n = 0; n < head.frames; n++) {
		const f = all.subarray(nl + 1 + n * size, nl + 1 + (n + 1) * size);
		const k = head.cellPx;
		const W = head.width * k;
		const H = head.height * k;
		const out = Buffer.alloc(W * H * 4);
		for (let y = 0; y < H; y++)
			for (let x = 0; x < W; x++) f.copy(out, (y * W + x) * 4, (((y / k) | 0) * head.width + ((x / k) | 0)) * 4, (((y / k) | 0) * head.width + ((x / k) | 0)) * 4 + 4);
		const file = join(work, `${prefix}-${n}.png`);
		writeFileSync(file, png(W, H, out));
		files.push(file);
	}
	return { head, files };
}
for (const [name, area] of [
	['safeTokenTransfer', ['2880', '1500', '2', '0.125']],
	['safeLongData', ['1170', '1900', '3', '0.055']]
]) {
	const { chainId, safe, tx } = safeTxOf(name);
	const pending = ask(owner, chainId, safe, tx);
	const p = join(work, 'pending.json');
	writeFileSync(p, JSON.stringify(pending));
	const out = join(work, 'frames.bin');
	core('code', p, ...area, '12', out);
	const { head, files } = screenshots(out, name);
	let read = '';
	try {
		read = execFileSync(AK('read_screens'), files, { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
	} catch (e) {
		read = `(not read) ${e.stderr}`;
	}
	check(read === pending.request, `(e) ${name}: AirKeys' read_screens reads the core's code (${head.gridX}×${head.gridY} cells, ${head.cellPx} px a cell) as exactly the request`);
}

// ---------------------------------------------------------------- (f) by camera, with AirKeys' phone app

/** The core's code frames as a camera filming the screen: 1280×720 at 30 a second, 4:2:0. */
function filmed(framesFile, out) {
	const all = readFileSync(framesFile);
	const nl = all.indexOf(10);
	const head = JSON.parse(all.subarray(0, nl).toString());
	const size = head.width * head.height * 4;
	const [W, H] = [1280, 720];
	const s = Math.max(1, Math.floor((H * 0.85) / Math.max(head.width, head.height)));
	const [ox, oy] = [(W - head.width * s) >> 1, (H - head.height * s) >> 1];
	const chunks = [Buffer.from(`YUV4MPEG2 W${W} H${H} F30:1 Ip A1:1 C420jpeg\n`)];
	for (let capture = 0; capture < Math.ceil((head.frames * 30) / head.fps); capture++) {
		const n = Math.min(head.frames - 1, Math.floor((capture * head.fps) / 30));
		const f = all.subarray(nl + 1 + n * size, nl + 1 + (n + 1) * size);
		const rgb = (x, y) => {
			const cx = Math.floor((x - ox) / s);
			const cy = Math.floor((y - oy) / s);
			if (x < ox || y < oy || cx >= head.width || cy >= head.height) return [20, 22, 26];
			const i = (cy * head.width + cx) * 4;
			return [f[i], f[i + 1], f[i + 2]];
		};
		const yuv = Buffer.alloc((W * H * 3) / 2);
		for (let y = 0; y < H; y++)
			for (let x = 0; x < W; x++) {
				const [r, g, b] = rgb(x, y);
				yuv[y * W + x] = 0.299 * r + 0.587 * g + 0.114 * b;
			}
		for (let y = 0; y < H / 2; y++)
			for (let x = 0; x < W / 2; x++) {
				const [r, g, b] = rgb(x * 2, y * 2);
				yuv[W * H + y * (W / 2) + x] = Math.max(0, Math.min(255, 128 - 0.168736 * r - 0.331264 * g + 0.5 * b));
				yuv[W * H + (W * H) / 4 + y * (W / 2) + x] = Math.max(0, Math.min(255, 128 + 0.5 * r - 0.418688 * g - 0.081312 * b));
			}
		chunks.push(Buffer.from('FRAME\n'), yuv);
	}
	writeFileSync(out, Buffer.concat(chunks));
}

{
	const video = join(work, 'phone.y4m');
	const shownAccounts = execFileSync(PHONE, ['accounts', video], { env: { ...process.env, AIRKEYS_PHRASE: PHRASE } }).toString().trim();
	const readAccounts = JSON.parse(core('read-y4m', video));
	check(readAccounts !== null && Buffer.from(readAccounts.hex, 'hex').toString() === shownAccounts, `(f) the core's reader reads the phone app's accounts code (${readAccounts?.frames} captures)`);
	if (readAccounts) {
		const f = join(work, 'accounts.json');
		writeFileSync(f, Buffer.from(readAccounts.hex, 'hex'));
		const accounts = JSON.parse(core('accounts', f));
		check(accounts.ok?.[0]?.address === owner.address, '(f) and finds the EVM account #0 in it');
	}
	for (const name of ['safeMultiSend', 'safeLongData']) {
		const { chainId, safe, tx, vector } = safeTxOf(name);
		const pending = ask(owner, chainId, safe, tx);
		const p = join(work, 'pending.json');
		writeFileSync(p, JSON.stringify(pending));
		const frames = join(work, 'frames.bin');
		core('code', p, '2560', '1440', '2', '0.12', '40', frames);
		const wallet = join(work, 'wallet.y4m');
		filmed(frames, wallet);
		const run = spawnSync(PHONE, ['film', wallet, video], { env: { ...process.env, AIRKEYS_PHRASE: PHRASE }, maxBuffer: 1 << 26 });
		const review = run.status === 0 ? JSON.parse(run.stderr.toString().trim().split('\n').at(-1)) : null;
		check(run.status === 0, `(f) ${name}: the phone app films the core's code and signs (${run.status === 0 ? 'ok' : run.stderr.toString().trim()})`);
		if (!review) continue;
		check(review.title === 'Safe transaction' && review.digits === pending.digits, `(f) ${name}: the phone app shows a Safe transaction and the core's digits ${pending.digits}`);
		const shownReply = run.stdout.toString().trim();
		const readReply = JSON.parse(core('read-y4m', video));
		check(readReply !== null && Buffer.from(readReply.hex, 'hex').toString() === shownReply, `(f) ${name}: the core's reader reads the phone app's reply (${readReply?.frames} captures)`);
		const judged = readReply && judge(pending, Buffer.from(readReply.hex, 'hex'));
		check(judged?.kind === 'approved' && judged.approval.signature === vector.signature, `(f) ${name}: the core takes the phone app's reply as the owner's approval`);
	}
}

// ---------------------------------------------------------------- (g) vectors for the core's tests

if (WRITE) {
	const out = join(RUST_DIR, 'crates/vela-core/tests/vectors/airkeys/answers.json');
	const body = {
		about:
			"The core's AirKeys requests (spec 110 I4) for three Safe transactions, with the replies AirKeys' own signer gave them (rust/scripts/airkeys-crosscheck.mjs --write). 'random' is the request id's 16 bytes; 'request' the exact bytes the core shows; 'reply' AirKeys' evm-signed, byte for byte.",
		airkeys: commit,
		account: { index: owner.index, address: owner.address },
		phrase: PHRASE,
		cases: kept.map((k) => ({
			random: k.pending.id,
			chainId: k.chainId,
			safe: k.safe,
			tx: k.tx,
			request: k.pending.request,
			safeTxHash: k.pending.safeTxHash,
			digits: k.pending.digits,
			reply: k.reply
		}))
	};
	writeFileSync(out, JSON.stringify(body, null, 2) + '\n');
	console.log(`wrote ${out} (${kept.length} cases, sha256 ${createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 12)})`);
}

rmSync(work, { recursive: true, force: true });
console.log(`${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
