#!/usr/bin/env node
/**
 * The agent acceptance harness (spec 111 D16, part 2). See README.md beside this file.
 *
 *   node harness.mjs up                     forks, relay, SignThis ×3, directory; prints the endpoints
 *   node harness.mjs status                 what is running
 *   node harness.mjs user-sign <url>        the person opens <url>, confirms, prints the answer
 *        [--decline]                          … declines instead
 *        [--paste <file>|-]                   … opens <url> with no request and pastes the text
 *   node harness.mjs fund <address> [--chain ethereum|base] [--eth <n>] [--usdc <n>]
 *                                           the person sends coins to <address> (on the fork)
 *   node harness.mjs down                   stops everything and removes the containers
 *   node harness.mjs self-test [--keep]     up, the checks of README.md "Self-test", down
 *
 * Everything is local: the forks are anvil processes, the relay is services/vela-relay built from
 * this tree, SignThis is the pinned release rebuilt from its own commit. Nothing is ever sent to a
 * real network; the forks read public RPCs, the relay reads Binance for the ETH price.
 */

import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { concat, encodeAbiParameters, encodeFunctionData, keccak256, pad, parseAbi, parseEther, parseUnits, toHex } from 'viem';
import { acceptAnswer, b64url, checkEndpoint, urlFor } from './lib/checker.mjs';
import { CHAIN_RPCS, CHAINS, HERE, ORIGINS, PARAMS, PINNED, PORTS, RELAY_URL, ROOT, RP_ID, STATE, USDC, USDC_BALANCE_SLOT, rpcUrl } from './lib/config.mjs';
import { ensureRelease } from './lib/signthis-release.mjs';
import { userSign } from './lib/user.mjs';

const LOGS = join(STATE, 'logs');
const PIDS = join(STATE, 'pids.json');
const CONTAINERS = { redis: 'vela-agent-redis', iggy: 'vela-agent-iggy' };
const RELAY_BIN = join(ROOT, 'services/vela-relay/target/release/vela-relay');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const err = (...a) => console.error(...a);

async function rpc(url, method, params = [], headers = {}) {
	for (let attempt = 0; ; attempt++) {
		const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
		const body = await res.json();
		// A fork that met its upstream's rate limit: wait and ask again (only the forks say this).
		if (body.error && /429|rate limit/i.test(body.error.message ?? '') && attempt < 6) {
			await sleep(5000);
			continue;
		}
		if (body.error) {
			const e = new Error(`${method}: ${JSON.stringify(body.error)}`);
			e.rpc = body.error;
			throw e;
		}
		return body.result;
	}
}

const readPids = () => (existsSync(PIDS) ? JSON.parse(readFileSync(PIDS, 'utf8')) : {});
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

function startDetached(name, cmd, args, opts = {}) {
	mkdirSync(LOGS, { recursive: true });
	const out = openSync(join(LOGS, `${name}.log`), 'a');
	const child = spawn(cmd, args, { detached: true, stdio: ['ignore', out, out], ...opts });
	child.unref();
	closeSync(out);
	const pids = readPids();
	pids[name] = child.pid;
	writeFileSync(PIDS, JSON.stringify(pids, null, 2));
	return child.pid;
}

async function waitFor(label, probe, seconds = 60) {
	for (let i = 0; i < seconds * 2; i++) {
		try { if (await probe()) return; } catch {}
		await sleep(500);
	}
	throw new Error(`${label} did not come up within ${seconds} s (logs: ${LOGS})`);
}

function docker(args, { quiet = false } = {}) {
	return execFileSync('docker', args, { encoding: 'utf8', stdio: quiet ? 'ignore' : ['ignore', 'pipe', 'pipe'] });
}

// ---------------------------------------------------------------------------
// up / down / status
// ---------------------------------------------------------------------------

