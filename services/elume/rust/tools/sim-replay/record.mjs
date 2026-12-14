// Records what `replay_mainnet_history` (elume-core, simulate/tests.rs) needs
// to replay recent mainnet blocks, and runs it until nothing is missing:
//
// 1. cases.json: for a few post-Osaka blocks, the leading transactions (every
//    one before a compared transaction must run too: state at index k depends
//    on 0..k-1) and their receipts;
// 2. rpc.jsonl: every RPC answer the replay asks for, fetched by the exact
//    method and params it sends (state pinned by block hash), from an archive
//    node: Alchemy, with `alchemy_key` read from the repository's .env (never
//    printed).
//
// usage: node rust/tools/sim-replay/record.mjs <dir> [blocks] [shift]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [dir, blocksArg = '6', shiftArg = '0'] = process.argv.slice(2);
if (!dir) throw new Error('usage: record.mjs <dir> [blocks]');
fs.mkdirSync(dir, { recursive: true });
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
const url = `https://eth-mainnet.g.alchemy.com/v2/${key}`;

async function batch(requests) {
	const body = requests.map((r, id) => ({ jsonrpc: '2.0', id, method: r.method, params: r.params }));
	for (let attempt = 0; ; attempt++) {
		try {
			const response = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body)
			});
			if (response.status === 429) throw new Error('rate limited');
			if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
			const answers = await response.json();
			return requests.map((_, id) => answers.find((a) => a.id === id));
		} catch (e) {
			// Network resets, timeouts, rate limits: wait and try again.
			if (attempt >= 10) throw e;
			await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
		}
	}
}
const one = async (method, params) => {
	const [a] = await batch([{ method, params }]);
	if (a.error) throw new Error(`${method}: ${a.error.message}`);
	return a.result;
};

// 1. Cases.
const casesFile = path.join(dir, 'cases.json');
if (!fs.existsSync(casesFile)) {
	const OSAKA = 23_935_694;
	const latest = Number(await one('eth_blockNumber', []));
	const offsets = [500, 3_000, 15_000, 60_000, 150_000, 300_000, 600_000, 900_000];
	const numbers = offsets
		.map((o) => latest - o - Number(shiftArg))
		.filter((n) => n > OSAKA)
		.slice(0, Number(blocksArg));
	const cases = [];
	for (const n of numbers) {
		const block = await one('eth_getBlockByNumber', [`0x${n.toString(16)}`, true]);
		const txs = [];
		for (const tx of block.transactions) {
			// Blob (3) and set-code (4) transactions are not replayed; stop before one.
			if (!['0x0', '0x1', '0x2'].includes(tx.type) || txs.length === 8) break;
			txs.push(tx);
		}
		if (txs.length === 0) continue;
		const receipts = (await batch(txs.map((t) => ({ method: 'eth_getTransactionReceipt', params: [t.hash] })))).map(
			(a) => a.result
		);
		cases.push({
			blockHash: block.hash,
			number: n,
			txs: txs.map((t, i) => ({
				hash: t.hash,
				from: t.from,
				to: t.to,
				value: t.value,
				input: t.input,
				gas: t.gas,
				gasPrice: receipts[i].effectiveGasPrice,
				accessList: t.accessList ?? []
			})),
			receipts: receipts.map((r) => ({
				status: r.status,
				gasUsed: r.gasUsed,
				logs: r.logs.map((l) => ({ address: l.address, topics: l.topics, data: l.data }))
			}))
		});
		console.error(`block ${n}: ${txs.length} transactions`);
	}
	fs.writeFileSync(casesFile, JSON.stringify(cases));
}

// 2. Replay until nothing is missing.
const rpcFile = path.join(dir, 'rpc.jsonl');
for (let round = 1; round <= 60; round++) {
	let output;
	try {
		output = execFileSync(
			'cargo',
			['test', '-q', '-p', 'elume-core', 'replay_mainnet_history', '--', '--ignored', '--nocapture'],
			{ cwd: path.join(root, 'rust'), env: { ...process.env, ELUME_REPLAY_DIR: path.resolve(dir) }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
		);
	} catch (e) {
		output = `${e.stdout ?? ''}${e.stderr ?? ''}`;
	}
	const needs = fs
		.readFileSync(path.join(dir, 'needs.jsonl'), 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l));
	if (needs.length === 0) {
		console.log(output.split('\n').filter((l) => /REPLAYED|MISMATCH|INCOMPLETE|test result|panicked/.test(l)).join('\n'));
		break;
	}
	console.error(`round ${round}: fetching ${needs.length} reads`);
	for (let i = 0; i < needs.length; i += 40) {
		const chunk = needs.slice(i, i + 40).map((k) => {
			const space = k.indexOf(' ');
			return { key: k, method: k.slice(0, space), params: JSON.parse(k.slice(space + 1)) };
		});
		const answers = await batch(chunk);
		fs.appendFileSync(
			rpcFile,
			chunk
				.map((c, j) => JSON.stringify({ key: c.key, answer: answers[j]?.error ? { error: answers[j].error } : { result: answers[j]?.result ?? null } }) + '\n')
				.join('')
		);
	}
}
