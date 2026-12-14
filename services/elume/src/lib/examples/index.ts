// Real requests to try, one click away. Generated from the core's fixtures and the
// adversarial pack (see `source` on each), re-indented only: every number in them is a
// JSON string, so no value changes.
// Titles and descriptions (in the locale files) say what each request is,
// never what Elume concludes about it.

// Shared (the server's engine profile runs them too): no import from `src/lib/ui`.
// Their words (`t.examples.items[id]`) are the interface's, keyed by these ids.

/** The examples' ids: each has a title and a blurb in every locale file. */
export const EXAMPLE_IDS = [
	'unlimited-approve',
	'permit2-approve',
	'uniswapx-order',
	'cow-hooks',
	'eip7702',
	'userop',
	'safe-multisend',
	'personal-sign'
] as const;
export type ExampleId = (typeof EXAMPLE_IDS)[number];

export interface Example {
	id: ExampleId;
	/** What kind of request it is, as a label for the card. */
	kind: 'Transaction' | 'Typed data' | 'User operation' | 'Message';
	/** Its title and description are in the locale files: `t.examples[id]`. */
	/** The JSON-RPC request, exactly as it is pasted. */
	request: string;
	/** Chain ID, for a request that names none. */
	chain?: string;
	/** "State at": a block number, or a transaction hash (state just before it). */
	at?: string;
	/** A CoW order's app data document, exact bytes. */
	appData?: string;
	source: string;
}

