// UniswapX orders filled on Ethereum mainnet (and V3, unused there, on Arbitrum), as the typed data their
// swappers signed: for each reactor elume recognizes, recent Fill events,
// each transaction traced (callTracer, from the archive node) for the order the reactor was given,
// the order rebuilt as Permit2's PermitWitnessTransferFrom with the witness
// type the reactor passes Permit2, and the swapper's signature recovered
// from that typed data's digest. A recovered swapper means Permit2 accepted
// a signature over exactly this type on chain: the witness type string is
// checked against the deployed reactor, whole. Writes the cases as JSON.
//
// usage: node rust/tools/sim-replay/uniswapx.mjs <out.json> [per reactor, default 3]
import fs from 'node:fs';
import path from 'node:path';
import { AbiCoder, Interface, TypedDataEncoder, recoverAddress, getAddress, id } from 'ethers';

const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
const alchemy = (network) => `https://${network}.g.alchemy.com/v2/${key}`;
const rpcAt = async (url, method, params) => {
	for (let attempt = 1; ; attempt++) {
		let r;
		try {
			r = await (
				await fetch(url, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
				})
			).json();
		} catch (e) {
			// The network, not the node: try again (the URL holds the key, never printed).
			if (attempt < 4) continue;
			throw new Error(`${method}: ${e.cause?.code ?? e.message}`, { cause: e });
		}
		if (r.error) throw new Error(`${method}: ${r.error.message}`);
		return r.result;
	}
};


const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const INFO = 'tuple(address reactor,address swapper,uint256 nonce,uint256 deadline,address additionalValidationContract,bytes additionalValidationData)';
const DUTCH_INPUT = 'tuple(address token,uint256 startAmount,uint256 endAmount)';
const DUTCH_OUTPUT = 'tuple(address token,uint256 startAmount,uint256 endAmount,address recipient)';
const CURVE = 'tuple(uint256 relativeBlocks,int256[] relativeAmounts)';
const T = {
	OrderInfo: [
		{ name: 'reactor', type: 'address' },
		{ name: 'swapper', type: 'address' },
		{ name: 'nonce', type: 'uint256' },
		{ name: 'deadline', type: 'uint256' },
		{ name: 'additionalValidationContract', type: 'address' },
		{ name: 'additionalValidationData', type: 'bytes' }
	],
	TokenPermissions: [
		{ name: 'token', type: 'address' },
		{ name: 'amount', type: 'uint256' }
	],
	DutchOutput: [
		{ name: 'token', type: 'address' },
		{ name: 'startAmount', type: 'uint256' },
		{ name: 'endAmount', type: 'uint256' },
		{ name: 'recipient', type: 'address' }
	],
	NonlinearDutchDecay: [
		{ name: 'relativeBlocks', type: 'uint256' },
		{ name: 'relativeAmounts', type: 'int256[]' }
	]
};
const info = (i) => ({
	reactor: i.reactor,
	swapper: i.swapper,
	nonce: i.nonce.toString(),
	deadline: i.deadline.toString(),
	additionalValidationContract: i.additionalValidationContract,
	additionalValidationData: i.additionalValidationData
});
const curve = (c) => ({ relativeBlocks: c.relativeBlocks.toString(), relativeAmounts: c.relativeAmounts.map(String) });

