/**
 * Test helper (not a spec): AirKeys `evm-sign` requests as a wallet would build them, with the
 * digests an independent implementation gives (Python eth_account 0.13.7 `encode_typed_data` /
 * `encode_defunct`, and Foundry `cast hash-message`), pinned here.
 */
export const FROM = { index: 0, address: '0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158' };

export const SAFE_TX_TYPES = {
	EIP712Domain: [
		{ name: 'chainId', type: 'uint256' },
		{ name: 'verifyingContract', type: 'address' }
	],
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

const ZERO = '0x0000000000000000000000000000000000000000';

/** EIP-712's own example ("Mail"), as the specification writes it. */
export const MAIL = {
	typedData: {
		types: {
			EIP712Domain: [
				{ name: 'name', type: 'string' },
				{ name: 'version', type: 'string' },
				{ name: 'chainId', type: 'uint256' },
				{ name: 'verifyingContract', type: 'address' }
			],
			Person: [
				{ name: 'name', type: 'string' },
				{ name: 'wallet', type: 'address' }
			],
			Mail: [
				{ name: 'from', type: 'Person' },
				{ name: 'to', type: 'Person' },
				{ name: 'contents', type: 'string' }
			]
		},
		primaryType: 'Mail',
		domain: {
			name: 'Ether Mail',
			version: '1',
			chainId: 1,
			verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC'
		},
		message: {
			from: { name: 'Cow', wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826' },
			to: { name: 'Bob', wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB' },
			contents: 'Hello, Bob!'
		}
	},
	digest: '0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2'
};

/** 1 ETH from a Safe on Ethereum, nonce 7 (numbers as JSON integers and decimal strings). */
export const SAFE_ETH = {
	typedData: {
		types: SAFE_TX_TYPES,
		primaryType: 'SafeTx',
		domain: { chainId: 1, verifyingContract: '0x5aFE3855358E112B5647B952709E6165e1c1eEEe' },
		message: {
			to: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
			value: '1000000000000000000',
			data: '0x',
			operation: 0,
			safeTxGas: '0',
			baseGas: '0',
			gasPrice: '0',
			gasToken: ZERO,
			refundReceiver: ZERO,
			nonce: 7
		}
	},
	digest: '0xf5ce4fb669301e507e037b3ce213caf0f789c423fb217cd3852ae3accd243a87'
};

/** 25 USDC (transfer) from a Safe on Base, nonce 12. */
export const SAFE_USDC = {
	typedData: {
		types: SAFE_TX_TYPES,
		primaryType: 'SafeTx',
		domain: { chainId: 8453, verifyingContract: '0x9EB5F8fa3fC0BD2b3C9c8be79E5E0Fb3E74e8881' },
		message: {
			to: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
			value: 0,
			data: '0xa9059cbb000000000000000000000000d8da6bf26964af9d7eed9e03e53415d37aa9604500000000000000000000000000000000000000000000000000000000017d7840',
			operation: 0,
			safeTxGas: 0,
			baseGas: 0,
			gasPrice: 0,
			gasToken: ZERO,
			refundReceiver: ZERO,
			nonce: '12'
		}
	},
	digest: '0x0ef9cb94b026b2ab4081be8164f13d8330ce8f3d294c8f3079fc3d75a423d24d'
};

/** The engine's own fixture (rust …/fixtures/signatures/safe_change_threshold.json): changeThreshold(1), with a gas refund. */
export const SAFE_THRESHOLD = {
	typedData: {
		types: SAFE_TX_TYPES,
		primaryType: 'SafeTx',
		domain: { chainId: 1, verifyingContract: '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe' },
		message: {
			to: '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe',
			value: '0',
			data: '0x694e80c30000000000000000000000000000000000000000000000000000000000000001',
			operation: 0,
			safeTxGas: '0',
			baseGas: '50000',
			gasPrice: '1000000000',
			gasToken: ZERO,
			refundReceiver: '0x9999999999999999999999999999999999999999',
			nonce: '8'
		}
	},
	digest: '0x8efccb985e4f0084e55acd3f17e0bca5f85333ff2c60a4694c888fc2550ea24e'
};

/** "Hello from AirKeys" as a personal message. */
export const HELLO = {
	message: '0x48656c6c6f2066726f6d204169724b657973',
	digest: '0x6daa1d15459feb23f8a8d87140c76e889cb2283a0b08061e8c05c83b148adfa1'
};

/** The request object, with any field replaced or added (`undefined` removes it). */
export function request(
	payload: { typedData: unknown } | { message: string },
	over: Record<string, unknown> = {}
): Record<string, unknown> {
	const r: Record<string, unknown> = {
		airkeys: 1,
		type: 'evm-sign',
		id: 'c0ffee01',
		from: FROM,
		...payload,
		...over
	};
	for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k];
	return r;
}

export const bytesOf = (r: unknown) => new TextEncoder().encode(JSON.stringify(r));
