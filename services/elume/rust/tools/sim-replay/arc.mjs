// Samples Arc blocks and records what elume-core's Arc replay reads, for
// `arc_replays_as_its_receipts_record` (simulate/tests.rs): whole blocks
// (every transaction, so each runs on the state the ones before it left),
// each transaction's receipt, and every RPC answer the replay asks for,
// fetched by the exact method and params it sends (state pinned by block
// hash) from Arc's public RPC. No key is used.
//
// Sampling walks back from the head in fixed steps and keeps blocks of at
// most 8 ordinary transactions (types 0, 1, 2) until each kind has its
// quota: USDC transfers, approvals, contract pulls through transferFrom,
// reverts, native sends. Blocks that involve any of the addresses in
// EXCLUDED (the owner's own: never fixtures) are skipped.
//
// usage: node rust/tools/sim-replay/arc.mjs <dir> [--chain 5042002] [--txs 36] [--step 37]
//   then, with nothing missing: ELUME_ARC_EXPORT=1 writes the fixture.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args[0];
const flag = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? Number(args[i + 1]) : fallback;
};
if (!dir) throw new Error('usage: arc.mjs <dir> [--chain 5042002] [--txs 36]');
fs.mkdirSync(dir, { recursive: true });
const root = path.resolve(import.meta.dirname, '../../..');
const chain = flag('chain', 5042002);
const URLS = { 5042002: 'https://rpc.testnet.arc.network', 5042: 'https://rpc.mainnet.arc.io' };
const url = URLS[chain];
if (!url) throw new Error(`no RPC for chain ${chain}`);

/** Prefix and suffix of addresses that must never be in a fixture. */
const EXCLUDED = [
	['ea87c530', 'a70b'],
	['14fb1fb2', 'ea5c'],
	['5f7c7e29', '0df7'],
	['7970ac76', 'd291']
].map(([p, s]) => new RegExp(`${p}[0-9a-f]{28}${s}`, 'i'));
const excluded = (value) => {
	const text = JSON.stringify(value).toLowerCase();
	return EXCLUDED.some((r) => r.test(text));
};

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
			const list = requests.map((_, id) => (Array.isArray(answers) ? answers : [answers]).find((a) => a.id === id));
			// A rate limit is no answer: ask again, never record it.
			if (list.some((a) => !a || a.error?.code === -32005 || /rate limit/i.test(a.error?.message ?? '')))
				throw new Error('rate limited');
			return list;
		} catch (e) {
			if (attempt >= 20) throw e;
			await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
		}
	}
}
const one = async (method, params) => {
	const [a] = await batch([{ method, params }]);
	if (a?.error) throw new Error(`${method}: ${a.error.message}`);
	return a?.result;
};

const USDC = '0x3600000000000000000000000000000000000000';
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
function kind(tx, receipt) {
	const to = (tx.to ?? '').toLowerCase();
	const sel = tx.input.slice(0, 10);
	if (receipt.status !== '0x1') return 'revert';
	if (to === USDC && sel === '0xa9059cbb') return 'usdc-transfer';
	if (to === USDC && ['0x095ea7b3', '0x39509351', '0xd505accf'].includes(sel)) return 'usdc-approve';
	const usdcMoved = receipt.logs.some((l) => l.address.toLowerCase() === USDC && l.topics[0] === TRANSFER);
	if (to !== USDC && usdcMoved) return 'pull';
	if (tx.input === '0x' && BigInt(tx.value) > 0n) return 'native';
	return 'other';
}

const casesFile = path.join(dir, 'cases.json');
if (!fs.existsSync(casesFile)) {
	const quota = { 'usdc-transfer': 8, 'usdc-approve': 3, pull: 5, revert: 4, native: 3 };
	const want = flag('txs', 36);
	const step = flag('step', 37);
	const head = Number(await one('eth_blockNumber', []));
	const counts = {};
	const cases = [];
	let total = 0;
	for (let n = head - 64, tried = 0; tried < 4000; n -= step, tried++) {
		const done = Object.entries(quota).every(([k, q]) => (counts[k] ?? 0) >= q) && total >= want;
		if (done) break;
		const block = await one('eth_getBlockByNumber', [`0x${n.toString(16)}`, true]);
		const txs = block?.transactions ?? [];
		if (txs.length === 0 || txs.length > 8) continue;
		if (!txs.every((t) => ['0x0', '0x1', '0x2'].includes(t.type))) continue;
		const receipts = await one('eth_getBlockReceipts', [block.hash]);
		if (!receipts || receipts.length !== txs.length) continue;
		if (excluded({ txs, receipts })) continue;
		const kinds = txs.map((t, i) => kind(t, receipts[i]));
		// A block adds what still lacks its quota, else fills the total.
		const useful = kinds.some((k) => quota[k] && (counts[k] ?? 0) < quota[k]);
		if (!useful && total >= want) continue;
		if (!useful && kinds.every((k) => k === 'other')) continue;
		for (const k of kinds) counts[k] = (counts[k] ?? 0) + 1;
		total += txs.length;
		cases.push({
			chainId: chain,
			number: n,
			blockHash: block.hash,
			parentHash: block.parentHash,
			miner: block.miner,
			kinds,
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
		console.error(`block ${n}: ${kinds.join(', ')} (total ${total})`);
	}
	console.error('kinds', counts);
	fs.writeFileSync(casesFile, JSON.stringify(cases));
}

// Replay until nothing is missing.
const rpcFile = path.join(dir, 'rpc.jsonl');
for (let round = 1; round <= 80; round++) {
	let output;
	try {
		output = execFileSync(
			'cargo',
			['test', '-q', '-p', 'elume-core', '--lib', 'arc_replay_record', '--', '--ignored', '--nocapture'],
			{
				cwd: path.join(root, 'rust'),
				env: { ...process.env, ELUME_ARC_DIR: path.resolve(dir) },
				encoding: 'utf8',
				stdio: ['ignore', 'pipe', 'pipe'],
				maxBuffer: 64 * 1024 * 1024
			}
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
		console.log(output.split('\n').filter((l) => /^ARC|test result|panicked/.test(l)).join('\n'));
		break;
	}
	console.error(`round ${round}: fetching ${needs.length} reads`);
	for (let i = 0; i < needs.length; i += 10) {
		await new Promise((r) => setTimeout(r, 300));
		const chunk = needs.slice(i, i + 10).map((k) => {
			const space = k.indexOf(' ');
			return { key: k, method: k.slice(0, space), params: JSON.parse(k.slice(space + 1)) };
		});
		const answers = await batch(chunk);
		fs.appendFileSync(
			rpcFile,
			chunk
				.map(
					(c, j) =>
						JSON.stringify({
							key: c.key,
							answer: answers[j]?.error ? { error: answers[j].error } : { result: answers[j]?.result ?? null }
						}) + '\n'
				)
				.join('')
		);
	}
}
