// Builds a replay corpus by transaction category from a fixed range of
// post-Osaka mainnet blocks, for elume-core's `replay_corpus` test.
//
// Each sample is one transaction, self-contained: the transaction, its
// receipt, its block's header, the exact state it read at its position in
// the block (`debug_traceTransaction`, `prestateTracer`), and what it changed
// (the same tracer in diff mode). No other transaction needs replaying.
//
// Discovery is targeted: categories that leave a trace in logs (ERC-4337
// UserOperationEvent, Safe ExecutionSuccess/Failure, bridge contracts) are
// found with eth_getLogs over the range; the rest by scanning every
// transaction of each block. Categories are sampling labels from address and
// selector lists; they claim nothing about the contracts.
//
// Reproducible and resumable: the range and targets are fixed in
// config.json on the first run; samples append to cases.jsonl as they are
// found; checkpoint.json records where each discovery stopped. Run again to
// resume. Progress (blocks, transactions, logs, RPC requests, samples per
// category, elapsed time) is printed every few seconds, unbuffered.
//
// Contract creation: every sample also carries the chain's own call frames
// (`callTracer`) and the receipt's contractAddress, so creations are compared
// with what the chain recorded. `create` (a deployment: no recipient) is
// found by the block scan; `create2` through the events of known CREATE2
// factories (and the deterministic-deployment proxy), and counts only if its
// trace has a CREATE2 frame; `4337-deploy` through EntryPoint
// AccountDeployed events. A candidate whose trace does not confirm its
// category is rejected and counted, never relabelled.
//
// usage: node rust/tools/sim-replay/corpus.mjs <dir> [--target 6] [--blocks 2000] [--categories a,b,c]
import fs from 'node:fs';
import path from 'node:path';
import { id } from 'ethers';

const args = process.argv.slice(2);
const dir = args[0];
if (!dir) throw new Error('usage: corpus.mjs <dir> [--target N] [--blocks N]');
const flag = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? Number(args[i + 1]) : fallback;
};
const text = (name) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? args[i + 1] : undefined;
};
fs.mkdirSync(dir, { recursive: true });
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
const url = `https://eth-mainnet.g.alchemy.com/v2/${key}`;

// --- Progress -------------------------------------------------------------------
const started = Date.now();
const stats = { blocks: 0, txs: 0, logs: 0, rpc: 0 };
let phase = 'starting';
let found = {};
const progress = () =>
	process.stderr.write(
		`[${((Date.now() - started) / 1000).toFixed(0)}s] ${phase} · blocks ${stats.blocks} · txs ${stats.txs} · ` +
			`logs ${stats.logs} · rpc ${stats.rpc} · ${Object.entries(found)
				.map(([c, n]) => `${c} ${n}`)
				.join(', ')}\n`
	);
const ticker = setInterval(progress, 5000);

async function rpc(method, params) {
	for (let attempt = 0; ; attempt++) {
		stats.rpc++;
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
			if (attempt >= 8) throw e;
			await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
		}
	}
}