async function startFork(key) {
	const { chainId, port } = CHAINS[key];
	const url = rpcUrl(key);
	// VELA_FORK_RPC_<chainId> (comma-separated) first: public endpoints rate-limit a fork's bursts.
	const own = process.env[`VELA_FORK_RPC_${chainId}`]?.split(',').map((u) => u.trim()).filter(Boolean) ?? [];
	for (const upstream of [...own, ...CHAIN_RPCS[String(chainId)]]) {
		const pid = startDetached(`anvil-${key}`, 'anvil', ['--fork-url', upstream, '--port', String(port), '--host', '127.0.0.1', '--hardfork', 'osaka',
			'--block-time', '2', '--retries', '20', '--fork-retry-backoff', '1000', '--silent']);
		try {
			await waitFor(`anvil ${key}`, async () => Number(await rpc(url, 'eth_chainId')) === chainId, 30);
			err(`  ${CHAINS[key].name}: ${url} (chain ${chainId}, forked from ${new URL(upstream).host})`);
			return;
		} catch {
			try { process.kill(pid); } catch {}
			err(`  could not fork ${upstream}; trying the next`);
		}
	}
	throw new Error(`no public RPC of chain ${chainId} could be forked`);
}

/**
 * Loads what an operation touches into each fork's cache, so that the relay's reads (5 s each by default,
 * VELA-RELAY-API-001 §2) do not wait on the fork's upstream: the account contracts, then one real
 * estimate and one quote through the relay (the worked example's), retried while the relay says
 * "temporarily unavailable". An account the agent makes is still new to the fork: its first relay
 * call may meet the same answer, which the agent retries (A.13).
 */
async function warm(key) {
	const url = rpcUrl(key);
	const { chainId } = CHAINS[key];
	await Promise.all(Object.values(PARAMS.contracts).map((c) => rpc(url, 'eth_getCode', [c.address, 'latest'])));
	const w = JSON.parse(readFileSync(join(ROOT, 'docs/spec/VELA-ACCOUNT-001/vectors.json'), 'utf8')).walkthrough;
	const op = w.operations.find((o) => o.chainId === chainId);
	if (!op) return;
	for (const [method, params] of [[op.estimateRequest.method, op.estimateRequest.params], ['vela_getInBandGasQuote', [{ safeAddress: w.account.address }]]]) {
		for (let attempt = 0; attempt < 5; attempt++) {
			const e = await rpc(`${RELAY_URL}/${chainId}`, method, params).then(() => null, (x) => x.rpc ?? { message: x.message });
			if (!e || e.code !== -32000) break;
			await sleep(35_000);
		}
	}
}

