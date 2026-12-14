// Builds a corpus of ordinary Safe transactions from Ethereum mainnet, for
// elume-core's blind and negative-sample tests (`inspect/benign_replay.rs`):
// executions that succeeded on chain, rebuilt as the SafeTx an owner signed,
// so Inspect can be run on each, at its own position, without being told
// what it is.
//
// Discovery is by the Safe's own events: ExecutionSuccess for executions,
// with categories from what the execution is and emits (sampling labels from
// address and selector lists and event topics, claiming nothing about the
// contracts):
//   multisend          DELEGATECALL to a Safe MultiSend / MultiSendCallOnly
//   delegatecall       any other DELEGATECALL
//   upgrade            the execution emits ChangedMasterCopy (a singleton change)
//   owners             AddedOwner / RemovedOwner / ChangedThreshold
//   module-guard       EnabledModule / DisabledModule / ChangedGuard / ChangedFallbackHandler
//   approve            CALL with approve / increaseAllowance / setApprovalForAll
//   call               any other CALL
// Only executions sent straight to the Safe (`tx.to` is the Safe, calldata
// execTransaction) count. Each is rebuilt from the calldata, with the nonce
// that makes its EIP-712 hash equal the one ExecutionSuccess reports; the
// signer is the owner behind the first signature (ecrecover, eth_sign,
// approved hash or contract signature), as the Safe checks it.
//
// usage: node rust/tools/sim-replay/safes.mjs <out.json> [--to <block>] [--blocks 20000] [--target 4]
import fs from 'node:fs';
import path from 'node:path';
import { Interface, Signature, TypedDataEncoder, getAddress, hashMessage, id, recoverAddress } from 'ethers';

