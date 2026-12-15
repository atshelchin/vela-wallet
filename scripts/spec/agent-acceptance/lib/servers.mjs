#!/usr/bin/env node
// The harness's static servers, one process (started by `harness.mjs up`):
//
//   http://localhost:18801   SignThis, the release's bytes ("official": stands in for Vela's deployment)
//   http://localhost:18802   SignThis, the same bytes ("own": the person's own deployment)
//   http://localhost:18803   SignThis, sign.html changed ("modified": must be refused)
//   http://127.0.0.1:18547   the relay's chain directory (chains/eip155-{1,8453}.json)
//
// Every SignThis path is served with the headers of the build's own `_headers` file, exactly at
// its path, never redirected (DEPLOY.md §1.2).

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { CHAINS, PORTS, USDC, rpcUrl } from './config.mjs';
import { releaseDirs } from './signthis-release.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' };

function headerRules(dir) {
	const rules = [];
	const file = join(dir, '_headers');
	if (!existsSync(file)) return rules;
	for (const line of readFileSync(file, 'utf8').split('\n')) {
		if (line.trim() === '') continue;
		if (!line.startsWith(' ')) rules.push({ pattern: line.trim(), headers: [] });
		else if (line.trim().startsWith('! ')) rules.at(-1)?.headers.push([line.trim().slice(2).trim(), null]);
		else {
			const colon = line.indexOf(':');
			rules.at(-1)?.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
		}
	}
	return rules;
}

function matches(pattern, path) {
	if (pattern.endsWith('*')) return path.startsWith(pattern.slice(0, -1));
	if (!pattern.includes(':')) return path === pattern;
	const want = pattern.split('/');
	const have = path.split('/');
	return want.length === have.length && want.every((part, i) => (part.startsWith(':') ? have[i] !== '' : part === have[i]));
}

/** Both loopback addresses: a browser may reach `localhost` over either. Never another interface. */
function listenLoopback(handler, port, label) {
	for (const host of ['127.0.0.1', '::1']) {
		const server = createServer(handler);
		server.on('error', (e) => {
			if (host === '::1' && e.code === 'EADDRNOTAVAIL') return; // no IPv6 loopback here
			throw e;
		});
		server.listen(port, host, () => host === '127.0.0.1' && console.log(label));
	}
}

function serveSignThis(dir, port, label) {
	const rules = headerRules(dir);
	listenLoopback((req, res) => {
		const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
		const headers = new Map();
		for (const rule of rules) {
			if (!matches(rule.pattern, path)) continue;
			for (const [name, value] of rule.headers) {
				if (value === null) headers.delete(name.toLowerCase());
				else headers.set(name.toLowerCase(), [name, value]);
			}
		}
		const file = normalize(join(dir, path));
		if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) {
			res.writeHead(404, { 'content-type': 'text/plain' });
			return res.end('not found');
		}
		res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', ...Object.fromEntries([...headers.values()]) });
		res.end(req.method === 'HEAD' ? undefined : readFileSync(file));
	}, port, `SignThis (${label}) on http://localhost:${port}`);
}

function serveDirectory(port) {
	const entry = (key) => {
		const { chainId } = CHAINS[key];
		return {
			chainId,
			rpc: [rpcUrl(key)],
			nativeCurrency: { symbol: 'ETH', decimals: 18 },
			stables: [{ symbol: 'USDC', contract: USDC[chainId], decimals: 6 }]
		};
	};
	const chains = Object.fromEntries(Object.keys(CHAINS).map((key) => [`/chains/eip155-${CHAINS[key].chainId}.json`, entry(key)]));
	createServer((req, res) => {
		const body = chains[new URL(req.url, 'http://x').pathname];
		res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
		res.end(JSON.stringify(body ?? { error: 'not listed' }));
	}).listen(port, '127.0.0.1', () => console.log(`chain directory on http://127.0.0.1:${port}`));
}

const dirs = releaseDirs();
serveSignThis(dirs.genuine, PORTS.official, 'official');
serveSignThis(dirs.genuine, PORTS.own, 'own');
serveSignThis(dirs.modified, PORTS.modified, 'modified');
serveDirectory(PORTS.directory);