export const EXAMPLES: Example[] = [
	{
		id: 'unlimited-approve',
		kind: 'Transaction',
		request:
			'{\n  "method": "eth_sendTransaction",\n  "params": [\n    {\n      "from": "0x45470961fb25789654fcfc391baf77019051ef78",\n      "to": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",\n      "value": "0x0",\n      "data": "0x095ea7b30000000000000000000000009eb5f8e83359bb5013f3d8eee60bdce5654e8881ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",\n      "chainId": "0x1",\n      "nonce": "0x0"\n    }\n  ]\n}',
		source: 'rust/crates/elume-core/src/inspect/fixtures/incidents/curve-dns-approve-2022.json'
	},
	{
		id: 'permit2-approve',
		kind: 'Transaction',
		request:
			'{\n  "method": "eth_sendTransaction",\n  "params": [\n    {\n      "from": "0x72b29e75ff34751c9c5e50e0090ef2065b2675e2",\n      "to": "0x000000000022d473030f116ddee9f6b43ac78ba3",\n      "value": "0x0",\n      "data": "0x87517c45000000000000000000000000a0b86991c6218b36c1d19d4a2e9eb0ce3606eb4800000000000000000000000000000000000000000000000000000000000a11ce000000000000000000000000ffffffffffffffffffffffffffffffffffffffff0000000000000000000000000000000000000000000000000000ffffffffffff",\n      "chainId": "0x1"\n    }\n  ]\n}',
		source: 'adversarial T1'
	},
	{
		id: 'uniswapx-order',
		kind: 'Typed data',
		request:
			'{\n  "method": "eth_signTypedData_v4",\n  "params": [\n    "0xec0693211fd9977ba93933c8151d49605d89b59b",\n    "{\\"types\\":{\\"EIP712Domain\\":[{\\"name\\":\\"name\\",\\"type\\":\\"string\\"},{\\"name\\":\\"chainId\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"verifyingContract\\",\\"type\\":\\"address\\"}],\\"PermitWitnessTransferFrom\\":[{\\"name\\":\\"permitted\\",\\"type\\":\\"TokenPermissions\\"},{\\"name\\":\\"spender\\",\\"type\\":\\"address\\"},{\\"name\\":\\"nonce\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"deadline\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"witness\\",\\"type\\":\\"V2DutchOrder\\"}],\\"TokenPermissions\\":[{\\"name\\":\\"token\\",\\"type\\":\\"address\\"},{\\"name\\":\\"amount\\",\\"type\\":\\"uint256\\"}],\\"V2DutchOrder\\":[{\\"name\\":\\"info\\",\\"type\\":\\"OrderInfo\\"},{\\"name\\":\\"cosigner\\",\\"type\\":\\"address\\"},{\\"name\\":\\"baseInputToken\\",\\"type\\":\\"address\\"},{\\"name\\":\\"baseInputStartAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"baseInputEndAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"baseOutputs\\",\\"type\\":\\"DutchOutput[]\\"}],\\"DutchOutput\\":[{\\"name\\":\\"token\\",\\"type\\":\\"address\\"},{\\"name\\":\\"startAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"endAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"recipient\\",\\"type\\":\\"address\\"}],\\"OrderInfo\\":[{\\"name\\":\\"reactor\\",\\"type\\":\\"address\\"},{\\"name\\":\\"swapper\\",\\"type\\":\\"address\\"},{\\"name\\":\\"nonce\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"deadline\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"additionalValidationContract\\",\\"type\\":\\"address\\"},{\\"name\\":\\"additionalValidationData\\",\\"type\\":\\"bytes\\"}]},\\"primaryType\\":\\"PermitWitnessTransferFrom\\",\\"domain\\":{\\"name\\":\\"Permit2\\",\\"chainId\\":1,\\"verifyingContract\\":\\"0x000000000022D473030F116dDEE9F6B43aC78BA3\\"},\\"message\\":{\\"permitted\\":{\\"token\\":\\"0xdAC17F958D2ee523a2206206994597C13D831ec7\\",\\"amount\\":\\"22662707394\\"},\\"spender\\":\\"0x00000011F84B9aa48e5f8aA8B9897600006289Be\\",\\"nonce\\":\\"21067521325094591701347108427788556891567582453866003738869420735382770065413\\",\\"deadline\\":\\"1795071165\\",\\"witness\\":{\\"info\\":{\\"reactor\\":\\"0x00000011F84B9aa48e5f8aA8B9897600006289Be\\",\\"swapper\\":\\"0xec0693211fD9977ba93933c8151D49605D89b59b\\",\\"nonce\\":\\"21067521325094591701347108427788556891567582453866003738869420735382770065413\\",\\"deadline\\":\\"1795071165\\",\\"additionalValidationContract\\":\\"0x0000000000000000000000000000000000000000\\",\\"additionalValidationData\\":\\"0x\\"},\\"cosigner\\":\\"0x4449Cd34d1eb1FEDCF02A1Be3834FfDe8E6A6180\\",\\"baseInputToken\\":\\"0xdAC17F958D2ee523a2206206994597C13D831ec7\\",\\"baseInputStartAmount\\":\\"22662707394\\",\\"baseInputEndAmount\\":\\"22662707394\\",\\"baseOutputs\\":[{\\"token\\":\\"0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2\\",\\"startAmount\\":\\"12544264327318387687\\",\\"endAmount\\":\\"12531720062991069298\\",\\"recipient\\":\\"0xec0693211fD9977ba93933c8151D49605D89b59b\\"},{\\"token\\":\\"0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2\\",\\"startAmount\\":\\"1254551887920630\\",\\"endAmount\\":\\"1253297336032710\\",\\"recipient\\":\\"0xFb79eBa7fbE8Df42E5e4551BEc542C53Fa817804\\"}]}}}"\n  ]\n}',
		source: 'adversarial U1'
	},
	{
		id: 'cow-hooks',
		kind: 'Typed data',
		request:
			'{\n  "method": "eth_signTypedData_v4",\n  "params": [\n    "0xe766b48f077cdec2a01412ab8ee285c9fbfccc13",\n    "{\\"types\\":{\\"EIP712Domain\\":[{\\"name\\":\\"name\\",\\"type\\":\\"string\\"},{\\"name\\":\\"version\\",\\"type\\":\\"string\\"},{\\"name\\":\\"chainId\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"verifyingContract\\",\\"type\\":\\"address\\"}],\\"Order\\":[{\\"name\\":\\"sellToken\\",\\"type\\":\\"address\\"},{\\"name\\":\\"buyToken\\",\\"type\\":\\"address\\"},{\\"name\\":\\"receiver\\",\\"type\\":\\"address\\"},{\\"name\\":\\"sellAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"buyAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"validTo\\",\\"type\\":\\"uint32\\"},{\\"name\\":\\"appData\\",\\"type\\":\\"bytes32\\"},{\\"name\\":\\"feeAmount\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"kind\\",\\"type\\":\\"string\\"},{\\"name\\":\\"partiallyFillable\\",\\"type\\":\\"bool\\"},{\\"name\\":\\"sellTokenBalance\\",\\"type\\":\\"string\\"},{\\"name\\":\\"buyTokenBalance\\",\\"type\\":\\"string\\"}]},\\"primaryType\\":\\"Order\\",\\"domain\\":{\\"name\\":\\"Gnosis Protocol\\",\\"version\\":\\"v2\\",\\"chainId\\":1,\\"verifyingContract\\":\\"0x9008D19f58AAbD9eD0D60971565AA8510560ab41\\"},\\"message\\":{\\"sellToken\\":\\"0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48\\",\\"buyToken\\":\\"0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2\\",\\"receiver\\":\\"0xe766b48f077cdec2a01412ab8ee285c9fbfccc13\\",\\"sellAmount\\":\\"9975000\\",\\"buyAmount\\":\\"5477220899084266\\",\\"validTo\\":1795079448,\\"appData\\":\\"0x12c99458d48a415d9e1ca6b6b7e24afd8a5fc5cc8f28471a35ec8eb44c815e15\\",\\"feeAmount\\":\\"0\\",\\"kind\\":\\"sell\\",\\"partiallyFillable\\":false,\\"sellTokenBalance\\":\\"erc20\\",\\"buyTokenBalance\\":\\"erc20\\"}}"\n  ]\n}',
		source: 'adversarial C1'
	},
	{
		id: 'eip7702',
		kind: 'Transaction',
		request:
			'{\n  "method": "eth_sendTransaction",\n  "params": [\n    {\n      "from": "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf",\n      "to": "0x7e5f4552091a69125d5dfcb7b8c2659029395bdf",\n      "value": "0x0",\n      "data": "0x",\n      "chainId": "0x1",\n      "authorizationList": [\n        {\n          "address": "0xed4b70b5e78a11070bdd4fcea96ec18c1a8798e3",\n          "chainId": "0x1"\n        }\n      ]\n    }\n  ]\n}',
		at: '0x1d5e88c2e50fbb2f5ebef16cb6fbe5cc1a4e1946b2a25570ccc2c2962fdf994c',
		source: 'adversarial R1'
	},
	{
		id: 'userop',
		kind: 'User operation',
		request:
			'{\n  "method": "eth_sendUserOperation",\n  "params": [\n    {\n      "sender": "0x2Cd1b102Ee02b1e4cA466738EDc80B210DaCCec2",\n      "nonce": "0x250405ac9bda6ece6a158aeacdfd13701845a385d82b0000000000000000",\n      "callData": "0xe9ae5c53000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000400000000000000000000000000000000000000000000000000000000000000078a0b86991c6218b36c1d19d4a2e9eb0ce3606eb480000000000000000000000000000000000000000000000000000000000000000a9059cbb0000000000000000000000000000000000000000000000000000000000000bad000000000000000000000000000000000000000000000000000000000d38b5ea0000000000000000",\n      "callGasLimit": "0xf04e",\n      "verificationGasLimit": "0x17259",\n      "preVerificationGas": "0x0",\n      "maxFeePerGas": "0x0",\n      "maxPriorityFeePerGas": "0x0",\n      "signature": "0xd7438391a3783f1d3dd4ab00fd57278b1747494264e17eccb18079c2398780bd78fcf02d182154de85b0a14b2595f2d0d9b225a4bf65088d56bfbbb7e79a21d81c"\n    },\n    "0x0000000071727De22E5E9d8BAf0edAc6f37da032"\n  ]\n}',
		chain: '1',
		at: '0x9df7ac477966607d6e870dbcb8f02a828e7cabb8dac1a3aaccfb794f6bcf7fb0',
		source: 'adversarial R2'
	},
	{
		id: 'safe-multisend',
		kind: 'Typed data',
		request:
			'{\n  "method": "eth_signTypedData_v4",\n  "params": [\n    "0x0cc733B6201861B85D05BD54cB1f0ad455AEA0FD",\n    "{\\"types\\":{\\"EIP712Domain\\":[{\\"name\\":\\"chainId\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"verifyingContract\\",\\"type\\":\\"address\\"}],\\"SafeTx\\":[{\\"name\\":\\"to\\",\\"type\\":\\"address\\"},{\\"name\\":\\"value\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"data\\",\\"type\\":\\"bytes\\"},{\\"name\\":\\"operation\\",\\"type\\":\\"uint8\\"},{\\"name\\":\\"safeTxGas\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"baseGas\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"gasPrice\\",\\"type\\":\\"uint256\\"},{\\"name\\":\\"gasToken\\",\\"type\\":\\"address\\"},{\\"name\\":\\"refundReceiver\\",\\"type\\":\\"address\\"},{\\"name\\":\\"nonce\\",\\"type\\":\\"uint256\\"}]},\\"primaryType\\":\\"SafeTx\\",\\"domain\\":{\\"chainId\\":1,\\"verifyingContract\\":\\"0xc67aad57ea006fda2e1b3e5e6497895fc30e50aa\\"},\\"message\\":{\\"to\\":\\"0x9641d764fc13c8B624c04430C7356C1C7C8102e2\\",\\"value\\":\\"199681887291370\\",\\"data\\":\\"0x8d80ff0a000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000ff00aac36b0571e0f5c5d0de82209fe1532b5797d0bd0000000000000000000000000000000000000000000000000000338e20b1018e0000000000000000000000000000000000000000000000000000000000000000000cc733b6201861b85d05bd54cb1f0ad455aea0fd00000000000000000000000000000000000000000000000000004e7fce93c4ce0000000000000000000000000000000000000000000000000000000000000000004838b106fce9647bdf1e7877bf73ce8b0bad5f970000000000000000000000000000000000000000000000000000338e20b1018e000000000000000000000000000000000000000000000000000000000000000000\\",\\"operation\\":1,\\"safeTxGas\\":\\"0\\",\\"baseGas\\":\\"0\\",\\"gasPrice\\":\\"0\\",\\"gasToken\\":\\"0x0000000000000000000000000000000000000000\\",\\"refundReceiver\\":\\"0x0000000000000000000000000000000000000000\\",\\"nonce\\":\\"1483\\"}}"\n  ]\n}',
		source: 'rust/crates/elume-core/src/inspect/fixtures/benign/cases.json (multisend-1)'
	},
	{
		id: 'personal-sign',
		kind: 'Message',
		request:
			'{\n  "method": "personal_sign",\n  "params": [\n    "0x6170702e6578616d706c652e636f6d2077616e747320796f7520746f207369676e20696e207769746820796f757220457468657265756d206163636f756e743a0a3078313131313131313131313131313131313131313131313131313131313131313131313131313131310a0a5369676e20696e20746f206170702e6578616d706c652e636f6d2e0a0a5552493a2068747470733a2f2f6170702e6578616d706c652e636f6d0a56657273696f6e3a20310a436861696e2049443a20310a4e6f6e63653a2033323839313735360a4973737565642041743a20323032362d31312d31365431303a30303a30305a",\n    "0x1111111111111111111111111111111111111111"\n  ]\n}',
		source: 'constructed'
	}
];
