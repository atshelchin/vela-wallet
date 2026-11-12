// What the deployer page computes, without the page: tested in test/lib.test.mjs.
import {
	concat,
	encodeAbiParameters,
	encodeFunctionData,
	getContractAddress,
	hashTypedData,
	keccak256,
	pad,
	parseAbi,
	toBytes,
	zeroAddress
} from 'viem';

/** The deterministic CREATE2 factory (Arachnid), at the same address on every EVM chain. */
export const CREATE2_FACTORY = '0x4e59b44847b379578588920cA78FbF26c0B4956C';

export const SAFE_ABI = parseAbi([
	'function VERSION() view returns (string)',
	'function getOwners() view returns (address[])',
	'function getThreshold() view returns (uint256)',
	'function nonce() view returns (uint256)',
	'function approvedHashes(address owner, bytes32 hash) view returns (uint256)',
	'function approveHash(bytes32 hashToApprove)',
	'function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures) payable returns (bool)'
]);

export const ERC20_ABI = parseAbi([
	'function decimals() view returns (uint8)',
	'function symbol() view returns (string)'
]);

/** The salt, init code and address of a Sub3Checkout deployment through the CREATE2 factory. */
export function deployment({ bytecode, treasury, saltLabel }) {
	const salt = keccak256(toBytes(saltLabel));
	const constructorArgs = encodeAbiParameters([{ type: 'address' }], [treasury]);
	const initCode = concat([bytecode, constructorArgs]);
	const address = getContractAddress({ opcode: 'CREATE2', from: CREATE2_FACTORY, salt, bytecode: initCode });
	// The factory takes the 32-byte salt followed by the init code as plain calldata.
	return { salt, constructorArgs, initCode, initCodeHash: keccak256(initCode), address, data: concat([salt, initCode]) };
}

/** The Safe transaction that makes the treasury call `initialize(token)` on the checkout. */
export function initializeTx(abi, checkout, token, nonce) {
	return {
		to: checkout,
		value: 0n,
		data: encodeFunctionData({ abi, functionName: 'initialize', args: [token] }),
		operation: 0,
		safeTxGas: 0n,
		baseGas: 0n,
		gasPrice: 0n,
		gasToken: zeroAddress,
		refundReceiver: zeroAddress,
		nonce: BigInt(nonce)
	};
}

/** The EIP-712 hash a Safe (1.3+) signs and approves for `tx`. */
export function safeTxHash(safe, chainId, tx) {
	return hashTypedData({
		domain: { chainId, verifyingContract: safe },
		types: {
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
		},
		primaryType: 'SafeTx',
		message: tx
	});
}

const lower = (a) => a.toLowerCase();

/**
 * What the connected account can do to get `initialize` through the Safe, which needs `threshold` owners.
 * An owner approves on chain (`approveHash`), which works for any owner that can send a transaction, a smart account
 * as well as a plain key. Once enough owners approved (the sender counting as one if it is an owner), anyone executes.
 *   direct   the account is the Safe itself (a smart wallet acting as it): call initialize
 *   execute  enough approvals: execTransaction with `signers`
 *   approve  the account is an owner that has not approved yet
 *   wait     the account already approved, or is not an owner: other owners must approve
 */
export function initializePlan({ account, safe, owners, threshold, approved }) {
	if (!account) return { kind: 'wait', signers: [] };
	if (lower(account) === lower(safe)) return { kind: 'direct', signers: [] };
	const isOwner = owners.some((o) => lower(o) === lower(account));
	const approvedSet = new Set(approved.map(lower));
	const signers = owners.filter((o) => approvedSet.has(lower(o)) || (isOwner && lower(o) === lower(account)));
	if (signers.length >= threshold) return { kind: 'execute', signers: sortOwners(signers).slice(0, threshold) };
	if (isOwner && !approvedSet.has(lower(account))) return { kind: 'approve', signers };
	return { kind: 'wait', signers };
}

export function sortOwners(owners) {
	return [...owners].sort((a, b) => (BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0));
}

/**
 * Safe signatures of the "approved hash" kind, one per signer in ascending address order: r is the owner, s is 0 and
 * v is 1. The Safe accepts it when the owner approved the hash on chain or is the one sending the transaction.
 */
export function approvalSignatures(signers) {
	const parts = sortOwners(signers).map((o) => concat([pad(o.toLowerCase(), { size: 32 }), pad('0x', { size: 32 }), '0x01']));
	return concat(parts);
}

/** The Blockscout compiler version for `solc` (e.g. 0.8.30 → v0.8.30+commit.73712a01), from its verification config. */
export function compilerVersion(versions, solc) {
	const found = versions.find((v) => v.startsWith(`v${solc}+commit.`));
	if (!found) throw new Error(`The explorer does not offer solc ${solc}`);
	return found;
}

/** The form Blockscout's API v2 takes to verify from a standard JSON input. */
export function verificationForm({ compiler, contractName, standardJson, constructorArgs, license = 'mit' }) {
	const form = new FormData();
	form.set('compiler_version', compiler);
	form.set('license_type', license);
	form.set('contract_name', contractName);
	form.set('autodetect_constructor_args', 'false');
	form.set('constructor_args', constructorArgs.replace(/^0x/, ''));
	form.set(
		'files[0]',
		new Blob([JSON.stringify(standardJson)], { type: 'application/json' }),
		'Sub3Checkout.standard-input.json'
	);
	return form;
}

/** The deployments/<chainId>.json entry after this deployment, keeping the fields this page does not know. */
export function deploymentRecord(existing, { address, token, decimals, treasury, saltLabel, initialized, deployTx, block }) {
	return {
		...existing,
		salt: saltLabel,
		initialized,
		address,
		token,
		decimals,
		treasury,
		...(deployTx ? { deployTx } : {}),
		...(block ? { block } : {})
	};
}