// --- Categories -------------------------------------------------------------------
const selector = (signature) => id(signature).slice(0, 10);
const set = (...xs) => new Set(xs.map((x) => x.toLowerCase()));
const ENTRY_POINTS = set(
	'0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789', // v0.6
	'0x0000000071727De22E5E9d8BAF0edAc6f37da032', // v0.7
	'0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108' // v0.8
);
const MULTICALL = set('0xcA11bde05977b3631167028862bE2a173976CA11');
const MULTICALL_SELECTORS = set(
	selector('multicall(bytes[])'),
	selector('multicall(uint256,bytes[])'),
	selector('multicall(bytes32,bytes[])'),
	selector('aggregate3((address,bool,bytes)[])'),
	selector('aggregate((address,bytes)[])')
);
const ROUTER_SELECTORS = set(selector('execute(bytes,bytes[],uint256)'), selector('execute(bytes,bytes[])'));
const ROUTERS = set(
	'0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
	'0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45',
	'0xE592427A0AEce92De3Edee1F18E0157C05861564'
);
const AGGREGATORS = set(
	'0x111111125421cA6dc452d289314280a0f8842A65',
	'0x1111111254EEB25477B68fb85Ed929f73A960582',
	'0xDef1C0ded9bec7F1a1670819833240f027b25EfF',
	'0x6A000F20005980200259B80c5102003040001068',
	'0x9008D19f58AAbD9eD0D60971565AA8510560ab41',
	'0xCf5540fFFCdC3d510B18bFcA6d2b9987b0772559',
	'0x6131B5fae19EA4f9D964eAc0408E4408b66337b5'
);
const BRIDGES = set(
	'0x5c7BCd6E7De5423a257D81B442095a1a6ced35C5', // Across SpokePool
	'0x1231DEB6f5749EF6cE6943a275A1D3E7486F4EaE', // LI.FI diamond
	'0x99C9fc46f92E8a1c0deC1b1747d010903E884bE1', // Optimism L1StandardBridge
	'0x3154Cf16ccdb4C6d922629664174b904d80F2C35', // Base L1StandardBridge
	'0x4Dbd4fc535Ac27206064B68FfCf827b0A60BAB3f', // Arbitrum Inbox
	'0x72Ce9c846789fdB6fC1f34aC4AD25Dd9ef7031ef' // Arbitrum L1 gateway router
);
const SAFE = selector('execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)');
const SAFE_EVENTS = [id('ExecutionSuccess(bytes32,uint256)'), id('ExecutionFailure(bytes32,uint256)')];
const USER_OPERATION_EVENT = id('UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)');
const ERC20 = set(selector('transfer(address,uint256)'), selector('approve(address,uint256)'));
const ACCOUNT_DEPLOYED = id('AccountDeployed(bytes32,address,address,address)');
// Events of factories that deploy with CREATE2 (a sampling hint only: the
// trace decides). Safe ProxyFactory 1.3/1.4.1, Uniswap V3 and V2, CreateX.
const CREATE2_EVENTS = [
	id('ProxyCreation(address,address)'),
	id('PoolCreated(address,address,uint24,int24,address)'),
	id('PairCreated(address,address,address,uint256)'),
	id('ContractCreation(address,bytes32)'),
	id('ContractCreation(address)')
];
// Arachnid's deterministic-deployment proxy: CREATE2 of its calldata.
const CREATE2_PROXY = '0x4e59b44847b379578588920ca78fbf26c0b4956c';

/** The frames of a callTracer trace, depth first, each with whether it and every caller succeeded. */
function frames(call, out = [], callersOk = true) {
	const ok = callersOk && !call.error;
	out.push({ type: call.type, from: call.from, to: call.to, ok });
	for (const c of call.calls ?? []) frames(c, out, ok);
	return out;
}
// Whether a sample's own trace confirms its category.
const CONFIRM = {
	create: (calls) => calls.type === 'CREATE',
	create2: (calls) => calls.type !== 'CREATE' && frames(calls).some((f) => f.type === 'CREATE2'),
	'4337-deploy': (calls) => frames(calls).some((f) => f.type === 'CREATE' || f.type === 'CREATE2')
};

function category(tx) {
	const to = (tx.to ?? '').toLowerCase();
	const sel = (tx.input ?? '0x').slice(0, 10).toLowerCase();
	if (!tx.to) return 'create';
	if (to === CREATE2_PROXY) return 'create2';
	if (tx.type === '0x4') return '7702';
	if (ENTRY_POINTS.has(to)) return '4337-handleOps';
	if (sel === SAFE) return 'safe';
	if (BRIDGES.has(to)) return 'bridge';
	if (MULTICALL.has(to) || MULTICALL_SELECTORS.has(sel)) return 'multicall';
	if (ROUTERS.has(to) || ROUTER_SELECTORS.has(sel)) return 'router';
	if (AGGREGATORS.has(to)) return 'aggregator';
	if (tx.input === '0x' && tx.to) return 'eth-transfer';
	if (ERC20.has(sel)) return 'erc20';
	return null;
}

// --- Config, checkpoint, samples ---------------------------------------------------
const configFile = path.join(dir, 'config.json');
const checkpointFile = path.join(dir, 'checkpoint.json');
const casesFile = path.join(dir, 'cases.jsonl');
const OSAKA = 23_935_694;
if (!fs.existsSync(configFile)) {
	const latest = Number(await rpc('eth_blockNumber', []));
	const target = flag('target', 6);
	const categories = text('categories')?.split(',') ?? [
		'7702',
		'4337-handleOps',
		'safe',
		'bridge',
		'multicall',
		'router',
		'aggregator',
		'eth-transfer',
		'erc20'
	];
	const config = {
		// A fixed range, so the corpus can be rebuilt: [from - blocks + 1, from].
		from: latest - 64,
		blocks: flag('blocks', 2000),
		targets: Object.fromEntries(categories.map((c) => [c, target]))
	};
	if (config.from - config.blocks < OSAKA) throw new Error('the range reaches before Osaka');
	fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
}
const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
const checkpoint = fs.existsSync(checkpointFile)
	? JSON.parse(fs.readFileSync(checkpointFile, 'utf8'))
	: { logsCursor: {}, scanCursor: config.from, seen: [], unsupported: {}, rejected: {} };
