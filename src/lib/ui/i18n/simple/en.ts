/**
 * Simple mode's words around the picture, the network picker, the error
 * screens and the tools. The sentences themselves render the core's brief
 * (src/lib/ui/brief/en.ts).
 */
import { say } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';

export const simpleEn: SimpleMessages = {
	code: 'en',
	mode: { label: 'View', simple: 'Simple', pro: 'Pro' },
	native: (s) => (s ? `${s} (this chain’s native coin)` : 'native coin'),
	nativeAlone: 'native coin',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => say('en', '{n} {n|one:item|other:items}', { n }),
	tokenPending: 'a token (reading its name)',
	kindPlain: {
		Transaction: 'Transaction',
		'Typed data (EIP-712)': 'Message to sign',
		'Message (personal_sign)': 'Message to sign',
		'Raw signature (eth_sign)': 'Message to sign',
		'ERC-4337 user operation': 'Smart account operation',
		'Batch of calls (EIP-5792)': 'A batch of calls',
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
			NoApprovalToPermit2: 'the signer has not approved Permit2 for this token',
			NoApprovalToConduit: 'what it gives is not approved for Seaport or its conduit',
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
		unlimited: 'unlimited',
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
		anyChain:
			'This authorization has chain ID 0: it is valid on every network where the account’s nonce matches. Choose the network to simulate it on',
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
		noMatch: 'No network by that name; enter its chain ID below',
		notListed: 'Not listed? Enter the network’s chain ID (your wallet’s network settings show it).',
		loading: 'Loading the full list of networks; Elume’s own networks can already be found.',
		unreachable:
			'The full list of networks could not be loaded, so only Elume’s own networks are searched. For any other, enter its chain ID below.',
		closest: 'No network by exactly that name; the closest:',
		testnet: 'testnet',
		notRuled: (name) =>
			`Elume has no rules of its own for ${name}: the simulation runs on Ethereum’s current rules and says so.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'This request is cut short or damaged',
				body: 'It starts like a request copied from a wallet, but it cannot be read to the end. Copy it again in full.',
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
			'Not a request Elume reads': {
				title: 'Elume does not recognise this object',
				body: 'It has no "method", and it does not look like a transaction, a batch of calls (wallet_sendCalls), EIP-712 typed data, a user operation or a Safe transaction export.',
				whole: false
			},
			'This batch of calls cannot be read': {
				title: 'This batch of calls cannot be read',
				body: 'It looks like a wallet’s batch of calls (wallet_sendCalls), but one part of it is wrong.',
				whole: true
			},
			'More than one way to read it': {
				title: 'This object can be read more than one way',
				body: 'It does not say what kind of request it is and fits several formats, so Elume does not guess. Paste the whole request, with its "method".'
			},
			'Calldata only': {
				title: 'This is call data only',
				body: 'It is missing the contract it is sent to. Add that address and Elume reads it as a transaction; add the signer too to simulate it.',
				whole: false
			},
			'A raw transaction': {
				title: 'This is a signed raw transaction',
				body: 'Signed raw transactions cannot be read yet. Paste the transaction data copied out of the wallet (JSON) instead.'
			}
		},
		original: 'The details, in Elume’s words',
		to: 'Sent to (contract address)',
		from: 'Signer (optional, to simulate)',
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
		},
		notRequest: {
			address: {
				title: 'This is an address, not a request',
				body: 'An address alone holds nothing to sign, so there is nothing here to read.'
			},
			key: {
				title: 'This looks like a private key',
				body: 'It is 64 hexadecimal digits without 0x, the form a private key is shown in. If it is a private key, do not paste it anywhere, here included: whoever has it controls the account. Elume never asks for one, and has sent this nowhere.',
				lookup: 'It is a transaction hash: look it up'
			},
			oddHex: {
				title: 'This hex is cut short',
				body: 'It has an odd number of hex digits, and every byte takes two: part of it is missing. Copy it again in full.'
			},
			text: {
				title: 'This is text, not a request copied from a wallet',
				body: 'If a site asks you to sign this text as a message, Elume can read it as that message.',
				signer: 'The account asked to sign (your address)',
				signerNamed: 'The text names this address; change it if another account is asked to sign.',
				inspect: 'Inspect it as a message to sign',
				developers:
					'For developers: it is not JSON, hex, a transaction hash or an explorer link.'
			},
			reads:
				'Elume reads a request copied from a wallet, a transaction hash (0x and 64 hex digits) or a link to a transaction on an explorer.'
		}
	},
	glossary: { close: 'Close', terms: 'Terms here:' },
	copyJson: 'Copy report JSON',
	block: (n) => `State after block ${n}`,
	blockBefore: (b, i, p) =>
		i === 0
			? `State just before the first transaction of block ${b}${p ? `; parent block ${p}` : ''}`
			: `State just before transaction ${i + 1} (index ${i}) of block ${b}${p ? `; parent block ${p}` : ''}`,
	jsonCopied: 'Copied',
	jsonWhat: 'the report JSON'
};