async function up() {
	mkdirSync(STATE, { recursive: true });
	if (Object.values(readPids()).some(alive)) {
		err('already up (node harness.mjs status); run down first to restart');
		return status();
	}
	writeFileSync(PIDS, '{}');
	err('SignThis release');
	ensureRelease((line) => err(`  ${line}`));
	if (!existsSync(RELAY_BIN)) {
		err('building services/vela-relay (cargo build --release --bin vela-relay) …');
		execFileSync('cargo', ['build', '--release', '--bin', 'vela-relay'], { cwd: join(ROOT, 'services/vela-relay'), stdio: 'inherit' });
	}

	err('Redis and Iggy (docker)');
	for (const name of Object.values(CONTAINERS)) try { docker(['rm', '-f', name], { quiet: true }); } catch {}
	docker(['run', '-d', '--name', CONTAINERS.redis, '-p', `127.0.0.1:${PORTS.redis}:6379`, 'redis:7-alpine']);
	docker(['run', '-d', '--name', CONTAINERS.iggy, '--security-opt', 'seccomp=unconfined', '-e', 'IGGY_TCP_ADDRESS=0.0.0.0:8090',
		'-e', 'IGGY_ROOT_USERNAME=iggy', '-e', 'IGGY_ROOT_PASSWORD=dev-local-only', '-p', `127.0.0.1:${PORTS.iggy}:8090`, 'apache/iggy:latest']);

	err('Forks');
	await Promise.all(Object.keys(CHAINS).map(startFork));

	err('SignThis origins and the chain directory');
	startDetached('servers', process.execPath, [join(HERE, 'lib/servers.mjs')]);
	await waitFor('SignThis', async () => (await fetch(`${ORIGINS.official}/b/${PINNED[0]}/sign.html`)).ok, 20);

	err('Vela relay');
	const secretFile = join(STATE, 'operator-secret');
	if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString('hex'));
	await sleep(3000); // Iggy takes a moment to accept connections
	startDetached('relay', RELAY_BIN, [], {
		cwd: STATE, // not services/vela-relay: no .env of a developer's is picked up
		env: {
			...process.env,
			RUST_LOG: process.env.RUST_LOG ?? 'info',
			VELA_RELAY_LISTEN_ADDR: `127.0.0.1:${PORTS.relay}`,
			VELA_RELAY_REDIS_URL: `redis://127.0.0.1:${PORTS.redis}/0`,
			VELA_RELAY_IGGY_URL: `iggy+tcp://iggy:dev-local-only@127.0.0.1:${PORTS.iggy}?reconnection_retries=10&heartbeat_interval=3s`,
			VELA_RELAY_EXECUTOR_ENABLED: 'true',
			OPERATOR_SECRET: readFileSync(secretFile, 'utf8').trim(),
			VELA_RELAY_CHAIN_DIRECTORY_URL: `http://127.0.0.1:${PORTS.directory}`,
			VELA_RELAY_ALLOW_PRIVATE_RPC: 'true',
			VELA_RELAY_EXECUTOR_RPC_URLS: JSON.stringify(Object.fromEntries(Object.keys(CHAINS).map((k) => [String(CHAINS[k].chainId), rpcUrl(k)])))
		}
	});
	await waitFor('the relay', async () => (await fetch(`${RELAY_URL}/health`)).ok, 120);
	const { address: treasury } = await (await fetch(`${RELAY_URL}/v1/treasury`)).json();
	for (const key of Object.keys(CHAINS)) await rpc(rpcUrl(key), 'anvil_setBalance', [treasury, toHex(parseEther('1000'))]);
	err(`  ${RELAY_URL} (treasury ${treasury}, funded on both forks)`);

	err('Warming the forks');
	await Promise.all(Object.keys(CHAINS).map(warm));
	writeFileSync(join(STATE, 'endpoints.json'), JSON.stringify(endpoints(), null, 2));
	return status();
}

function endpoints() {
	return {
		ethereum: { chainId: 1, rpc: rpcUrl('ethereum') },
		base: { chainId: 8453, rpc: rpcUrl('base') },
		relay: RELAY_URL,
		signthis: { official: ORIGINS.official, own: ORIGINS.own, modified: ORIGINS.modified, rpId: RP_ID }
	};
}

async function status() {
	const pids = readPids();
	const lines = [];
	let ok = true;
	for (const [name, pid] of Object.entries(pids)) {
		const on = alive(pid);
		ok &&= on;
		lines.push(`  ${on ? 'up  ' : 'DOWN'}  ${name} (pid ${pid})`);
	}
	for (const name of Object.values(CONTAINERS)) {
		let on = false;
		try { on = docker(['inspect', '-f', '{{.State.Running}}', name]).trim() === 'true'; } catch {}
		ok &&= on;
		lines.push(`  ${on ? 'up  ' : 'DOWN'}  ${name} (docker)`);
	}
	if (Object.keys(pids).length === 0) {
		err('nothing is running (node harness.mjs up)');
		return false;
	}
	err(lines.join('\n'));
	console.log(JSON.stringify(endpoints(), null, 2));
	return ok;
}

async function down() {
	for (const [name, pid] of Object.entries(readPids())) {
		if (alive(pid)) { try { process.kill(pid, 'SIGTERM'); } catch {} err(`stopped ${name}`); }
	}
	await sleep(500);
	for (const pid of Object.values(readPids())) if (alive(pid)) try { process.kill(pid, 'SIGKILL'); } catch {}
	rmSync(PIDS, { force: true });
	for (const name of Object.values(CONTAINERS)) try { docker(['rm', '-f', name], { quiet: true }); err(`removed ${name}`); } catch {}
	return true;
}

// ---------------------------------------------------------------------------
// The person: user-sign, fund
// ---------------------------------------------------------------------------