checkpoint.rejected ??= {};
const seen = new Set(checkpoint.seen);
const lowest = config.from - config.blocks + 1;
// Diversity: within a category, one sample per block and per sender, so a
// single bundler or bot cannot fill a category with near-identical samples.
const usedBlocks = {};
const usedSenders = {};
const diverse = (c, tx) =>
	!(usedBlocks[c] ??= new Set()).has(Number(tx.blockNumber)) &&
	!(usedSenders[c] ??= new Set()).has(tx.from.toLowerCase());

found = Object.fromEntries(Object.keys(config.targets).map((c) => [c, 0]));
if (fs.existsSync(casesFile)) {
	for (const line of fs.readFileSync(casesFile, 'utf8').split('\n').filter(Boolean)) {
		const c = JSON.parse(line);
		found[c.category]++;
		(usedBlocks[c.category] ??= new Set()).add(c.number);
		(usedSenders[c.category] ??= new Set()).add(c.tx.from.toLowerCase());
	}
}
const save = () => {
	checkpoint.seen = [...seen];
	fs.writeFileSync(checkpointFile, JSON.stringify(checkpoint));
};
// A category not asked for counts as full: never sampled.
const full = (c) => !(c in config.targets) || found[c] >= config.targets[c];

/// Records one transaction as a sample of `c`, everything it needs included.
async function sample(c, tx) {
	if (seen.has(tx.hash) || full(c) || !diverse(c, tx)) return;
	seen.add(tx.hash);
	if (!['0x0', '0x1', '0x2', '0x4'].includes(tx.type)) {
		// Blob transactions are not replayed: counted, not substituted.
		checkpoint.unsupported[c] = (checkpoint.unsupported[c] ?? 0) + 1;
		save();
		return;
	}
	const calls = await rpc('debug_traceTransaction', [tx.hash, { tracer: 'callTracer' }]);
	if (CONFIRM[c] && !CONFIRM[c](calls)) {
		// Its own trace does not show this category: counted, not relabelled.
		checkpoint.rejected[c] = (checkpoint.rejected[c] ?? 0) + 1;
		save();
		return;
	}
	const [receipt, header, prestate, stateDiff] = await Promise.all([
		rpc('eth_getTransactionReceipt', [tx.hash]),
		rpc('eth_getBlockByHash', [tx.blockHash, false]),
		rpc('debug_traceTransaction', [tx.hash, { tracer: 'prestateTracer' }]),
		rpc('debug_traceTransaction', [tx.hash, { tracer: 'prestateTracer', tracerConfig: { diffMode: true } }])
	]);
	const headerOnly = { ...header };
	delete headerOnly.transactions;
	delete headerOnly.withdrawals;
	fs.appendFileSync(
		casesFile,
		JSON.stringify({
			kind: 'trace',
			category: c,
			number: Number(tx.blockNumber),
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
				contractAddress: receipt.contractAddress ?? null,
				logs: receipt.logs.map((l) => ({ address: l.address, topics: l.topics, data: l.data }))
			},
			header: headerOnly,
			prestate,
			stateDiff,
			calls
		}) + '\n'
	);
	found[c]++;
	usedBlocks[c].add(Number(tx.blockNumber));
	usedSenders[c].add(tx.from.toLowerCase());
	save();
	process.stderr.write(`  + ${c} ${found[c]}/${config.targets[c]}: block ${Number(tx.blockNumber)} index ${Number(tx.transactionIndex)}\n`);
}

