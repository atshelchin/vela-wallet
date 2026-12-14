/**
 * The core's fixed answers and sentence formats, in English: keyed by the core's own English
 * (`{}` its value slots), each the template the page shows (`{v0}`, `{v1}`… the values in order).
 * The English writer's file (docs/locales.md).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_EN = {
	'yes: signed and sent to the network': 'yes: signed and sent to the network',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'not stated: a bare transaction object does not say whether it is sent or only signed',
	succeeds: 'succeeds',
	'reverts: Error("{}")': 'reverts: Error("{v0}")',
	none: 'none',
	'{} bytes': '{v0} bytes',
	'{}': '{v0}',
	'not set': 'not set',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'no: the code has no DELEGATECALL, so it runs only its own code',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967 proxy: runs the code of {v0}',
	'Safe proxy: runs the code of {}': 'Safe proxy: runs the code of {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'every argument of the call is shown or marked hidden by the descriptor',
	'every argument of the message is shown or marked hidden by the descriptor':
		'every argument of the message is shown or marked hidden by the descriptor',
	'has code': 'has code',
	'no code': 'no code',
	'{}: has code': '{v0}: has code',
	'{}: no code': '{v0}: no code',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes|observer:unchanged for the sender’s account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes',
	'none: read as a transaction because it has {}':
		'none: read as a transaction because it has {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'none: read as an EIP-7702 authorization because it has {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		"{v0}Sets the allowance of {v1} over the sender's tokens at {v2} to {v3}, unlimited in effect ({v4} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {v5}-byte selector as {v6}; another function could share it, and its contract's code decides what it does.",
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		"Elume is set to trust the channel's verification instead of compiling: {v0}'s verification ({v1}) and ABI are taken on its word, not reproduced here.",
	'not on any list': 'not on any list',
	'not checked: {} could not be loaded ({}: no list files here)':
		'not checked: {v0} could not be loaded ({v1}: no list files here)',
	'{} serves verified sources': '{v0} serves verified sources',
	'no verified sources found': 'no verified sources found',
	'as {} serves it, not reproduced ({} functions)':
		'as {v0} serves it, not reproduced ({v1} functions)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		"{v0} bytes, as returned by Elume's RPC service (not proven)",
	"none, as returned by Elume's RPC service (not proven)":
		"none, as returned by Elume's RPC service (not proven)",
	'Deployer: {} sent the creation transaction': 'Deployer: {v0} sent the creation transaction',
	'Age: created {} days ({} blocks) before block {}':
		'Age: created {v0} days ({v1} blocks) before block {v2}',
	'Code: a contract ({} bytes of code)': 'Code: a contract ({v0} bytes of code)',
	'Code: no code at this block: an account': 'Code: no code at this block: an account',
	'Nonce: {} transactions sent': 'Nonce: {v0} transactions sent',
	'Native balance: {} wei': 'Native balance: {v0} wei',
	'Name: {}': 'Name: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus sets none of its flag fields for this address',
	'Name not known: Blockscout gives it no name': 'Name not known: Blockscout gives it no name',
	'Name not known: Blockscout: HTTP {}': 'Name not known: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time': 'Name not known: Blockscout: no answer in time',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'the deployer {v0}: Name not known: Blockscout gives it no name',
	"Transactions: {} or more (Blockscout's first page)":
		"Transactions: {v0} or more (Blockscout's first page)",
	'answered ({})': 'answered ({v0})',
	'Token holdings: no ERC-20 tokens': 'Token holdings: no ERC-20 tokens',
	'First transaction: {} in block {} ({})': 'First transaction: {v0} in block {v1} ({v2})'
} satisfies ValueTemplates;