async function cmdUserSign(args) {
	const pasteAt = args.indexOf('--paste');
	const url = args.find((a, i) => !a.startsWith('--') && !(pasteAt >= 0 && i === pasteAt + 1));
	if (!url) throw new Error('usage: user-sign <url> [--decline] [--paste <file>|-]');
	let paste = null;
	if (args.includes('--paste')) {
		const source = args[args.indexOf('--paste') + 1];
		paste = source === '-' ? readFileSync(0, 'utf8') : readFileSync(source, 'utf8');
	}
	const { answer } = await userSign(url, {
		decline: args.includes('--decline'),
		paste,
		log: (shown) => err(`--- the page showed ---\n${shown}\n--- the person ${args.includes('--decline') ? 'declined' : 'confirmed'} ---`)
	});
	process.stdout.write(answer.endsWith('\n') ? answer : `${answer}\n`);
	return true;
}

async function cmdFund(args) {
	const address = args.find((a) => /^0x[0-9a-fA-F]{40}$/.test(a));
	if (!address) throw new Error('usage: fund <address> [--chain ethereum|base] [--eth <n>] [--usdc <n>]');
	const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
	const chainArg = opt('--chain') ?? 'ethereum';
	const key = Object.keys(CHAINS).find((k) => k === chainArg || String(CHAINS[k].chainId) === chainArg);
	if (!key) throw new Error(`unknown chain ${chainArg}`);
	const url = rpcUrl(key);
	const eth = opt('--eth');
	const usdc = opt('--usdc');
	if (eth === undefined && usdc === undefined) throw new Error('say how much: --eth <n> and/or --usdc <n>');
	if (eth !== undefined) {
		const before = BigInt(await rpc(url, 'eth_getBalance', [address, 'latest']));
		await rpc(url, 'anvil_setBalance', [address, toHex(before + parseEther(eth))]);
		err(`sent ${eth} ETH to ${address} on ${CHAINS[key].name}`);
	}
	if (usdc !== undefined) {
		const token = USDC[CHAINS[key].chainId];
		const slot = keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [address, USDC_BALANCE_SLOT]));
		const before = BigInt(await rpc(url, 'eth_call', [{ to: token, data: '0x70a08231' + pad(address).slice(2) }, 'latest']));
		await rpc(url, 'anvil_setStorageAt', [token, slot, pad(toHex(before + parseUnits(usdc, 6)))]);
		const after = BigInt(await rpc(url, 'eth_call', [{ to: token, data: '0x70a08231' + pad(address).slice(2) }, 'latest']));
		if (after !== before + parseUnits(usdc, 6)) throw new Error('the USDC balance did not change as set');
		err(`sent ${usdc} USDC (${token}) to ${address} on ${CHAINS[key].name}`);
	}
	return true;
}

// ---------------------------------------------------------------------------
// Self-test
// ---------------------------------------------------------------------------

/** A request as the self-test sends it: compact JSON, its exact bytes kept for requestHash. */
function request(method, params, id = `0x${randomBytes(16).toString('hex')}`) {
	const json = JSON.stringify({ v: 1, id, method, rpId: RP_ID, params, claims: { requester: 'harness self-test' } });
	return { id, method, rpId: RP_ID, bytes: new TextEncoder().encode(json) };
}

function textChallenge(prefix) {
	const text = `${prefix}-${Date.now()}-${randomBytes(8).toString('hex')}`;
	const bytes = new TextEncoder().encode(text);
	return { recipe: { op: 'text', text }, bytes, expect: `0x${Buffer.from(bytes).toString('hex')}` };
}

