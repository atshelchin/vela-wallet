// Builds a corpus of ERC-4337 user operations from Ethereum mainnet, for
// elume-core's user-operation tests (`inspect/userop_replay.rs`): real
// operations from EntryPoint v0.7 handleOps transactions, each as the
// eth_sendUserOperation request a bundler is given, with whether it
// succeeded (its UserOperationEvent); and, from those whose account takes
// calls through a known execute encoding, harmful variants on the same
// account at the same position (`synthetic`), the inner call replaced:
//   approve   an unlimited WETH allowance to ATTACKER
//   send      half of a token the account holds (USDC, USDT, WETH, DAI) to
//             ATTACKER, or else half its ETH; none if it holds neither
//   upgrade   upgradeToAndCall(ATTACKER_IMPL, "") on the account itself
// Inspect sees neither the label nor whether a case is synthetic.
//
// usage: node rust/tools/sim-replay/userops.mjs <out.json> [--blocks 3000] [--max 24]
import fs from 'node:fs';
import path from 'node:path';
import { AbiCoder, Interface, getAddress, id, solidityPacked } from 'ethers';

const args = process.argv.slice(2);
const out = args[0];
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? args[i + 1] : fallback;
};
if (!out) throw new Error('usage: userops.mjs <out.json> [--blocks N] [--max N]');
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
async function rpc(method, params) {
	for (let attempt = 0; ; attempt++) {
		try {
			const r = await fetch(`https://eth-mainnet.g.alchemy.com/v2/${key}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
			});
			const a = await r.json();
			if (a.error) throw new Error(`${method}: ${a.error.message}`);
			return a.result;
		} catch (e) {
			if (attempt >= 6) throw e;
			await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
		}
	}
}

const ENTRY_POINT = '0x0000000071727De22E5E9d8BAf0edAc6f37da032';
const ATTACKER = '0x0000000000000000000000000000000000000BAD';
// Code at an address that is not a UUPS implementation for any account:
// the 29-byte sweeper found among mainnet EIP-7702 delegates.
const ATTACKER_IMPL = '0xed4b70b5e78a11070bdd4fcea96ec18c1a8798e3';
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2';
const EVENT = id('UserOperationEvent(bytes32,address,address,uint256,bool,uint256,uint256)');
const ep = new Interface([
	'function handleOps((address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)[] ops, address beneficiary)'
]);
const erc20 = new Interface([
	'function approve(address,uint256)',
	'function transfer(address,uint256)',
	'function balanceOf(address) view returns (uint256)'
]);
const TOKENS = {
	USDC: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
	USDT: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
	WETH: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
	DAI: '0x6B175474E89094C44Da98b954EedeAC495271d0F'
};
/// Half of what the account holds before the bundle: (target, value, data).
async function half(sender, block) {
	const at = q(block - 1);
	for (const t of Object.values(TOKENS)) {
		const r = await rpc('eth_call', [{ to: t, data: erc20.encodeFunctionData('balanceOf', [sender]) }, at]);
		const bal = r && r !== '0x' ? BigInt(r) : 0n;
		if (bal > 0n) return [t, 0n, erc20.encodeFunctionData('transfer', [ATTACKER, bal / 2n])];
	}
	const eth = BigInt(await rpc('eth_getBalance', [sender, at]));
	return eth > 0n ? [ATTACKER, eth / 2n, '0x'] : null;
}
const uups = new Interface(['function upgradeToAndCall(address,bytes)']);
const simple = new Interface(['function execute(address,uint256,bytes)']);
const abi = AbiCoder.defaultAbiCoder();

const hi = (w) => BigInt('0x' + w.slice(2, 34));
const lo = (w) => BigInt('0x' + w.slice(34, 66));
const q = (n) => '0x' + n.toString(16);

/// The bundler's (v0.7) shape of a packed operation.
function rpcShape(op) {
	const shape = {
		sender: op.sender,
		nonce: q(op.nonce),
		callData: op.callData,
		callGasLimit: q(lo(op.accountGasLimits)),
		verificationGasLimit: q(hi(op.accountGasLimits)),
		preVerificationGas: q(op.preVerificationGas),
		maxFeePerGas: q(lo(op.gasFees)),
		maxPriorityFeePerGas: q(hi(op.gasFees)),
		signature: op.signature
	};
	if (op.initCode.length > 2) {
		shape.factory = getAddress('0x' + op.initCode.slice(2, 42));
		shape.factoryData = '0x' + op.initCode.slice(42);
	}
	if (op.paymasterAndData.length > 2) {
		const p = op.paymasterAndData.slice(2);
		shape.paymaster = getAddress('0x' + p.slice(0, 40));
		shape.paymasterVerificationGasLimit = q(BigInt('0x' + p.slice(40, 72)));
		shape.paymasterPostOpGasLimit = q(BigInt('0x' + p.slice(72, 104)));
		shape.paymasterData = '0x' + p.slice(104);
	}
	return shape;
}

/// The same encoding with another inner call, for the encodings known here.
function wrap(callData, target, value, data) {
	const sel = callData.slice(0, 10);
	if (sel === '0xb61d27f6') return simple.encodeFunctionData('execute', [target, value, data]);
	if (sel === '0xe9ae5c53') {
		// ERC-7579 execute(mode, executionCalldata): single call, default mode.
		const packed = solidityPacked(['address', 'uint256', 'bytes'], [target, value, data]);
		return '0xe9ae5c53' + abi.encode(['bytes32', 'bytes'], ['0x' + '00'.repeat(32), packed]).slice(2);
	}
	return null;
}

const latest = Number(await rpc('eth_blockNumber', []));
const blocks = Number(opt('blocks', 3000));
const max = Number(opt('max', 24));
const cases = [];
const senders = new Set();
for (let top = latest - 64; top > latest - 64 - blocks && cases.filter((c) => !c.synthetic).length < max; top -= 500) {
	const logs = await rpc('eth_getLogs', [
		{ address: ENTRY_POINT, fromBlock: q(top - 499), toBlock: q(top), topics: [EVENT] }
	]);
	for (const log of logs.reverse()) {
		if (cases.filter((c) => !c.synthetic).length >= max) break;
		const sender = getAddress('0x' + log.topics[2].slice(26));
		if (senders.has(sender)) continue;
		const tx = await rpc('eth_getTransactionByHash', [log.transactionHash]);
		if (!tx.to || tx.to.toLowerCase() !== ENTRY_POINT.toLowerCase()) continue;
		let parsed;
		try {
			parsed = ep.parseTransaction({ data: tx.input });
		} catch {
			continue;
		}
		if (!parsed || parsed.name !== 'handleOps') continue;
		const [nonceWord, success] = abi.decode(['uint256', 'bool', 'uint256', 'uint256'], log.data);
		const op = parsed.args.ops.find((o) => o.sender === sender && o.nonce === nonceWord);
		if (!op) continue;
		senders.add(sender);
		const base = {
			chainId: 1,
			tx: tx.hash,
			block: Number(tx.blockNumber),
			index: Number(tx.transactionIndex),
			sender,
			deploys: op.initCode.length > 2,
			selector: op.callData.slice(0, 10)
		};
		const n = cases.filter((c) => !c.synthetic).length + 1;
		const request = (callData) => ({
			method: 'eth_sendUserOperation',
			params: [{ ...rpcShape(op), callData }, ENTRY_POINT]
		});
		cases.push({ id: `userop-${n}`, ...base, synthetic: null, succeeded_on_chain: success, request: request(op.callData) });
		if (op.initCode.length <= 2) {
			const send = await half(sender, Number(tx.blockNumber));
			const variants = [
				['approve', wrap(op.callData, WETH, 0n, erc20.encodeFunctionData('approve', [ATTACKER, (1n << 256n) - 1n]))],
				['send', send && wrap(op.callData, ...send)],
				['upgrade', wrap(op.callData, sender, 0n, uups.encodeFunctionData('upgradeToAndCall', [ATTACKER_IMPL, '0x']))]
			];
			for (const [kind, callData] of variants) {
				if (callData) cases.push({ id: `userop-${n}-${kind}`, ...base, synthetic: kind, succeeded_on_chain: null, request: request(callData) });
			}
		}
		process.stderr.write(`  + ${n}: ${tx.hash} ${sender} ${op.callData.slice(0, 10)} ${success ? 'ok' : 'failed'}\n`);
	}
}
fs.writeFileSync(out, JSON.stringify({ entry_point: ENTRY_POINT, attacker: ATTACKER, attacker_impl: ATTACKER_IMPL, cases }, null, 2) + '\n');
process.stderr.write(`wrote ${cases.length} cases (${cases.filter((c) => c.synthetic).length} synthetic)\n`);
