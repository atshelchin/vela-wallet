// Asks each canonical EntryPoint on Ethereum mainnet for the userOpHash of a
// few synthetic operations (its own getUserOpHash, an eth_call), and ethers
// for the executeUserOp calldata, so elume_core::erc4337 is checked against
// the chain. Writes the cases as JSON.
//
// usage: node rust/tools/sim-replay/user-op-hashes.mjs <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { Interface } from 'ethers';

const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
const url = `https://eth-mainnet.g.alchemy.com/v2/${key}`;
const ethCall = async (to, data) => {
	const r = await (
		await fetch(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] })
		})
	).json();
	if (r.error) throw new Error(r.error.message);
	return r.result;
};

const PACKED = '(address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData,bytes signature)';
const v07 = new Interface([`function getUserOpHash(${PACKED} userOp) view returns (bytes32)`, `function executeUserOp(${PACKED} userOp, bytes32 userOpHash)`]);
const v06 = new Interface([
	'function getUserOpHash((address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature) userOp) view returns (bytes32)'
]);
const word = (high, low) => '0x' + BigInt(high).toString(16).padStart(32, '0') + BigInt(low).toString(16).padStart(32, '0');
const ops = [
	{ sender: '0x1111111111111111111111111111111111111111', nonce: '0', initCode: '0x', callData: '0x', verificationGasLimit: 100000, callGasLimit: 200000, preVerificationGas: 50000, maxPriorityFeePerGas: 1000000000, maxFeePerGas: 30000000000, paymasterAndData: '0x', signature: '0x' },
	{ sender: '0x2222222222222222222222222222222222222222', nonce: '18446744073709551617', initCode: '0x91e60e0613810449d098b0b5ec8b51a0fe8c89855fbfb9cf00000000000000000000000000000000000000000000000000000000000000aa', callData: '0xb61d27f6000000000000000000000000a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', verificationGasLimit: 500000, callGasLimit: 7, preVerificationGas: 1, maxPriorityFeePerGas: 2, maxFeePerGas: 3, paymasterAndData: '0x777777777777aec03fd955926dbf81597e66834c0000000000000000000000000000000000000000000000000000000000000000', signature: '0x' + 'ab'.repeat(65) }
];
const ENTRY_POINTS = {
	'0.6': '0x5FF137D4b0FDCD49DcA30c7CF57E578a026d2789',
	'0.7': '0x0000000071727De22E5E9d8BAf0edAc6f37da032',
	'0.8': '0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108',
	'0.9': '0x433709009B8330FDa32311DF1C2AFA402eD8D009'
};
const cases = [];
for (const op of ops) {
	const packed = { sender: op.sender, nonce: op.nonce, initCode: op.initCode, callData: op.callData,
		accountGasLimits: word(op.verificationGasLimit, op.callGasLimit), preVerificationGas: op.preVerificationGas,
		gasFees: word(op.maxPriorityFeePerGas, op.maxFeePerGas), paymasterAndData: op.paymasterAndData, signature: op.signature };
	const hashes = {};
	for (const [version, ep] of Object.entries(ENTRY_POINTS)) {
		const data = version === '0.6'
			? v06.encodeFunctionData('getUserOpHash', [{ sender: op.sender, nonce: op.nonce, initCode: op.initCode, callData: op.callData, callGasLimit: op.callGasLimit, verificationGasLimit: op.verificationGasLimit, preVerificationGas: op.preVerificationGas, maxFeePerGas: op.maxFeePerGas, maxPriorityFeePerGas: op.maxPriorityFeePerGas, paymasterAndData: op.paymasterAndData, signature: op.signature }])
			: v07.encodeFunctionData('getUserOpHash', [packed]);
		hashes[version] = await ethCall(ep, data);
		console.log(version, op.sender.slice(0, 6), hashes[version]);
	}
	cases.push({ op: packed, hashes, executeUserOp: v07.encodeFunctionData('executeUserOp', [packed, hashes['0.7']]) });
}
const block = await (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }) })).json();
fs.writeFileSync(process.argv[2], JSON.stringify({ chainId: 1, block: Number(block.result), entryPoints: ENTRY_POINTS, cases }, null, 2) + '\n');