const REACTORS = [
	{
		name: 'ExclusiveDutchOrderReactor',
		address: '0x6000da47483062A0D734Ba3dc7576Ce6A0B645C4',
		witness: 'ExclusiveDutchOrder',
		abi: `tuple(${INFO} info,uint256 decayStartTime,uint256 decayEndTime,address exclusiveFiller,uint256 exclusivityOverrideBps,${DUTCH_INPUT} input,${DUTCH_OUTPUT}[] outputs)`,
		types: {
			ExclusiveDutchOrder: [
				{ name: 'info', type: 'OrderInfo' },
				{ name: 'decayStartTime', type: 'uint256' },
				{ name: 'decayEndTime', type: 'uint256' },
				{ name: 'exclusiveFiller', type: 'address' },
				{ name: 'exclusivityOverrideBps', type: 'uint256' },
				{ name: 'inputToken', type: 'address' },
				{ name: 'inputStartAmount', type: 'uint256' },
				{ name: 'inputEndAmount', type: 'uint256' },
				{ name: 'outputs', type: 'DutchOutput[]' }
			],
			DutchOutput: T.DutchOutput,
			OrderInfo: T.OrderInfo
		},
		message: (o) => ({
			info: info(o.info),
			decayStartTime: o.decayStartTime.toString(),
			decayEndTime: o.decayEndTime.toString(),
			exclusiveFiller: o.exclusiveFiller,
			exclusivityOverrideBps: o.exclusivityOverrideBps.toString(),
			inputToken: o.input.token,
			inputStartAmount: o.input.startAmount.toString(),
			inputEndAmount: o.input.endAmount.toString(),
			outputs: o.outputs.map((x) => ({ token: x.token, startAmount: x.startAmount.toString(), endAmount: x.endAmount.toString(), recipient: x.recipient }))
		}),
		input: (o) => ({ token: o.input.token, max: o.input.endAmount })
	},
	{
		name: 'V2DutchOrderReactor',
		address: '0x00000011F84B9aa48e5f8aA8B9897600006289Be',
		witness: 'V2DutchOrder',
		abi: `tuple(${INFO} info,address cosigner,${DUTCH_INPUT} baseInput,${DUTCH_OUTPUT}[] baseOutputs,tuple(uint256 decayStartTime,uint256 decayEndTime,address exclusiveFiller,uint256 exclusivityOverrideBps,uint256 inputAmount,uint256[] outputAmounts) cosignerData,bytes cosignature)`,
		types: {
			V2DutchOrder: [
				{ name: 'info', type: 'OrderInfo' },
				{ name: 'cosigner', type: 'address' },
				{ name: 'baseInputToken', type: 'address' },
				{ name: 'baseInputStartAmount', type: 'uint256' },
				{ name: 'baseInputEndAmount', type: 'uint256' },
				{ name: 'baseOutputs', type: 'DutchOutput[]' }
			],
			DutchOutput: T.DutchOutput,
			OrderInfo: T.OrderInfo
		},
		message: (o) => ({
			info: info(o.info),
			cosigner: o.cosigner,
			baseInputToken: o.baseInput.token,
			baseInputStartAmount: o.baseInput.startAmount.toString(),
			baseInputEndAmount: o.baseInput.endAmount.toString(),
			baseOutputs: o.baseOutputs.map((x) => ({ token: x.token, startAmount: x.startAmount.toString(), endAmount: x.endAmount.toString(), recipient: x.recipient }))
		}),
		input: (o) => ({ token: o.baseInput.token, max: o.baseInput.endAmount })
	},
	{
		name: 'V3DutchOrderReactor',
		address: '0x0000000015757c461808EA25Eb309638B62681cf',
		witness: 'V3DutchOrder',
		abi: `tuple(${INFO} info,address cosigner,uint256 startingBaseFee,tuple(address token,uint256 startAmount,${CURVE} curve,uint256 maxAmount,uint256 adjustmentPerGweiBaseFee) baseInput,tuple(address token,uint256 startAmount,${CURVE} curve,address recipient,uint256 minAmount,uint256 adjustmentPerGweiBaseFee)[] baseOutputs,tuple(uint256 decayStartBlock,address exclusiveFiller,uint256 exclusivityOverrideBps,uint256 inputAmount,uint256[] outputAmounts) cosignerData,bytes cosignature)`,
		types: {
			V3DutchOrder: [
				{ name: 'info', type: 'OrderInfo' },
				{ name: 'cosigner', type: 'address' },
				{ name: 'startingBaseFee', type: 'uint256' },
				{ name: 'baseInput', type: 'V3DutchInput' },
				{ name: 'baseOutputs', type: 'V3DutchOutput[]' }
			],
			V3DutchInput: [
				{ name: 'token', type: 'address' },
				{ name: 'startAmount', type: 'uint256' },
				{ name: 'curve', type: 'NonlinearDutchDecay' },
				{ name: 'maxAmount', type: 'uint256' },
				{ name: 'adjustmentPerGweiBaseFee', type: 'uint256' }
			],
			V3DutchOutput: [
				{ name: 'token', type: 'address' },
				{ name: 'startAmount', type: 'uint256' },
				{ name: 'curve', type: 'NonlinearDutchDecay' },
				{ name: 'recipient', type: 'address' },
				{ name: 'minAmount', type: 'uint256' },
				{ name: 'adjustmentPerGweiBaseFee', type: 'uint256' }
			],
			NonlinearDutchDecay: T.NonlinearDutchDecay,
			OrderInfo: T.OrderInfo
		},
		message: (o) => ({
			info: info(o.info),
			cosigner: o.cosigner,
			startingBaseFee: o.startingBaseFee.toString(),
			baseInput: {
				token: o.baseInput.token,
				startAmount: o.baseInput.startAmount.toString(),
				curve: curve(o.baseInput.curve),
				maxAmount: o.baseInput.maxAmount.toString(),
				adjustmentPerGweiBaseFee: o.baseInput.adjustmentPerGweiBaseFee.toString()
			},
			baseOutputs: o.baseOutputs.map((x) => ({
				token: x.token,
				startAmount: x.startAmount.toString(),
				curve: curve(x.curve),
				recipient: x.recipient,
				minAmount: x.minAmount.toString(),
				adjustmentPerGweiBaseFee: x.adjustmentPerGweiBaseFee.toString()
			}))
		}),
		input: (o) => ({ token: o.baseInput.token, max: o.baseInput.maxAmount })
	},
	{
		name: 'V3DutchOrderReactor',
		address: '0xB274d5F4b833b61B340b654d600A864fB604a87c',
		chainId: 42161,
		network: 'arb-mainnet',
		witness: 'V3DutchOrder',
		abi: `tuple(${INFO} info,address cosigner,uint256 startingBaseFee,tuple(address token,uint256 startAmount,${CURVE} curve,uint256 maxAmount,uint256 adjustmentPerGweiBaseFee) baseInput,tuple(address token,uint256 startAmount,${CURVE} curve,address recipient,uint256 minAmount,uint256 adjustmentPerGweiBaseFee)[] baseOutputs,tuple(uint256 decayStartBlock,address exclusiveFiller,uint256 exclusivityOverrideBps,uint256 inputAmount,uint256[] outputAmounts) cosignerData,bytes cosignature)`,
		types: {
			V3DutchOrder: [
				{ name: 'info', type: 'OrderInfo' },
				{ name: 'cosigner', type: 'address' },
				{ name: 'startingBaseFee', type: 'uint256' },
				{ name: 'baseInput', type: 'V3DutchInput' },
				{ name: 'baseOutputs', type: 'V3DutchOutput[]' }
			],
			V3DutchInput: [
				{ name: 'token', type: 'address' },
				{ name: 'startAmount', type: 'uint256' },
				{ name: 'curve', type: 'NonlinearDutchDecay' },
				{ name: 'maxAmount', type: 'uint256' },
				{ name: 'adjustmentPerGweiBaseFee', type: 'uint256' }
			],
			V3DutchOutput: [
				{ name: 'token', type: 'address' },
				{ name: 'startAmount', type: 'uint256' },
				{ name: 'curve', type: 'NonlinearDutchDecay' },
				{ name: 'recipient', type: 'address' },
				{ name: 'minAmount', type: 'uint256' },
				{ name: 'adjustmentPerGweiBaseFee', type: 'uint256' }
			],
			NonlinearDutchDecay: T.NonlinearDutchDecay,
			OrderInfo: T.OrderInfo
		},
		message: (o) => ({
			info: info(o.info),
			cosigner: o.cosigner,
			startingBaseFee: o.startingBaseFee.toString(),
			baseInput: {
				token: o.baseInput.token,
				startAmount: o.baseInput.startAmount.toString(),
				curve: curve(o.baseInput.curve),
				maxAmount: o.baseInput.maxAmount.toString(),
				adjustmentPerGweiBaseFee: o.baseInput.adjustmentPerGweiBaseFee.toString()
			},
			baseOutputs: o.baseOutputs.map((x) => ({
				token: x.token,
				startAmount: x.startAmount.toString(),
				curve: curve(x.curve),
				recipient: x.recipient,
				minAmount: x.minAmount.toString(),
				adjustmentPerGweiBaseFee: x.adjustmentPerGweiBaseFee.toString()
			}))
		}),
		input: (o) => ({ token: o.baseInput.token, max: o.baseInput.maxAmount })
	}
];

