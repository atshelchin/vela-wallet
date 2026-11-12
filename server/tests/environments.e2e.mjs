// Run worker-build --release first, then node tests/environments.e2e.mjs.
// Only local Workers, fixed test keys and no external RPCs or remote writes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPublicKey, verify } from 'node:crypto';
import { privateKeyToAccount } from '../../website/node_modules/viem/_esm/accounts/index.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const account = privateKeyToAccount(`0x${'11'.repeat(32)}`);
const runs = [];
async function launch(environment, chainId, seed) {
    const portServer = createServer().listen(0, '127.0.0.1');
    await once(portServer, 'listening');
    const port = portServer.address().port;
    await new Promise((done) => portServer.close(done));
    const dir = await mkdtemp(join(tmpdir(), 'sub3-environment-'));
    const site = `https://${environment}.sub3.example`;
    const config = join(dir, 'wrangler.json');
    await writeFile(config, JSON.stringify({ name: 'sub3-environment-test',
        main: resolve(root, 'server/build/worker/shim.mjs'), compatibility_date: '2026-05-01',
        durable_objects: { bindings: [{ name: 'ROOMS', class_name: 'Room' }] },
        migrations: [{ tag: 'v1', new_sqlite_classes: ['Room'] }],
        vars: { SUB3_ENVIRONMENT: environment, SITE_ORIGIN: site, AUTH_SECRET: 'local-test-only',
            JWT_KEYS: JSON.stringify([{ kid: 'test', seed: seed.repeat(32) }]),
            // Public environments must ignore authentication-only overrides for other networks.
            AUTH_CHAINS: '[1,5042,5042002]',
            NETWORK: JSON.stringify({ id: chainId, name: 'Arc', symbol: 'USDC',
                token: '0x3600000000000000000000000000000000000000', contract: '', confirmations: 1 }) }
    }));
    const worker = spawn(resolve(root, 'website/node_modules/.bin/wrangler'), ['dev', '--config', config,
        '--local', '--port', String(port), '--inspector-port', '0', '--log-level', 'error'], {
        cwd: dir, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }
    });
    const run = { worker, dir, api: `http://127.0.0.1:${port}`, site, logs: '' };
    runs.push(run);
    worker.stdout.on('data', (data) => { run.logs += data; });
    worker.stderr.on('data', (data) => { run.logs += data; });
    for (let i = 0; i < 100; i++) {
        if (worker.exitCode !== null) throw new Error(run.logs);
        if (await fetch(run.api).then((r) => r.ok).catch(() => false)) return run;
        await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error(run.logs);
}
async function signIn(run, chainId) {
    const nonce = await fetch(`${run.api}/v1/auth/nonce`, { method: 'POST' }).then((r) => r.json());
    const message = `${nonce.domain} wants you to sign in with your Ethereum account:\n${account.address}\n\nSign in to https://app.example with sub3.\n\nURI: ${nonce.uri}\nVersion: 1\nChain ID: ${chainId}\nNonce: ${nonce.nonce}\nIssued At: ${nonce.issuedAt}\nResources:\n- https://app.example`;
    const signature = await account.signMessage({ message });
    const response = await fetch(`${run.api}/v1/auth/verify`, { method: 'POST',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message, signature }) });
    return { status: response.status, body: await response.json() };
}
try {
    const production = await launch('production', 5042, '07');
    const sandbox = await launch('sandbox', 5042002, '08');
    for (const [run, environment, chainId, otherChain] of [
        [production, 'production', 5042, 5042002], [sandbox, 'sandbox', 5042002, 5042]
    ]) {
        const info = await fetch(`${run.api}/v1/network`).then((r) => r.json());
        assert.equal(info.environment, environment);
        assert.equal(info.chainId, chainId);
        assert.equal(info.contract, null);
        const valid = await signIn(run, chainId);
        assert.equal(valid.status, 200, JSON.stringify(valid));
        const claims = JSON.parse(Buffer.from(valid.body.token.split('.')[1], 'base64url'));
        assert.equal(claims.iss, run.site);
        assert.equal((await signIn(run, otherChain)).status, 400);
        assert.equal((await signIn(run, 1)).status, 400);
        assert.equal((await fetch(`${run.api}/v1/rpc/${otherChain}`, { method: 'POST', body: '{}' })).status, 404);
        // Without a deployed contract, chain reads are unknown (502 unavailable), never "not paid".
        const order = await fetch(`${run.api}/v1/orders/${account.address}/0x${'01'.repeat(32)}`);
        assert.equal(order.status, 502);
        assert.equal((await order.json()).code, 'unavailable');
        run.token = valid.body.token;
    }
    const jwks = await fetch(`${production.api}/.well-known/jwks.json`).then((r) => r.json());
    const [h, p, s] = sandbox.token.split('.');
    assert.equal(verify(null, Buffer.from(`${h}.${p}`), createPublicKey({ key: jwks.keys[0], format: 'jwk' }),
        Buffer.from(s, 'base64url')), false);
    const invalid = await launch('production', 5042002, '09');
    assert.equal((await fetch(`${invalid.api}/v1/network`)).status, 500);
    assert.equal((await signIn(invalid, 5042002)).status, 500);
    console.log('PASS: Arc-only environment config, EOA chain isolation, ignored foreign auth overrides, RPC isolation, unavailable reads without a contract and distinct JWT issuers/keys');
} finally {
    for (const run of runs.reverse()) {
        try { process.kill(-run.worker.pid, 'SIGTERM'); } catch { /* already stopped */ }
        await rm(run.dir, { recursive: true, force: true });
    }
}
