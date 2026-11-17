// Samples transactions from a chain other than Ethereum mainnet, in the
// replay corpus's own format (see corpus.mjs), for elume-core's
// `replay_corpus` test: to measure how far Ethereum's execution rules, as
// elume runs them, reproduce that chain's transactions (status, gas, logs,
// state), each dimension apart.
//
// Sampling is uniform, not by category: random blocks in a fixed range, one
// random transaction from each, so the corpus is what the chain carries.
// The chain's own system transaction types (Arbitrum's 0x64–0x6a, say) and
// blob transactions are counted as unsupported, never replaced by another.
//
// usage: node rust/tools/sim-replay/chains.mjs <dir> --chain 42161 [--target 40] [--blocks 20000] [--to <block>] [--seed 1]
//   --to: the range's last block (default: 64 below the latest). Reproducible:
//   the range, target and seed are fixed in config.json on the first run.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args[0];
const flag = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? Number(args[i + 1]) : fallback;
};
if (!dir || !flag('chain')) throw new Error('usage: chains.mjs <dir> --chain <id> [--target N] [--blocks N] [--to N]');
fs.mkdirSync(dir, { recursive: true });
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
const NETWORKS = { 42161: 'arb-mainnet', 56: 'bnb-mainnet', 10: 'opt-mainnet', 8453: 'base-mainnet', 137: 'polygon-mainnet' };

const configFile = path.join(dir, 'config.json');
const casesFile = path.join(dir, 'cases.jsonl');
const samplingFile = path.join(dir, 'sampling.json');

async function rpcOn(chain, method, params) {
	const url = `https://${NETWORKS[chain]}.g.alchemy.com/v2/${key}`;
	for (let attempt = 0; ; attempt++) {
		try {
			const response = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
			});
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const answer = await response.json();
			if (answer.error) throw new Error(`${method}: ${answer.error.message}`);
			return answer.result;
		} catch (e) {
			if (attempt >= 6) throw e;
			await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
		}
	}
}

if (!fs.existsSync(configFile)) {
	const chain = flag('chain');
	if (!NETWORKS[chain]) throw new Error(`no archive node for chain ${chain}`);
	const latest = Number(await rpcOn(chain, 'eth_blockNumber', []));
	const config = {
		chainId: chain,
		to: flag('to', latest - 64),
		blocks: flag('blocks', 20000),
		target: flag('target', 40),
		seed: flag('seed', 1)
	};
	fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
}
const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
const chain = config.chainId;
const rpc = (m, p) => rpcOn(chain, m, p);
const sampling = fs.existsSync(samplingFile)
	? JSON.parse(fs.readFileSync(samplingFile, 'utf8'))
	: { tried: 0, unsupported: {}, empty: 0 };
let found = fs.existsSync(casesFile) ? fs.readFileSync(casesFile, 'utf8').split('\n').filter(Boolean).length : 0;

// A seeded generator: the same config draws the same blocks.
let state = config.seed * 2654435761;
const random = () => {
	state = (state * 1103515245 + 12345) % 2147483648;
	return state / 2147483648;
};
for (let i = 0; i < 2 * sampling.tried; i++) random();

while (found < config.target) {
	const number = config.to - Math.floor(random() * config.blocks);
	const pick = random();
	sampling.tried++;
	const block = await rpc('eth_getBlockByNumber', [`0x${number.toString(16)}`, true]);
	const txs = block.transactions;
	if (txs.length === 0) {
		sampling.empty++;
		fs.writeFileSync(samplingFile, JSON.stringify(sampling, null, 2));
		continue;
	}
	const tx = txs[Math.floor(pick * txs.length)];
	if (!['0x0', '0x1', '0x2', '0x4'].includes(tx.type)) {
		sampling.unsupported[tx.type] = (sampling.unsupported[tx.type] ?? 0) + 1;
		fs.writeFileSync(samplingFile, JSON.stringify(sampling, null, 2));
		continue;
	}
	const [receipt, prestate, stateDiff, calls] = await Promise.all([
		rpc('eth_getTransactionReceipt', [tx.hash]),
		rpc('debug_traceTransaction', [tx.hash, { tracer: 'prestateTracer' }]),
		rpc('debug_traceTransaction', [tx.hash, { tracer: 'prestateTracer', tracerConfig: { diffMode: true } }]),
		rpc('debug_traceTransaction', [tx.hash, { tracer: 'callTracer' }])
	]);
	const header = { ...block };
	delete header.transactions;
	delete header.withdrawals;
	fs.appendFileSync(
		casesFile,
		JSON.stringify({
			kind: 'trace',
			chainId: chain,
			category: `chain-${chain}`,
			number,
			index: Number(tx.transactionIndex),
			tx: {
				hash: tx.hash,
				type: tx.type,
				from: tx.from,
				to: tx.to,
				value: tx.value,
				input: tx.input,
				gas: tx.gas,
				gasPrice: receipt.effectiveGasPrice,
				accessList: tx.accessList ?? [],
				authorizationList: tx.authorizationList ?? []
			},
			receipt: {
				status: receipt.status,
				gasUsed: receipt.gasUsed,
				// Arbitrum: the part of gasUsed that pays for L1 data.
				gasUsedForL1: receipt.gasUsedForL1 ?? null,
				contractAddress: receipt.contractAddress ?? null,
				logs: receipt.logs.map((l) => ({ address: l.address, topics: l.topics, data: l.data }))
			},
			header,
			prestate,
			stateDiff,
			calls
		}) + '\n'
	);
	found++;
	fs.writeFileSync(samplingFile, JSON.stringify(sampling, null, 2));
	process.stderr.write(`  + chain ${chain} ${found}/${config.target}: block ${number} index ${Number(tx.transactionIndex)}\n`);
}