async function selfTest(args) {
	const keep = args.includes('--keep');
	let ok = true;
	const must = (cond, label) => { console.log(`${cond ? 'OK  ' : 'FAIL'}  ${label}`); ok &&= !!cond; };
	const keysFile = join(STATE, 'self-test-passkeys.json');
	rmSync(keysFile, { force: true });
	const sign = (url, opts = {}) => userSign(url, { keysFile, ...opts });
	if (!(await status().catch(() => false))) await up();
	try {
		// The relay and both forks answer.
		for (const key of Object.keys(CHAINS)) {
			const eps = await rpc(`${RELAY_URL}/${CHAINS[key].chainId}`, 'eth_supportedEntryPoints');
			must(eps.map((a) => a.toLowerCase()).includes(PARAMS.contracts.EntryPoint.address.toLowerCase()), `relay serves ${CHAINS[key].name}: EntryPoint v0.7`);
		}
		// The relay's Ethereum record guard (VELA-RELAY-API-001 §5.4): an operation with initCode on
		// Base, for an account with no code on (the fork of) Ethereum, is refused -32040.
		const v = JSON.parse(readFileSync(join(ROOT, 'docs/spec/VELA-ACCOUNT-001/vectors.json'), 'utf8')).userOperation;
		const wire = { sender: v.sender, nonce: v.nonce, factory: v.factory, factoryData: v.factoryData, callData: v.callData,
			callGasLimit: toHex(BigInt(v.callGasLimit)), verificationGasLimit: toHex(BigInt(v.verificationGasLimit)), preVerificationGas: toHex(BigInt(v.preVerificationGas)),
			maxFeePerGas: '0x0', maxPriorityFeePerGas: '0x0', signature: v.signatures[0].userOpSignature };
		let guard;
		for (let attempt = 0; attempt < 5; attempt++) {
			guard = await rpc(`${RELAY_URL}/8453`, 'eth_sendUserOperation', [wire, PARAMS.contracts.EntryPoint.address, 'standard']).then(() => null, (e) => e.rpc);
			if (guard?.code !== -32041) break; // Ethereum (the fork) could not be read in time: retryable, as §5.4 says
			err(`  relay answered -32041 (${guard.data?.reason}); retrying in 35 s`);
			await sleep(35_000);
		}
		must(guard?.code === -32040 && guard?.data?.reason === 'not_saved_to_ethereum', `relay guard: initCode on Base before Ethereum is refused -32040 (${JSON.stringify(guard?.data)})`);

		// §4.1 / §4.2 on each origin.
		const official = await checkEndpoint(ORIGINS.official, RP_ID);
		const own = await checkEndpoint(ORIGINS.own, RP_ID);
		const modified = await checkEndpoint(ORIGINS.modified, RP_ID);
		must(official.ok, `official-like ${ORIGINS.official}: fetched, hashed, pinned release ${PINNED[0].slice(0, 8)}…`);
		must(own.ok, `own ${ORIGINS.own}: fetched, hashed, the same release`);
		must(!modified.ok, `modified ${ORIGINS.modified}: refused before opening — ${modified.why}`);
		must(!(await checkEndpoint('https://signthis.getvela.app', RP_ID)).ok, 'an endpoint whose host is not under the rpId is refused (§4.1)');

		// create on the official-like origin.
		const c = textChallenge('vela-create');
		const create = request('create', { name: 'Self-test', challenge: c.recipe, expect: c.expect, algs: [-7] });
		const created = await sign(urlFor(official.launch, create.bytes));
		const made = acceptAnswer(created.answer, { ...create, challenge: c.bytes, endpoint: ORIGINS.official });
		must(made.ok, `user-sign on ${ORIGINS.official}: passkey created, answer accepted (§4.3) — key ${made.key?.slice(0, 20)}…${made.ok ? '' : ` [rule ${made.rule}: ${made.why}]`}`);

		// get on the own origin with that passkey.
		const g = textChallenge('vela-verify');
		const get = request('get', { challenge: g.recipe, expect: g.expect, credentials: [{ id: made.credentialId }] });
		const signed = await sign(urlFor(own.launch, get.bytes));
		const pendingOwn = { ...get, challenge: g.bytes, endpoint: ORIGINS.own, keys: [{ credentialId: made.credentialId, key: made.key }] };
		const accepted = acceptAnswer(signed.answer, pendingOwn);
		must(accepted.ok, `user-sign on ${ORIGINS.own}: signed with the same passkey (rpId ${RP_ID}), answer accepted${accepted.ok ? '' : ` [rule ${accepted.rule}: ${accepted.why}]`}`);
		const foreign = acceptAnswer(signed.answer, { ...pendingOwn, keys: [{ credentialId: '0x00', key: made.key }] });
		must(!foreign.ok && foreign.rule === 8, `the same answer, for an account whose credential it is not, is refused by rule 8 (${foreign.why})`);
		const misplaced = acceptAnswer(signed.answer, { ...pendingOwn, endpoint: ORIGINS.official });
		must(!misplaced.ok && misplaced.rule === 5, `the same answer, for a request handed to ${ORIGINS.official}, is refused by rule 5 (${misplaced.why})`);

		// The modified origin: the person can open it and sign there, but nothing from it is accepted.
		const m = textChallenge('vela-verify');
		const getM = request('get', { challenge: m.recipe, expect: m.expect, credentials: [{ id: made.credentialId }] });
		const fromModified = await sign(`${ORIGINS.modified}/b/${PINNED[0]}/sign.html#r=${b64url(getM.bytes)}`);
		const asOwn = acceptAnswer(fromModified.answer, { ...getM, challenge: m.bytes, endpoint: ORIGINS.own, keys: [{ credentialId: made.credentialId, key: made.key }] });
		const label = JSON.parse(fromModified.answer).signer?.version;
		must(!asOwn.ok && asOwn.rule === 5, `user-sign on ${ORIGINS.modified}: the page still calls itself ${label?.slice(0, 10)}… (a label), its answer is refused by rule 5; its endpoint was refused by §4.2 before`);

		// Declining is an answer too.
		const d = textChallenge('vela-verify');
		const getD = request('get', { challenge: d.recipe, expect: d.expect, credentials: [{ id: made.credentialId }] });
		const declined = await sign(urlFor(official.launch, getD.bytes), { decline: true });
		const refusal = acceptAnswer(declined.answer, { ...getD, challenge: d.bytes, endpoint: ORIGINS.official, keys: [{ credentialId: made.credentialId, key: made.key }] });
		must(!refusal.ok && refusal.rule === 2 && /user_rejected/.test(refusal.why), `user-sign --decline: the answer is ${refusal.why}`);

		// The whitepaper's worked example (A.13; vectors.json `walkthrough`): its two signed operations
		// execute as they are, Ethereum first, then Base — submitted with EntryPoint.handleOps from an
		// anvil account (A.9: any account may), since they pay Vela's relay, not this one.
		for (const line of await replayWalkthrough()) must(line.ok, line.label);
	} finally {
		if (!keep) await down();
	}
	console.log(ok ? '\nself-test passed' : '\nSELF-TEST FAILED');
	return ok;
}