const args = process.argv.slice(2);
const out = args[0];
const flag = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? Number(args[i + 1]) : fallback;
};
if (!out) throw new Error('usage: safes.mjs <out.json> [--to N] [--blocks N] [--target N]');
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
const url = `https://eth-mainnet.g.alchemy.com/v2/${key}`;
async function rpc(method, params) {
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

const safe = new Interface([
	'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)',
	'function nonce() view returns (uint256)',
	'function VERSION() view returns (string)'
]);
const TOPIC = {
	success: id('ExecutionSuccess(bytes32,uint256)'),
	masterCopy: id('ChangedMasterCopy(address)'),
	addedOwner: id('AddedOwner(address)'),
	removedOwner: id('RemovedOwner(address)'),
	threshold: id('ChangedThreshold(uint256)'),
	enabledModule: id('EnabledModule(address)'),
	disabledModule: id('DisabledModule(address)'),
	guard: id('ChangedGuard(address)'),
	fallback: id('ChangedFallbackHandler(address)')
};
// Safe's MultiSend and MultiSendCallOnly deployments (safe-deployments:
// 1.1.1, 1.3.0 canonical and EIP-155, 1.4.1). A sampling label only.
const MULTISEND = new Set(
	[
		'0x8D29bE29923b68abfDD21e541b9374737B49cdAD',
		'0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761',
		'0x40A2aCCbd92BCA938b02010E17A5b8929b49130D',
		'0x998739BFdAAdde7C933B942a68053933098f9EDa',
		'0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B',
		'0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526',
		'0x9641d764fc13c8B624c04430C7356C1C7C8102e2'
	].map((a) => a.toLowerCase())
);
const APPROVALS = ['0x095ea7b3', '0x39509351', '0xa22cb465'];

const to = flag('to', Number(await rpc('eth_blockNumber', [])) - 64);
const blocks = flag('blocks', 20000);
const target = flag('target', 4);
const want = { multisend: 2 * target, delegatecall: target, upgrade: target, owners: target, 'module-guard': target, approve: target, call: target };
const found = Object.fromEntries(Object.keys(want).map((c) => [c, []]));
const usedSafes = new Set();
// Rare categories are found by their own events afterwards; the scan of
// executions stops once the common ones are full.
const RARE = ['upgrade', 'module-guard', 'owners'];
const commonFull = () => Object.entries(want).every(([c, n]) => RARE.includes(c) || found[c].length >= n);

function category(input, receipt, safeAddress) {
	const topics = receipt.logs.filter((l) => l.address.toLowerCase() === safeAddress).map((l) => l.topics[0]);
	if (topics.includes(TOPIC.masterCopy)) return 'upgrade';
	if ([TOPIC.addedOwner, TOPIC.removedOwner, TOPIC.threshold].some((t) => topics.includes(t))) return 'owners';
	if ([TOPIC.enabledModule, TOPIC.disabledModule, TOPIC.guard, TOPIC.fallback].some((t) => topics.includes(t)))
		return 'module-guard';
	if (Number(input.operation) === 1) return MULTISEND.has(input.to.toLowerCase()) ? 'multisend' : 'delegatecall';
	if (APPROVALS.includes(input.data.slice(0, 10))) return 'approve';
	return 'call';
}

/// The owner behind the first signature, as the Safe reads it.
function firstSigner(signatures, hash) {
	const s = signatures.slice(2);
	if (s.length < 130) return null;
	const r = '0x' + s.slice(0, 64);
	const sv = '0x' + s.slice(64, 128);
	const v = parseInt(s.slice(128, 130), 16);
	if (v === 0 || v === 1) return getAddress('0x' + r.slice(26));
	if (v > 30) return recoverAddress(hashMessage(Buffer.from(hash.slice(2), 'hex')), Signature.from({ r, s: sv, v: v - 4 }));
	return recoverAddress(hash, Signature.from({ r, s: sv, v }));
}

async function rebuild(tx, receipt, success) {
	const parsed = safe.parseTransaction({ data: tx.input });
	if (!parsed || parsed.name !== 'execTransaction') return null;
	const [toAddr, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, signatures] = parsed.args;
	const parent = `0x${(Number(tx.blockNumber) - 1).toString(16)}`;
	const call = async (fn) =>
		safe.decodeFunctionResult(fn, await rpc('eth_call', [{ to: tx.to, data: safe.encodeFunctionData(fn) }, parent]))[0];
	const version = await call('VERSION').catch(() => null);
	if (!version || !/^1\.(1|2|3|4)\./.test(version)) return null;
	const legacy = /^1\.(1|2)\./.test(version);
	const domain = legacy ? { verifyingContract: tx.to } : { chainId: 1, verifyingContract: tx.to };
	const types = {
		SafeTx: [
			{ name: 'to', type: 'address' },
			{ name: 'value', type: 'uint256' },
			{ name: 'data', type: 'bytes' },
			{ name: 'operation', type: 'uint8' },
			{ name: 'safeTxGas', type: 'uint256' },
			{ name: 'baseGas', type: 'uint256' },
			{ name: 'gasPrice', type: 'uint256' },
			{ name: 'gasToken', type: 'address' },
			{ name: 'refundReceiver', type: 'address' },
			{ name: 'nonce', type: 'uint256' }
		]
	};
	const start = await call('nonce');
	const want = success.topics.length > 1 ? success.topics[1] : '0x' + success.data.slice(2, 66);
	for (let k = 0n; k < 8n; k++) {
		const message = { to: toAddr, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver, nonce: start + k };
		const hash = TypedDataEncoder.hash(domain, types, message);
		if (hash.toLowerCase() !== want.toLowerCase()) continue;
		const signer = firstSigner(signatures, hash);
		if (!signer) return null;
		const typed = {
			types: {
				EIP712Domain: [
					...(legacy ? [] : [{ name: 'chainId', type: 'uint256' }]),
					{ name: 'verifyingContract', type: 'address' }
				],
				...types
			},
			primaryType: 'SafeTx',
			domain,
			message: {
				to: toAddr,
				value: value.toString(),
				data,
				operation: Number(operation),
				safeTxGas: safeTxGas.toString(),
				baseGas: baseGas.toString(),
				gasPrice: gasPrice.toString(),
				gasToken,
				refundReceiver,
				nonce: (start + k).toString()
			}
		};
		return {
			version,
			hash,
			request: { method: 'eth_signTypedData_v4', params: [signer, JSON.stringify(typed)] }
		};
	}
	return null;
}

const step = 2000;
let rejected = 0;
for (let hi = to; hi > to - blocks && !commonFull(); hi -= step) {
	const lo = Math.max(hi - step + 1, to - blocks + 1);
	const logs = await rpc('eth_getLogs', [{ fromBlock: `0x${lo.toString(16)}`, toBlock: `0x${hi.toString(16)}`, topics: [TOPIC.success] }]);
	process.stderr.write(`blocks ${lo}-${hi}: ${logs.length} executions · ${Object.entries(found).map(([c, l]) => `${c} ${l.length}/${want[c]}`).join(', ')}\n`);
	// Spread over the range: every 7th log, then the rest.
	const order = [...logs.filter((_, i) => i % 7 === 0), ...logs.filter((_, i) => i % 7 !== 0)];
	for (const log of order) {
		if (commonFull()) break;
		const safeAddress = log.address.toLowerCase();
		if (usedSafes.has(safeAddress)) continue;
		const tx = await rpc('eth_getTransactionByHash', [log.transactionHash]);
		if (!tx.to || tx.to.toLowerCase() !== safeAddress || !tx.input.startsWith('0x6a761202')) continue;
		const receipt = await rpc('eth_getTransactionReceipt', [tx.hash]);
		if (receipt.status !== '0x1') continue;
		const input = safe.parseTransaction({ data: tx.input }).args;
		const c = category({ to: input[0], data: input[2], operation: input[3] }, receipt, safeAddress);
		if (found[c].length >= want[c]) continue;
		const rebuilt = await rebuild(tx, receipt, log).catch(() => null);
		if (!rebuilt) {
			rejected++;
			continue;
		}
		usedSafes.add(safeAddress);
		found[c].push({
			id: `${c}-${found[c].length + 1}`,
			category: c,
			chainId: 1,
			tx: tx.hash,
			block: Number(tx.blockNumber),
			index: Number(tx.transactionIndex),
			safe: getAddress(safeAddress),
			version: rebuilt.version,
			rebuild_verification: `the SafeTx hash rebuilt here (${rebuilt.hash}) is the one the Safe emitted in ExecutionSuccess in ${tx.hash}; the signer is the owner behind its first signature`,
			request: rebuilt.request
		});
		process.stderr.write(`  + ${c} ${found[c].length}/${want[c]}: ${tx.hash} (Safe ${rebuilt.version})\n`);
	}
}
// The rarer categories, by their own events over a wider range.
for (const [c, topics] of [
	['upgrade', [TOPIC.masterCopy]],
	['module-guard', [TOPIC.enabledModule, TOPIC.guard, TOPIC.fallback, TOPIC.disabledModule]],
	['owners', [TOPIC.addedOwner, TOPIC.removedOwner, TOPIC.threshold]]
]) {
	for (let hi = to; found[c].length < want[c] && hi > to - 40 * blocks; hi -= 10 * step) {
		const lo = hi - 10 * step + 1;
		const logs = await rpc('eth_getLogs', [{ fromBlock: `0x${lo.toString(16)}`, toBlock: `0x${hi.toString(16)}`, topics: [topics] }]);
		process.stderr.write(`${c}: blocks ${lo}-${hi}: ${logs.length} events · ${found[c].length}/${want[c]}\n`);
		for (const log of logs.reverse()) {
			if (found[c].length >= want[c]) break;
			const safeAddress = log.address.toLowerCase();
			if (usedSafes.has(safeAddress)) continue;
			const tx = await rpc('eth_getTransactionByHash', [log.transactionHash]);
			if (!tx.to || tx.to.toLowerCase() !== safeAddress || !tx.input.startsWith('0x6a761202')) continue;
			const receipt = await rpc('eth_getTransactionReceipt', [tx.hash]);
			const success = receipt.logs.find((l) => l.address.toLowerCase() === safeAddress && l.topics[0] === TOPIC.success);
			if (receipt.status !== '0x1' || !success) continue;
			const input = safe.parseTransaction({ data: tx.input }).args;
			if (category({ to: input[0], data: input[2], operation: input[3] }, receipt, safeAddress) !== c) continue;
			const rebuilt = await rebuild(tx, receipt, success).catch(() => null);
			if (!rebuilt) {
				rejected++;
				continue;
			}
			usedSafes.add(safeAddress);
			found[c].push({
				id: `${c}-${found[c].length + 1}`,
				category: c,
				chainId: 1,
				tx: tx.hash,
				block: Number(tx.blockNumber),
				index: Number(tx.transactionIndex),
				safe: getAddress(safeAddress),
				version: rebuilt.version,
				rebuild_verification: `the SafeTx hash rebuilt here (${rebuilt.hash}) is the one the Safe emitted in ExecutionSuccess in ${tx.hash}; the signer is the owner behind its first signature`,
				request: rebuilt.request
			});
			process.stderr.write(`  + ${c} ${found[c].length}/${want[c]}: ${tx.hash} (Safe ${rebuilt.version})\n`);
		}
	}
}
const cases = Object.values(found).flat();
fs.writeFileSync(
	out,
	JSON.stringify({ range: { to, blocks }, rejected, short: Object.fromEntries(Object.entries(want).map(([c, n]) => [c, n - found[c].length]).filter(([, n]) => n > 0)), cases }, null, 2) + '\n'
);
process.stderr.write(`wrote ${cases.length} cases (${rejected} not rebuilt) to ${out}\n`);
