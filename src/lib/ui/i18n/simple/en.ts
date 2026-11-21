/**
 * Simple mode's words around the picture, the network picker, the error
 * screens and the tools. The sentences themselves render the core's brief
 * (src/lib/ui/brief/en.ts).
 */
import type { SimpleMessages } from './types.ts';

export const simpleEn: SimpleMessages = {
	code: 'en',
	count: (n) => `${n} of`,
	mode: { label: 'View', simple: 'Simple', pro: 'Pro' },
	native: (s) => (s ? `${s} (this chain’s native coin)` : 'native coin'),
	tokenPending: 'a token (reading its name)',
	kindPlain: {
		Transaction: 'Transaction',
		'Typed data (EIP-712)': 'Message to sign',
		'Message (personal_sign)': 'Message to sign',
		'Raw signature (eth_sign)': 'Message to sign',
		'ERC-4337 user operation': 'Smart account operation',
		'Batch of calls (EIP-5792)': 'A batch of transactions',
		'EIP-7702 authorization': 'EIP-7702 authorization'
	},
	backToSimple: 'Back to Simple',
	safeLater: {
		revoke:
			'Signing changes nothing by itself; once the Safe executes it, the permission is taken back.',
		grant:
			'Signing changes nothing by itself; the permission takes effect once the Safe executes it.',
		control: 'Signing changes nothing by itself; control is handed over once the Safe executes it.',
		moves: 'Signing changes nothing by itself; assets move once the Safe executes it.'
	},
	safe: 'the Safe ',
	standing: {
		expired: (d) =>
			`This signature has expired${d ? ` (deadline ${d})` : ''}: on the chain as it is now, it can no longer be used.`,
		nonceUsed:
			'This signature’s nonce is already used: on the chain as it is now, it can no longer be used.',
		// The core's reason is technical: it is said in "worth watching", in plain words.
		notYet: (why) =>
			why
				? `This signature does not take effect yet: ${why}.`
				: 'This signature does not take effect yet.',
		ignored: () =>
			'The network would ignore this delegation: it does not take effect (the reason is below).',
		reasons: {
			NoApprovalToPermit2: 'you have not approved Permit2 for this token',
			NoApprovalToConduit: 'what it gives is not approved for the filling contract',
			NotOwner: 'the signer does not own these items',
			EarlierNonce: 'a signature with an earlier nonce is still unused'
		},
		was: ' What it says: ',
		ifEffective: ' If it took effect: ',
		caption: {
			Expired: 'expired: can no longer be used',
			NonceUsed: 'nonce used: can no longer be used',
			NotYetEffective: 'does not take effect yet',
			Ignored: 'ignored by the network'
		}
	},
	skipped: (w) =>
		({
			simulated: 'No simulation ran this time (the reason is in Pro).',
			read: 'Nothing was read from the chain this time (the reason is in Pro).',
			checked: 'The contract was not checked this time (the reason is in Pro).',
			rendered: 'No wallet descriptor was used this time (the reason is in Pro).'
		})[w],
	moreItems: (n) => (n === 1 ? '1 more thing in this request' : `${n} more things in this request`),
	fewer: 'Show less',
	watch: 'Worth watching',
	moreArgs: (n) => `${n} more arguments`,
	watchMore: (n) => `${n} more`,
	means: 'What this means',
	unsure: (n) =>
		n === 1 ? '1 thing Elume is not sure about' : `${n} things Elume is not sure about`,
	checking: 'Still checking: this can change.',
	howKnown: 'How does Elume know?',
	failsCaption: 'Will not happen',
	unglossedUnknown: (n) =>
		n === 1
			? 'One of them has no plain wording yet: see it in Pro'
			: `${n} of them have no plain wording yet: see them in Pro`,
	signingMovesNothing: 'signing this moves no assets by itself',
	noBrief: 'This recording has no plain reading: the core did not give one when it was made.',
	unglossed: (n) =>
		n === 1
			? 'One more finding Elume has no plain wording for'
			: `${n} more findings Elume has no plain wording for`,
	raw: {
		raw: 'Raw request',
		reading: "Elume's reading",
		label: 'Show',
		formatted: 'As pasted, laid out for reading',
		expand: 'Expand',
		collapse: 'Collapse',
		copy: 'Copy request',
		typed: 'Typed data, expanded',
		typedNote:
			'The same message, only re-indented to read: the typed-data text in params parsed and printed again.',
		copyTyped: 'Copy typed data'
	},
	legend: {
		solid: 'solid: happens when the transaction is included',
		dashed: 'dashed: can happen later'
	},
	flow: {
		label: 'Who gets what',
		you: 'You',
		yourAccount: 'Your account',
		yourAsset: (s) => `Your ${s}`,
		ownedAsset: (o, s) => `${o.charAt(0).toUpperCase()}${o.slice(1)}’s ${s}`,
		someone: 'Someone',
		anyone: 'Whoever fills it',
		newContract: 'New contract',
		canUse: 'can spend',
		unlimited: 'no limit',
		upTo: (a) => `up to ${a}`,
		forever: 'no end date',
		until: (d) => `until ${d}`,
		once: 'once',
		control: 'control',
		signIn: 'sign in',
		signature: 'signature',
		call: 'call',
		deploy: 'deploy',
		revoke: 'access removed',
		about: 'about',
		atLeast: 'at least',
		nothingMoves: 'Nothing leaves your wallet when you sign.',
		nothingMovesAccount: 'Nothing leaves that account when it runs.',
		hookBefore: 'before the trade',
		hookAfter: 'after the trade',
		runsCode: 'runs its code as itself',
		items: (n, k) => (k ? `${n} items (${k} collections)` : `${n} items`),
		knownCaption: {
			listed: 'code as published',
			differs: 'code differs from the record',
			source: 'name from its source code',
			unnamed: 'Elume does not know this address'
		}
	},
	network: {
		ask: 'This request names no network: choose one to simulate it',
		more: 'More',
		fewer: 'Fewer',
		other: 'Other',
		chainId: 'Chain ID',
		rpc: 'RPC URL (optional)',
		run: 'Simulate',
		last: (name) => `Last used: ${name}`,
		useLast: (name) => `Simulate on ${name}`,
		change: 'Change',
		chosen: (name) => `Network chosen by you: ${name}`,
		linked: (name) => `Network set by the link you opened: ${name}`,
		recorded: (name) => `Network as recorded: ${name}`,
		badChain: 'A chain ID is a number',
		search: 'Find a network by name or chain ID',
		noMatch: 'No network by that name; enter its chain ID below'
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'This is not a request',
				body: 'Paste a transaction or signing request copied out of a wallet (JSON).',
				// In English the core's own words are the interface's language: Pro still shows them.
				whole: false
			},
			'Not a request': {
				title: 'This is not a request',
				body: 'Elume reads one transaction or signing request copied out of a wallet (a piece of JSON).',
				whole: false
			},
			'Not a signature request': {
				title: 'This method asks for no signature',
				body: 'It does not ask you to sign or send anything. Elume reads transactions, typed-data signatures, messages and user operations.'
			},
			'Malformed parameters': {
				title: 'The parameters cannot be used',
				body: 'The method is recognised, but its parameters are incomplete or in the wrong shape.'
			},
			'Not a request elume reads': {
				title: 'Elume does not recognise this object',
				body: 'It has no "method", and it does not look like a transaction, EIP-712 typed data, a user operation or a Safe transaction export.',
				whole: false
			},
			'More than one way to read it': {
				title: 'This object can be read more than one way',
				body: 'It does not say what kind of request it is and fits several formats, so Elume does not guess. Paste the whole request, with its "method".'
			},
			'Calldata only': {
				title: 'This is call data only',
				body: 'It is missing the contract it is sent to. Add that address and Elume reads it as a transaction; add the sender too to simulate it.',
				whole: false
			},
			'A raw transaction': {
				title: 'This is a signed raw transaction',
				body: 'Signed raw transactions cannot be read yet. Paste the transaction data copied out of the wallet (JSON) instead.'
			}
		},
		original: "Elume's own words",
		to: 'Sent to (contract address)',
		from: 'From (optional, to simulate)',
		wrap: 'Read as a transaction',
		badAddress: 'An address is 0x and 40 hex digits',
		example: 'See an example',
		selector: (s) => `It starts with the function number ${s}.`,
		arg: (n) => `argument ${n}`,
		decoded: (sig, from) =>
			`Per ${from}, it reads as ${sig} (without the contract it is sent to, what it actually does is not known):`,
		standing: {
			Reproduced: 'the contract source reproduced here',
			Channel: 'the contract’s published interface',
			Database: 'a signature database (the same number can stand for another function)',
			ListedCode: 'protocol code Elume lists'
		}
	},
	glossary: { close: 'Close' },
	copyJson: 'Copy report JSON',
	block: (n) => `State after block ${n}`,
	blockBefore: (b, i, p) =>
		i === 0
			? `State just before the first transaction of block ${b}${p ? `; parent block ${p}` : ''}`
			: `State just before transaction ${i + 1} (index ${i}) of block ${b}${p ? `; parent block ${p}` : ''}`,
	jsonCopied: 'Copied',
	jsonWhat: 'the report JSON'
};