async function replayWalkthrough() {
	const w = JSON.parse(readFileSync(join(ROOT, 'docs/spec/VELA-ACCOUNT-001/vectors.json'), 'utf8')).walkthrough;
	const out = [];
	// Leave the forks as they were: the example's account is test key 1's, whose key is public.
	const snapshots = Object.fromEntries(await Promise.all(Object.keys(CHAINS).map(async (k) => [k, await rpc(rpcUrl(k), 'evm_snapshot')])));
	try {
		await replayOperations(w, out);
	} finally {
		for (const [k, id] of Object.entries(snapshots)) await rpc(rpcUrl(k), 'evm_revert', [id]);
	}
	return out;
}

async function replayOperations(w, out) {
	for (const op of w.operations) {
		const key = Object.keys(CHAINS).find((k) => CHAINS[k].chainId === op.chainId);
		const url = rpcUrl(key);
		const wire = op.sendRequest.params[0];
		const sender = wire.sender;
		if (op.fee.asset === 'native') await cmdFund([sender, '--chain', key, '--eth', '0.01']);
		else await cmdFund([sender, '--chain', key, '--usdc', '30']);
		const packed = {
			sender, nonce: BigInt(wire.nonce), initCode: wire.factory ? concat([wire.factory, wire.factoryData]) : '0x', callData: wire.callData,
			accountGasLimits: concat([pad(wire.verificationGasLimit, { size: 16 }), pad(wire.callGasLimit, { size: 16 })]),
			preVerificationGas: BigInt(wire.preVerificationGas), gasFees: pad('0x0', { size: 32 }), paymasterAndData: '0x', signature: wire.signature
		};
		const [bundler] = await rpc(url, 'eth_accounts');
		const data = encodeFunctionData({ abi: ENTRY_POINT_ABI, functionName: 'handleOps', args: [[packed], bundler] });
		const tx = await rpc(url, 'eth_sendTransaction', [{ from: bundler, to: PARAMS.contracts.EntryPoint.address, data, gas: toHex(3_000_000) }]);
		let receipt = null;
		for (let i = 0; i < 60 && !receipt; i++) { await sleep(1000); receipt = await rpc(url, 'eth_getTransactionReceipt', [tx]); }
		const event = receipt?.logs.find((l) => l.topics[0] === op.eventTopics[0] && l.topics[1] === op.userOpHash);
		const success = event ? BigInt(`0x${event.data.slice(2 + 64, 2 + 128)}`) === 1n : false;
		out.push({ ok: receipt?.status === '0x1' && success, label: `A.13 example on ${CHAINS[key].name}: userOpHash ${op.userOpHash.slice(0, 10)}… executes (UserOperationEvent success)` });
		if (op.chainId === 1) {
			const code = await rpc(url, 'eth_getCode', [sender, 'latest']);
			out.push({ ok: keccak256(code) === PARAMS.account.proxyRuntimeCodeKeccak, label: `A.13 example: ${sender} is saved to Ethereum (its code is a SafeProxy)` });
			// A.13.9's third basis, as an agent reads it: the deploying operation's two EntryPoint events,
			// found through its own RPC by the userOpHash it computed; the transaction hash is the logs'.
			const confirm = w.operations.find((o) => o.chainId === 1).confirm;
			const logs = await rpc(url, 'eth_getLogs', [{ ...confirm.request.params[0], fromBlock: receipt.blockNumber, toBlock: receipt.blockNumber }]);
			const uoe = logs.find((l) => l.topics[0] === op.eventTopics[0]);
			const deployed = logs.find((l) => l.topics[0] !== op.eventTopics[0] && confirm.request.params[0].topics[0].includes(l.topics[0]));
			const sameTx = !!uoe && !!deployed && uoe.transactionHash === deployed.transactionHash && uoe.transactionHash === tx;
			out.push({ ok: sameTx && BigInt(`0x${uoe.data.slice(2 + 64, 2 + 128)}`) === 1n,
				label: `A.13 example: eth_getLogs finds its UserOperationEvent (success) and AccountDeployed in one transaction, ${uoe?.transactionHash?.slice(0, 10)}…` });
			if (process.env.VELA_PRINT_DEPLOY_LOGS) err(JSON.stringify({ logs, gasUsed: receipt.gasUsed }, null, 1));
			// The example's message (A.13.11, A.13.16) verifies on chain now that the account has code there.
			const m = w.message;
			const answer = await rpc(url, 'eth_call', m.isValidSignature.params);
			out.push({ ok: answer === m.isValidSignature.result, label: `A.13 example: the message signature verifies on Ethereum (isValidSignature → ${answer?.slice(0, 10)})` });
		}
	}
}

const ENTRY_POINT_ABI = parseAbi([
	'function handleOps((address sender, uint256 nonce, bytes initCode, bytes callData, bytes32 accountGasLimits, uint256 preVerificationGas, bytes32 gasFees, bytes paymasterAndData, bytes signature)[] ops, address beneficiary)'
]);

// ---------------------------------------------------------------------------

const [command, ...rest] = process.argv.slice(2);
const commands = { up, down, status, 'user-sign': cmdUserSign, fund: cmdFund, 'self-test': selfTest };
if (!commands[command]) {
	err(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(2, 15).map((l) => l.replace(/^ \* ?/, '')).join('\n'));
	process.exit(2);
}
Promise.resolve(commands[command](rest)).then((ok) => process.exit(ok === false ? 1 : 0), (e) => { err(e.message ?? e); process.exit(1); });
