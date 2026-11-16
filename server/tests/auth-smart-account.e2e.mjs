// Build the Worker first: ../website/node_modules/.bin/wrangler deploy --dry-run --env staging
// Then: node tests/auth-smart-account.e2e.mjs
// Runs locally with isolated configuration and mock RPCs; no wallet keys or remote writes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeFunctionData, getAddress, hashMessage } from '../../website/node_modules/viem/_esm/index.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const account = getAddress('0x14fb1fb21751e29f7ec48dc450017552e3d1ea5c');
const signature = '0x1234567890'; // Opaque contract signature, not ECDSA.
const abi = [{ type: 'function', name: 'isValidSignature', stateMutability: 'view',
    inputs: [{ type: 'bytes32', name: 'hash' }, { type: 'bytes', name: 'signature' }], outputs: [{ type: 'bytes4' }] }];
const magic = `0x1626ba7e${'00'.repeat(28)}`;
// ERC-6492: an account not deployed yet. The server runs the reference validator as a call with no `to`.
const wrapped = `0x${'ab'.repeat(96)}${'6492'.repeat(16)}`;
const validator = readFileSync(resolve(fileURLToPath(new URL('..', import.meta.url)), 'src/api/erc6492-validator.hex'), 'utf8').trim();
const requests = [];
let expectedData;
const rpc = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const input = JSON.parse(body);
    requests.push(req.url);
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/unavailable') { res.writeHead(503).end('{}'); return; }
    const call = input.method === 'eth_call' ? input.params[0] : null;
    if (call && call.to === undefined) {
        // The validator's constructor, given (account, hash, signature): 1 for the wrapped signature of `account`.
        const data = String(call.data).toLowerCase();
        const args = data.slice(2 + validator.length);
        const ok = req.url === '/ethereum' && data.startsWith(`0x${validator}`)
            && args.slice(24, 64) === account.slice(2).toLowerCase() && args.includes(wrapped.slice(2));
        res.end(JSON.stringify({ jsonrpc: '2.0', id: input.id, result: ok ? '0x01' : '0x00' }));
        return;
    }
    const valid = req.url === '/ethereum' && input.method === 'eth_call'
        && input.params[0].to.toLowerCase() === account.toLowerCase() && input.params[0].data === expectedData;
    res.end(JSON.stringify({ jsonrpc: '2.0', id: input.id, ...(valid
        ? { result: magic }
        : { error: { code: 3, message: 'execution reverted: invalid signature' } }) }));
});
rpc.listen(0, '127.0.0.1');
await once(rpc, 'listening');
const rpcUrl = `http://127.0.0.1:${rpc.address().port}`;
const portReservation = createServer().listen(0, '127.0.0.1');
await once(portReservation, 'listening');
const port = portReservation.address().port;
await new Promise((done) => portReservation.close(done));
const dir = await mkdtemp(join(tmpdir(), 'sub3-auth-'));
let worker;
let logs = '';
try {
    const config = join(dir, 'wrangler.json');
    await writeFile(config, JSON.stringify({
        name: 'sub3-auth-regression', main: resolve(root, 'server/build/worker/shim.mjs'),
        compatibility_date: '2026-05-01',
        durable_objects: { bindings: [{ name: 'ROOMS', class_name: 'Room' }] },
        migrations: [{ tag: 'v1', new_sqlite_classes: ['Room'] }],
        vars: {
            SITE: 'https://login.example', AUTH_SECRET: 'local-regression-only',
            JWT_KEYS: JSON.stringify([{ kid: 'test', seed: '07'.repeat(32) }]),
            AUTH_CHAINS: '[1,10,137]', RPC_1: `${rpcUrl}/ethereum`,
            RPC_5042002: `${rpcUrl}/arc`, RPC_137: `${rpcUrl}/unavailable`,
            NETWORK: JSON.stringify({ id: 5042002, name: 'Arc Testnet', symbol: 'USDC',
                token: `0x${'00'.repeat(20)}` })
        }
    }));
    worker = spawn(resolve(root, 'website/node_modules/.bin/wrangler'), [
        'dev', '--config', config, '--local', '--port', String(port), '--inspector-port', '0', '--log-level', 'error'
    ], { cwd: dir, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    worker.stdout.on('data', (data) => { logs += data; });
    worker.stderr.on('data', (data) => { logs += data; });
    const api = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let i = 0; i < 100; i++) {
        if (worker.exitCode !== null) throw new Error(logs);
        // `/` is the website, which this Worker serves without its files: ask the API.
        if (await fetch(`${api}/v1/network`).then((r) => r.ok).catch(() => false)) { ready = true; break; }
        await new Promise((done) => setTimeout(done, 100));
    }
    assert(ready, logs);
    async function verify(chain, sig = signature) {
        const nonce = await fetch(`${api}/v1/auth/nonce`, { method: 'POST' }).then((r) => r.json());
        const message = `${nonce.domain} wants you to sign in with your Ethereum account:\n${account}\n\nSign in to https://app.example with sub3.\n\nURI: ${nonce.uri}\nVersion: 1\nChain ID: ${chain}\nNonce: ${nonce.nonce}\nIssued At: ${nonce.issuedAt}\nResources:\n- https://app.example`;
        expectedData = encodeFunctionData({ abi, functionName: 'isValidSignature', args: [hashMessage(message), signature] });
        const response = await fetch(`${api}/v1/auth/verify`, { method: 'POST',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, signature: sig }) });
        return { status: response.status, body: await response.json() };
    }
    const valid = await verify(1);
    assert.equal(valid.status, 200, JSON.stringify(valid));
    assert.equal(valid.body.address.toLowerCase(), account.toLowerCase());
    assert.equal(valid.body.audience, 'https://app.example');
    assert(valid.body.token);
    assert.deepEqual(requests.splice(0), ['/ethereum']);
    assert.equal((await verify(5042002)).status, 401);
    assert.deepEqual(requests.splice(0), ['/arc']); // Never accept a signature via another chain.
    // A smart account not deployed yet (ERC-6492): valid through the deployless validator on the signed chain only.
    const counterfactual = await verify(1, wrapped);
    assert.equal(counterfactual.status, 200, JSON.stringify(counterfactual));
    assert.equal(counterfactual.body.address.toLowerCase(), account.toLowerCase());
    assert.deepEqual(requests.splice(0), ['/ethereum']);
    assert.equal((await verify(5042002, wrapped)).status, 401);
    assert.deepEqual(requests.splice(0), ['/arc']);
    assert.equal((await verify(1, '0xbad0')).status, 401);
    assert.deepEqual(requests.splice(0), ['/ethereum']);
    assert.equal((await verify(8453)).status, 400); // Unsupported chain.
    const missing = await verify(10);
    assert.equal(missing.status, 502);
    assert.match(missing.body.error, /RPC_10/);
    assert.deepEqual(requests.splice(0), []);
    assert.equal((await verify(137)).status, 502); // RPC outage, not a rejected signature.
    assert.deepEqual(requests.splice(0), ['/unavailable']);
    const network = await fetch(`${api}/v1/network`).then((r) => r.json());
    assert.equal(network.chainId, 5042002);
    // Retain the existing EOA, JWT/JWKS and tamper-rejection coverage.
    const eoa = spawn('sh', [resolve(root, 'server/tests/auth.e2e.sh'), api], {
        env: { ...process.env, CHAIN_ID: '5042002' }, stdio: ['ignore', 'pipe', 'pipe']
    });
    let eoaOutput = '';
    eoa.stdout.on('data', (data) => { eoaOutput += data; });
    eoa.stderr.on('data', (data) => { eoaOutput += data; });
    const [code] = await once(eoa, 'exit');
    assert.equal(code, 0, eoaOutput);
    console.log('Passed: ERC-1271 and ERC-6492 chain routing, invalid signatures, unsupported chains, missing RPC, RPC outage, checkout isolation, EOA and JWT regressions.');
} catch (error) {
    console.error(logs);
    throw error;
} finally {
    if (worker && worker.exitCode === null) { worker.kill('SIGTERM'); await once(worker, 'exit'); }
    await new Promise((done) => rpc.close(done));
    await rm(dir, { recursive: true, force: true });
}