// --- Discovery 1: logs, for categories that leave one ---------------------------------
// `accept`: which transactions a category takes from its logs (default: the
// ones whose own shape is that category's).
const byLogs = [
	{ c: '4337-handleOps', filter: { address: [...ENTRY_POINTS], topics: [USER_OPERATION_EVENT] } },
	{
		c: '4337-deploy',
		filter: { address: [...ENTRY_POINTS], topics: [ACCOUNT_DEPLOYED] },
		accept: (tx) => category(tx) === '4337-handleOps'
	},
	{ c: 'safe', filter: { topics: [SAFE_EVENTS] } },
	{ c: 'bridge', filter: { address: [...BRIDGES] } },
	// Any transaction that made one of these factories create (the trace confirms).
	{ c: 'create2', filter: { topics: [CREATE2_EVENTS] }, accept: (tx) => Boolean(tx.to) }
].filter(({ c }) => c in config.targets);
// Spread across the range: chunks of 100 blocks, 400 apart, then the gaps,
// so samples come from the whole range, not only its newest end.
const CHUNK = 100;
const STRIDE = 400;
// The chunks in a fixed order: the newest of every STRIDE first, then the gaps.
const chunks = [];
for (let offset = 0; offset < STRIDE; offset += CHUNK) {
	for (let top = config.from - offset; top >= lowest; top -= STRIDE) {
		chunks.push([Math.max(lowest, top - CHUNK + 1), top]);
	}
}
for (const { c, filter, accept = (tx) => category(tx) === c } of byLogs) {
	phase = `logs ${c}`;
	let next = typeof checkpoint.logsCursor[c] === 'number' && checkpoint.logsCursor[c] < chunks.length ? checkpoint.logsCursor[c] : 0;
	for (; next < chunks.length && !full(c); next++) {
		const [fromBlock, toBlock] = chunks[next];
		const logs = await rpc('eth_getLogs', [
			{ ...filter, fromBlock: `0x${fromBlock.toString(16)}`, toBlock: `0x${toBlock.toString(16)}` }
		]);
		stats.logs += logs.length;
		stats.blocks += toBlock - fromBlock + 1;
		// Newest first, then by position: a deterministic order. A block this
		// category already has a sample from is skipped before any fetch.
		const hashes = [
			...new Set(
				logs
					.filter((l) => !(usedBlocks[c] ??= new Set()).has(Number(l.blockNumber)))
					.sort(
						(a, b) =>
							Number(b.blockNumber) - Number(a.blockNumber) ||
							Number(a.transactionIndex) - Number(b.transactionIndex)
					)
					.map((l) => l.transactionHash)
			)
		];
		for (const hash of hashes) {
			if (full(c)) break;
			if (seen.has(hash)) continue;
			const tx = await rpc('eth_getTransactionByHash', [hash]);
			stats.txs++;
			// The log alone does not decide: the transaction must be one of this
			// category's own (a Safe called through another contract is not a
			// direct execTransaction, so it is not a 'safe' sample).
			if (accept(tx)) await sample(c, tx);
		}
		checkpoint.logsCursor[c] = next + 1;
		save();
	}
}

// --- Discovery 2: every transaction of each block, newest first ------------------------
phase = 'block scan';
while (Object.keys(config.targets).some((c) => !full(c)) && checkpoint.scanCursor >= lowest) {
	const n = checkpoint.scanCursor;
	const block = await rpc('eth_getBlockByNumber', [`0x${n.toString(16)}`, true]);
	stats.blocks++;
	for (const tx of block.transactions) {
		stats.txs++;
		const c = category(tx);
		if (c && !full(c)) await sample(c, tx);
	}
	checkpoint.scanCursor = n - 1;
	save();
}

clearInterval(ticker);
progress();
const report = Object.fromEntries(
	Object.entries(config.targets).map(([c, t]) => [
		c,
		{
			target: t,
			found: found[c],
			unsupported: checkpoint.unsupported[c] ?? 0,
			rejected: checkpoint.rejected[c] ?? 0,
			short: Math.max(0, t - found[c])
		}
	])
);
fs.writeFileSync(path.join(dir, 'sampling.json'), JSON.stringify({ range: [lowest, config.from], ...report }, null, 2));
for (const [c, r] of Object.entries(report)) {
	process.stderr.write(
		`${c}: ${r.found}/${r.target}${r.short ? ` — SHORT by ${r.short} in blocks ${lowest}..${config.from}` : ''}${r.unsupported ? ` (${r.unsupported} blob transactions skipped)` : ''}${r.rejected ? ` (${r.rejected} candidates rejected by their trace)` : ''}\n`
	);
}
