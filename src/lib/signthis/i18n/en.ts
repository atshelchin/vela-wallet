/**
 * The SignThis panel's words (src/lib/signthis/SignThis.svelte), English. Plain text, shown as
 * written (registered in `locale/locale-files.ts` PLAIN_TEXT); entries that take a value are
 * functions. Every locale has its own file (docs/locales.md §2), held to this one by the gates.
 *
 * Terms: "challenge" is the value the passkey signs; "the signing page" is SignThis's page;
 * "recipe" is what the request says the challenge is made of; "expect" is the requester's own
 * computation of it.
 */
export const signthisEn = {
	title: 'A SignThis signing request',
	lede: 'Elume read this request as the SignThis signing page reads it, with that page’s own code, in this browser.',
	method: {
		get: 'Signs with an existing passkey',
		create: 'Creates a new passkey'
	},
	challenge: {
		label: 'The challenge Elume built from the request',
		compare: 'Compare it with the fingerprint the signing page shows. They must be the same.',
		equal: 'It equals the challenge the requester computed (expect).',
		differs: 'It is not the challenge the requester computed (expect), which is',
		differsMeans:
			'The signing page answers “mismatch” to this request and signs nothing. The reading below is what the recipe says.',
		how: 'built here from the request by SignThis’s own code',
		copy: 'Copy the challenge',
		fingerprint: 'Fingerprint',
		fingerprintSha256: 'The fingerprint is the start of this challenge’s SHA-256.'
	},
	stopped: {
		malformed: 'The signing page cannot read this request: it answers “malformed”.',
		unsupported: 'The signing page does not support this request: it answers “unsupported”.',
		refused: 'The signing page will not sign this request: it answers “refused”.',
		reason: 'Reason given by SignThis’s code',
		rule: 'This is SignThis’s own rule, applied by its own code. Nothing is signed, so Elume has no challenge to compare and nothing to explain.',
		why: {
			hash_of_signed_message:
				'A hash over data that starts with 0x19 must be written as an EIP-712 or EIP-191 step, so that it is shown as what it is.',
			bad_operation: 'An execution’s operation is neither 0 (call) nor 1 (delegatecall).',
			delegatecall_target:
				'A delegatecall to an address outside SignThis’s list (MultiSend, MultiSendCallOnly): it would hand the account to the code at that address.',
			delegatecall_data:
				'A delegatecall whose data is not a well-formed multiSend: the page must be able to read every entry.',
			delegatecall_in_batch: 'A batch entry that is itself a delegatecall.',
			no_expiry: 'A SafeOp with validUntil 0: its signature would be valid forever.',
			too_large: 'The request is larger than 1 MiB, the most the signing page reads.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId the requester expects',
		note: 'Only the signing page can check this; Elume does not.'
	},
	facts: {
		amount: 'Amount, in the token’s units',
		noLimit: '(no limit)',
		tokenHow:
			'worked out by SignThis’s code from the signed chain and token address, with SignThis’s own token table (not Elume’s token list, which the report below uses)',
		coinHow: 'in the chain’s coin, as SignThis’s own table names it',
		networkHow: 'named from the signed chain id by SignThis’s own network table'
	},
	differ: {
		says: (said: string, signed: string) =>
			`The requester says ${said}. What is signed is ${signed}.`,
		title: 'Differs from what is signed',
		how: 'found by SignThis’s own code, which points out a plain difference and never says a claim is true'
	},
	read: {
		title: 'What is signed',
		forAccount: (kind: string) => `Signed for the account, as a ${kind}`,
		chain: 'Chain',
		module: 'Safe 4337 module (verifying contract)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig whose transaction is approved',
		calls: 'What the account executes',
		message: 'The message',
		messageHex: 'The message, as bytes (not printable text)',
		typed: (type: string) => `Typed data: ${type}`,
		text: 'The challenge is this text, signed as it is',
		values: 'SignThis recognises no structure in this recipe: every value is under “All values”.',
		send: (value: string) => `Sends ${value} wei`,
		to: 'To',
		token: 'Token contract',
		value: 'Value (wei)',
		unread: (bytes: number) => `A call with ${bytes} bytes of data SignThis cannot read`,
		opaque: 'opaque: may hide content',
		batch: (n: number) => (n === 1 ? 'A batch of 1 call' : `A batch of ${n} calls`),
		delegate: (name: string) => `run by delegatecall to ${name}`,
		executes: 'This account executes:',
		controls: 'Changes who controls the account',
		refund: 'Pays a gas refund (gasPrice above 0)',
		fee: 'Highest network fee (wei)',
		feeNote:
			'Computed from the signed gas limits and maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster: 'A paymaster is named (paymasterAndData is not empty): it may pay the fee instead.',
		validUntil: 'Valid until',
		validAfter: 'Valid from',
		deploys: (bytes: number) =>
			`initCode is not empty (${bytes} bytes): the operation deploys the account first.`,
		byDelegatecall: 'by delegatecall',
		found: 'Found by SignThis inside the values that are hashed.',
		sender: 'Sender (the account)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Creates the account first',
			factory: 'Factory',
			singleton: 'Implementation (singleton)',
			owners: 'Owners',
			threshold: 'Threshold',
			fallbackHandler: 'Fallback handler',
			setup: 'setup then runs, by delegatecall:',
			payment: 'Pays for the creation'
		},
		claims: 'What the requester says (not signed)',
		name: 'Name of the new passkey',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `All values (${values})` : `All values (${values}, ${opaque} opaque)`
	},
	source: {
		signed: 'signed',
		signedMeans:
			'part of what is signed: a changed name or value gives a signature the contract rejects',
		page: 'worked out',
		pageMeans: 'worked out by SignThis’s code from the signed bytes',
		requester: 'requester’s claim',
		requesterMeans: 'the requester says so; it is not signed and cannot be checked'
	},
	derived: {
		title: 'What Elume explains below',
		'safe-op': (n: number) =>
			n === 1
				? 'The call the Safe makes when this operation is executed, sent from the Safe’s address on its chain.'
				: `The ${n} calls the Safe makes when this operation is executed, in order, sent from the Safe’s address on its chain as one atomic batch.`,
		'safe-op-whole':
			'The operation as a whole: the engine reads the SafeOp as an ERC-4337 user operation of this account.',
		'user-op': (n: number) =>
			n === 1
				? 'The call the account makes when this user operation is executed, sent from the account’s address on its chain.'
				: `The ${n} calls the account makes when this user operation is executed, in order, sent from the account’s address on its chain as one atomic batch.`,
		'user-op-whole':
			'The user operation as a whole: the engine reads it as an ERC-4337 user operation of this account.',
		creation: 'These owners, threshold, factory and setup are what the signed initCode encodes.',
		creationAddress:
			'Whether the factory creates the account at the SafeOp’s Safe address is not checked here.',
		creationSetup:
			'What setup’s delegatecall does to the new account is not run or explained here.',
		attributed: (v: string) =>
			`The sender and the chain are the values hashed where EntryPoint v${v} puts them in a user operation; nothing else in the request names them.`,
		executesAccount:
			'That the account makes these calls rests on what its execute function does in the usual implementations (Coinbase Smart Wallet, ERC-7579 accounts); the account’s code is not checked here.',
		atomicAccount:
			'The account’s batch function is taken to undo every call if one fails; the engine is given them as one atomic batch. The account’s code is not checked here.',
		runAccount:
			'The report runs the calls as if the account sent them directly. It does not run the EntryPoint or the account’s validation (the passkey signature, the nonce), so it does not tell whether the operation will be accepted.',
		'safe-tx':
			'The Safe transaction itself: the engine runs it through the Safe’s own execTransaction.',
		message: 'The message the Safe signs, as a personal_sign request of the Safe.',
		'typed-data': 'The typed data the Safe signs, as an eth_signTypedData_v4 request of the Safe.',
		approval:
			'The multisig transaction this signature approves, as an eth_signTypedData_v4 request of the member account.',
		checks:
			'Built back from what the engine is given, the request gives the same challenge: the engine reads exactly what is signed.',
		checksFailed:
			'Built back from what the engine would be given, the request does not give the same challenge, so Elume does not explain it.',
		checksHow: 'the challenge built again from the engine’s request',
		executes:
			'That the Safe makes these calls rests on Safe4337Module’s code: executeUserOp has the Safe execute the call, and a delegatecall to MultiSend runs each entry as a call from the Safe. The module at the verifying contract is not checked here.',
		erc1271:
			'That this counts as the Safe’s own signature (ERC-1271) rests on the Safe’s fallback handler (CompatibilityFallbackHandler), which is not checked here.',
		approves:
			'That this counts as the member’s approval rests on the multisig checking a contract signature with the member’s isValidSignature over this transaction’s data, which is not checked here.',
		signer:
			'The request does not say which owner signs: the engine is given the Safe’s own address as the signer, so the approvals its run needs are assumed (the report says which).',
		atomic:
			'MultiSend runs the entries in order and undoes them all if one fails; the engine is given them as one atomic batch.',
		limitsTitle: 'What the report below cannot tell',
		run: 'The report runs the calls as if the Safe sent them directly. It does not run the EntryPoint, the module or the account’s validation (the passkey signature, the nonce), so it does not tell whether the operation will be accepted.',
		gas: 'No paymaster is named: under ERC-4337 the account pays the network fee, up to the highest fee above. The report’s run does not charge it.',
		gasPaymaster:
			'A paymaster is named: it may pay the network fee instead of the account. Elume does not read or check it.',
		window:
			'The EntryPoint accepts the operation only inside its signed validity window; the report’s run does not apply the window.',
		undeployed:
			'The account is deployed by initCode first. The report’s run does not deploy it: the calls are sent from the address as the chain holds it now.',
		userOp: 'Explain the SafeOp as a user operation instead',
		calls: 'Explain the calls the Safe makes instead',
		userOpAccount: 'Explain it as a user operation instead',
		callsAccount: 'Explain the calls the account makes instead',
		request: 'The request given to the engine',
		below:
			'The report below is Elume’s usual report of that request. Its statements carry their own labels.'
	},
	none: {
		text: 'This challenge is text, such as a sign-in or proof nonce. Elume can show what is signed, but cannot say what a site or contract does with it.',
		create:
			'A new passkey. The authenticator records this challenge when it attests the key; it authorises no transaction. There is nothing for Elume’s engine to explain.',
		unattributed:
			'SignThis found calls inside what is hashed, but nothing in the request says with certainty which account makes them, or on which chain. Elume shows what is signed and does not attribute these calls to an account.',
		other:
			'Elume can show what is signed, but cannot say what a contract does with it: SignThis recognises no transaction, message or typed data in this recipe.'
	},
	privacy:
		'Reading this request and building its challenge happen in this page: the request is not sent to Elume’s server (a link carries it after #, a part of the address the browser never sends). Explaining what it does reads the chain as for any request: the call and its addresses go to an RPC node (Elume’s relay by default) and to public registries.',
	privacyLink: 'What is sent, and where'
};

export type SignThisStrings = typeof signthisEn;
