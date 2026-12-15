/**
 * The card's words in English (templates: `card.ts` binds them). The English writer's file (docs/locales.md).
 */
import type { CardTemplates } from './card.ts';

export const CARD_EN = {
	titleAs: {
		RunCodeAs: '{safe|true:Run code as the Safe|false:Run code as that account}',
		CallAs: '{safe|true:Call as the Safe|false:Call as that account}'
	},
	payments: '{n} {n|one:payment|other:payments}',
	total: 'total',
	gives: '{some|true:Gives {n} {n|one:item|other:items}:|false:Gives:}',
	gets: 'Gets',
	moreGroups: '{tokens|true:+{n} more|false:+{n} more {n|one:collection|other:collections}}',
	details: 'each',
	less: 'less',
	whose:
		'{whose|safe:The Safe’s {slot}|you:{@who|signer:Your account’s {slot}|observer:The sender’s account’s {slot}}|other:{short}’s {slot}}',
	byEvent: 'By the event the contract emitted: ',
	agrees: 'The same as “Content” above',
	agreesLead: 'The run shows what the first line says',
	deadlinePassed: 'that time has already passed',
	signInNoExpiry: 'the message states no expiration time: nothing in it ends this sign-in',
	otherLoses: 'In the re-run, {account} loses:',
	notExecuted: 'Not determined: this call was not run (see step ②)',
	cannotSend:
		'As it is, a node refuses this transaction before running it: it cannot be sent, and costs no fee.',
	walletAmount: 'Amount',
	walletToken: 'Token contract',
	messageFrame: 'The message to sign, as the request wrote it (not Elume’s words):',
	hiddenChars:
		'This message has hidden or direction-changing characters, shown below as \\u… escapes.',
	signInDomain:
		'the site name is only what the message states: Elume cannot see which site is asking (your wallet can)',
	failsReason: 'Fails: the contract’s reason',
	argCount: '{n} {n|one:argument|other:arguments} ›',
	// Spaced: the change reads as one text with the values in it.
	change: {
		add: ' adds {value}',
		remove: ' removes {value}',
		grant: ' granted to {value}',
		revoke: ' revoked from {value}',
		change: {
			both: ' changes from {before} to {after}',
			after: ' becomes {after}',
			before: ' is no longer {before}',
			none: ' changes'
		},
		transfer: {
			both: ' passes from {before} to {after}',
			after: ' passes to {after}',
			before: ' no longer belongs to {before}',
			none: ' changes'
		}
	},
	delegate: 'Delegate',
	moreTokens: '+{n} more tokens',
	moreMembers: '{n} more',
	balanceUnread: 'balance of {token} could not be read',
	notObserved: 'not seen in the run',
	observed: 'the run shows {amount}',
	firstSeen: 'first seen {n} blocks before · creation not found',
	title: {
		AuthorizeTransfer: 'Authorize a transfer',
		CancelAuthorization: 'Cancel a transfer authorization',
		SignForContract: 'Sign for a contract',
		ApproveSafeMessage: 'Approve a Safe message',
		AllowUnlimited: 'Approve',
		AllowUpTo: 'Approve',
		AllowAll: 'Approve all',
		AllowOnce: 'Approve once',
		AllowMany: 'Approve',
		AllowManyUnlimited: 'Approve',
		Revoke: 'Revoke',
		SendAsset: 'Send',
		SendMany: 'Send',
		ReceiveAsset: 'Receive',
		Swap: 'Swap',
		Order: 'Order',
		OrderMany: 'Order',
		HandControl: 'Hand over control',
		NameDelegate: 'Name a delegate',
		DelegateAccount: 'Delegate account',
		RunCodeAs: '{@who|signer:Run code as you|observer:Run code as the sender}',
		CallAs: '{@who|signer:Call for you|observer:Call for the sender}',
		CallFunction: 'Contract call',
		CallUnknown: 'Contract call',
		Deploy: 'Deploy',
		SignIn: 'Sign in',
		SignMessage: 'Sign a message',
		SignRawHash: 'Sign a raw hash',
		Hook: 'Hook',
		Unclear: 'Unclassified',
		DescribedCall: 'Contract call'
	},
	unlimited: 'unlimited',
	labels: {
		content: 'Content',
		party: 'With',
		sim: '{@who|signer:Simulated|observer:Re-run}',
		later: 'Later'
	},
	role: {
		Spender: 'Spender',
		Operator: 'Operator',
		Recipient: 'Recipient',
		Via: 'Via',
		Site: 'Site',
		contract: 'Contract',
		to: 'To'
	},
	sender: { signer: '{@who|signer:Signer|observer:Sender}', smartAccount: 'Smart account' },
	noSender: {
		signer: '{@who|signer:The request names no signer|observer:The request names no sender}',
		smartAccount: 'The request names no smart account'
	},
	unknownCall: 'an unrecognised function',
	identifying: 'Identifying…',
	call: 'Call {fn}',
	batchTitle: '{n} calls, in this order',
	callN: 'Call {n}',
	you: '{@who|signer:you|observer:the sender}',
	expired: 'expired ({time})',
	neverExpires: 'never expires',
	until: 'until {time}',
	delegationStays: [
		'The call fails, but the delegation still takes effect: the account runs',
		'’s code from then on',
		'The call fails, but the delegation still takes effect: from then on the account runs the code of the address it delegates to'
	],
	callPlain: 'Call',
	authored: 'the descriptor publisher’s own words',
	callAccount: '{named|true:Call the smart account’s {fn}|false:Call the smart account}',
	claimMark: 'own claim',
	claimTitle: 'the token’s own symbol (its symbol()), not a list’s',
	claimSay:
		'Own claim: the token contract states this symbol itself (its symbol()); none of the lists asked has this address. Any contract can call itself this.',
	implementationPoint:
		'When executed, {account} switches its implementation to {implementation}: from then on that code runs as the account and controls it, with everything it holds.',
	signerDelegated: [
		'{@who|signer:Your account currently runs|observer:The sender’s account currently runs}',
		'’s code (an EIP-7702 delegation)'
	],
	failFee:
		'{@who|signer:If sent anyway, it fails and still costs the fee|observer:A new transaction with this call would fail and still cost its fee}',
	lowBitsYou:
		'{@who|signer:you (this number’s last 20 bytes are your address)|observer:the sender (this number’s last 20 bytes are its address)}',
	amountPending: 'amount pending: which token it is depends on the network',
	refusedUndetermined:
		'Not determined: the run refused this request, and what ran past the refusal does not count',
	precompile:
		'{address} is the precompile {name}: code runs there, and no other code can ever be deployed there',
	laterNoCodeAt:
		'has no code on this chain at the block read. An account without code can still use this grant if someone holds its key, and code can be deployed there later',
	unresolved: 'units not determined · raw {raw}',
	fieldWarning:
		'{kind|Other:the descriptor’s note: {code}|UnknownAddress:the address’s name was not resolved|UnknownToken:the token was not recognised|UnknownChain:the chain was not recognised|UnknownEncoding:the encoding was not recognised|UnknownNftCollection:the NFT collection was not recognised|UnknownBlock:the block was not recognised|other:{raw}}',
	laterNoCode:
		'An address this grant names has no code on this chain at the block read. An account without code can still use this grant if someone holds its key, and code can be deployed there later',
	cleaning: {
		removed: 'hidden or direction-changing characters removed: {chars}',
		cut: 'cut from {n} characters',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;