const SIGNED = 'tuple(bytes order,bytes sig)';
const reactorAbi = new Interface([
	`function execute(${SIGNED} order)`,
	`function executeWithCallback(${SIGNED} order,bytes callbackData)`,
	`function executeBatch(${SIGNED}[] orders)`,
	`function executeBatchWithCallback(${SIGNED}[] orders,bytes callbackData)`
]);
const FILL_TOPIC = id('Fill(bytes32,address,address,uint256)');
const coder = AbiCoder.defaultAbiCoder();

/** Every call to `to` in a callTracer frame tree. */
function callsTo(frame, to, out = []) {
	if (frame.to?.toLowerCase() === to.toLowerCase() && frame.input?.length > 10) out.push(frame.input);
	for (const c of frame.calls ?? []) callsTo(c, to, out);
	return out;
}

const [outFile, perArg] = process.argv.slice(2);
const per = Number(perArg ?? 3);
const cases = [];
const heads = {};
for (const r of REACTORS) {
	const chainId = r.chainId ?? 1;
	const rpc = (method, params) => rpcAt(alchemy(r.network ?? 'eth-mainnet'), method, params);
	const head = Number(await rpc('eth_blockNumber', []));
	heads[chainId] = head;
	// Fill(bytes32 indexed orderHash, address indexed filler, address indexed swapper, uint256 nonce)
	let logs = [];
	for (let span = 2000, to = head; logs.length < per && to > head - 2_000_000; to -= span, span = Math.min(span * 2, 50_000)) {
		try {
			const got = await rpc('eth_getLogs', [{ address: r.address, topics: [FILL_TOPIC], fromBlock: '0x' + (to - span + 1).toString(16), toBlock: '0x' + to.toString(16) }]);
			logs = logs.concat(got.reverse());
		} catch {
			// Too many logs for the node in one span: a smaller one.
			span = Math.max(500, span / 4);
		}
	}
	console.log(`${r.name} on chain ${chainId}: ${logs.length} fills found`);
	const seen = new Set();
	let kept = 0;
	for (const log of logs) {
		if (kept >= per) break;
		if (seen.has(log.transactionHash)) continue;
		seen.add(log.transactionHash);
		const orderHash = log.topics[1];
		const trace = await rpc('debug_traceTransaction', [log.transactionHash, { tracer: 'callTracer' }]).catch((e) => {
			console.log(`  ${log.transactionHash}: not traced (${e.message})`);
			return null;
		});
		if (!trace) continue;
		const signed = callsTo(trace, r.address).flatMap((input) => {
			try {
				const call = reactorAbi.parseTransaction({ data: input });
				return call.name.startsWith('executeBatch') ? [...call.args[0]] : [call.args[0]];
			} catch {
				return [];
			}
		});
		for (const so of signed) {
			const [o] = coder.decode([r.abi], so.order);
			const message = r.message(o);
			const input = r.input(o);
			const typed = {
				types: {
					EIP712Domain: [
						{ name: 'name', type: 'string' },
						{ name: 'chainId', type: 'uint256' },
						{ name: 'verifyingContract', type: 'address' }
					],
					PermitWitnessTransferFrom: [
						{ name: 'permitted', type: 'TokenPermissions' },
						{ name: 'spender', type: 'address' },
						{ name: 'nonce', type: 'uint256' },
						{ name: 'deadline', type: 'uint256' },
						{ name: 'witness', type: r.witness }
					],
					TokenPermissions: T.TokenPermissions,
					...r.types
				},
				primaryType: 'PermitWitnessTransferFrom',
				domain: { name: 'Permit2', chainId, verifyingContract: PERMIT2 },
				message: {
					permitted: { token: input.token, amount: input.max.toString() },
					spender: r.address,
					nonce: message.info.nonce,
					deadline: message.info.deadline,
					witness: message
				}
			};
			// ethers takes the types without the domain's own.
			const types = Object.fromEntries(Object.entries(typed.types).filter(([name]) => name !== 'EIP712Domain'));
			const digest = TypedDataEncoder.hash(typed.domain, types, typed.message);
			const witnessHash = TypedDataEncoder.from(types).hashStruct(r.witness, message);
			let recovered = null;
			if ((so.sig.length - 2) / 2 === 65) {
				try {
					recovered = recoverAddress(digest, so.sig);
				} catch {
					// Not a valid secp256k1 signature: left unrecovered.
				}
			}
			const swapper = getAddress(o.info.swapper);
			const ok = recovered === swapper;
			console.log(
				`  ${r.witness} ${log.transactionHash} swapper ${swapper} ${ok ? 'RECOVERED' : recovered ? 'MISMATCH ' + recovered : 'not an EOA signature'}${witnessHash === orderHash ? ', order hash = Fill' : ''}`
			);
			if (!ok) continue;
			cases.push({
				reactor: r.name,
				chainId,
				tx: log.transactionHash,
				block: Number(log.blockNumber),
				signer: swapper.toLowerCase(),
				digest,
				orderHash: witnessHash,
				fillOrderHash: witnessHash === orderHash,
				typed
			});
			kept++;
			break;
		}
	}
}
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ heads, cases }, null, 1) + '\n');
