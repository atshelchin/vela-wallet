/**
 * The core's finding titles in plain English: one sentence on what it is,
 * one line on what it means (shown on tap). What it is and what it lets
 * happen; never "safe", "dangerous" or "scam", never advice. Dynamic titles
 * are keyed by their CORE_TITLES pattern (`{}`); `v.args` holds the values.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'The code this proxy actually runs has no published, checkable source code.',
	'Partial match':
		'The code this proxy actually runs matches its published source code, though not word for word.',
	Verified: 'The code this proxy actually runs has published, checkable source code.',
	'Code on chain not read': 'The code this proxy actually runs was not read on chain this time.',
	'The sources do not reproduce the code':
		'The code this proxy actually runs does not match what its published source code compiles to.',
	'Not verified locally':
		'The code this proxy actually runs was not checked again in your browser.',
	'Not compiled locally':
		'The source code of this proxy’s implementation was not recompiled in your browser to check it.',
	'Sources could not be looked up':
		'The source code of this proxy’s implementation could not be looked up this time.'
};

export const plainEn: Catalogue = {
	'What the signed authorization does': {
		say: 'Signing this lets the delegate’s code run as your account, on any transaction that includes it.',
		observer:
			'Signing this lets the delegate’s code run as the sender’s account, on any transaction that includes it.',
		means:
			'Anyone holding the signed tuple can include it in an EIP-7702 transaction sent by any account; the account then runs the delegate’s code, which controls everything it holds, until another authorization replaces it.'
	},
	"The authorization's nonce is already used": {
		say: 'This authorization’s nonce is already used: it will not take effect.',
		means:
			'The account’s nonce has moved past the one signed; the protocol skips an authorization whose nonce does not match.'
	},
	'The authorization is for a later nonce': {
		say: 'This authorization is signed for a later nonce than the account’s.',
		means: 'It can take effect only once the account has used the nonces before it.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Whether this authorization’s nonce is current is not determined.',
		means:
			'Without the account (an unsigned tuple names none), its nonce could not be read, so whether the protocol would apply it is not known.'
	},
	"The signature is another account's": {
		say: 'The signature recovers to another account than the one asked to sign.',
		means:
			'The tuple is signed by a different key: it would delegate that account, not the one named.'
	},
	"The order's zone has no code": {
		say: 'The order names a zone with no code at the block read.',
		means:
			'A restricted order is filled only by the offerer or with the zone’s approval; at this address there is no contract code to give it.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'A verifier that checks signatures with ERC-1271 asks the code the sender’s account runs (EIP-7702), and that code decides what it accepts.',
		say: 'Your account runs delegated code, so this signature may be checked by that code.',
		observer:
			'The sender’s account runs delegated code, so this signature may be checked by that code.',
		means:
			'A verifier that checks signatures with ERC-1271 asks the code your account runs (EIP-7702), and that code decides what it accepts.'
	},
	// Blind test 4 (core): a batch item's own expiry, another chain, a DELEGATECALL in a batch, sign-in.
	'An allowance has already expired': {
		say: 'One of the allowances in this signature has already expired.',
		means:
			'Each token of a batch has its own expiration; this one’s is past, so it alone can no longer be used. The others keep their own.'
	},
	'The typed data is for another chain': {
		say: 'The typed data names another chain than the one stated beside it.',
		means: 'A signature is checked on the chain its domain names, whatever chain the wallet is on.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'A call inside the batch is a DELEGATECALL.',
		means:
			'That code runs as the Safe itself, with control of its storage and assets; step ① names the address.'
	},
	'Data may be a hash': {
		say: 'The message is 32 bytes: it may be the hash of anything.',
		means:
			'Signing a hash signs what it stands for (a transaction, a Safe transaction, a message), and the 32 bytes do not show what that is.'
	},
	'A key appears twice in the typed data': {
		say: 'A key appears twice in the typed data.',
		means:
			'Different programs may read different values for it: what the wallet shows and what the contract checks may differ.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'The message holds hidden or direction-changing characters.',
		means:
			'The text on screen may differ from what is signed; Elume shows those characters as escapes.'
	},
	'One owner can act alone': {
		say: 'After this, one owner’s signature is enough to act for this Safe.',
		means: 'The threshold is 1: any single owner can use everything the Safe holds.'
	},
	'What the inner message is': {
		say: 'What the inner message is cannot be determined here.',
		means:
			'The data the Safe message wraps has no readable format: Elume gives its length and its bytes.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'The sign-in message’s URI is on another host than the domain it names.',
		means:
			'The session it signs into belongs to the URI’s host, not to the domain the message names.'
	},
	'Sign-in resources on other hosts': {
		say: 'The sign-in message also grants resources on other hosts.',
		means: 'Besides its own domain, the message lists resources on other sites; step ① names them.'
	},
	'The sign-in has no expiration time': {
		say: 'The sign-in message states no expiration time.',
		means: 'The session it signs into has no end the message states.'
	},
	'The sign-in expires far in the future': {
		say: 'The sign-in can stay valid for a year or more.',
		means: 'Its expiration time is a year or more after it was issued.'
	},
	"The sign-in domain is the message's claim": {
		say: 'The site named in the sign-in message is only what the message says.',
		means:
			'A wallet compares it with the site actually asking; Elume cannot see that site, so the domain is the message’s claim.'
	},
	'Called function: no database name fits': {
		say: 'No name in the signature database fits this call.',
		means:
			'The database has names for this selector, but none whose arguments fit the calldata: the function is not identified.'
	},
	'On a block list': {
		say: 'The other side is on a block list.',
		means:
			'A list’s publisher names this address as one to refuse; this is a fact about the list, not Elume’s judgement. Step ① names the list.'
	},
	"A token's events and its balance differ by rounding": {
		say: "The token's events and its balance change differ by rounding.",
		means:
			'The amount the token’s events report and the amount its balance moved by differ by a unit or so, as a token that keeps shares rounds.'
	},
	"A token's events and its balances disagree": {
		say: "The token's events and its balance change differ.",
		means:
			'The amount the token’s own events report is not the amount its balances actually moved by in this run (a token that keeps shares can differ by a unit when it rounds).'
	},
	'The request fails in simulation': {
		say: 'In this simulation the request fails: the contract stops it, and nothing it would do happens.',
		means:
			'The simulation ran it on the state it read; on that state the call reverts. Step ② says why, as the contract gave it.'
	},
	'The calldata is not encoded canonically': {
		say: 'The call data carries extra or oddly placed bytes beyond what the function reads.',
		means:
			'A wallet that decodes it may show something other than what the contract runs; the extra bytes (padding, trailing data) are ignored by the function but still signed.'
	},
	"A router command's input is not encoded canonically": {
		say: "One of the router's commands carries extra or oddly placed bytes.",
		means: 'What a wallet shows for that command may differ from what the router runs.'
	},
	'The calldata does not fit the function': {
		say: 'The call data does not have the shape the function expects.',
		means:
			'Elume could not read its arguments the way the function would; what it does is not determined.'
	},
	'No candidate signature fits the calldata': {
		say: 'None of the known function signatures fits these bytes.',
		means: 'Elume could not tell which function is called or with what arguments.'
	},
	'More than one signature fits these bytes': {
		say: 'More than one known function fits these bytes.',
		means: 'Which function this is cannot be told from the bytes alone.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'The readable description is built on bytes that do not decode cleanly.',
		means: 'What it shows may not be exactly what the contract reads.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'The readable description shows a value that is not in the signed bytes.',
		means:
			'The values Elume decoded here are read from the request’s bytes; the description is its author’s claim.'
	},
	// Allowances and signatures
	'Grants an allowance': {
		observerMeans:
			'After an allowance, they can move tokens within it without asking the sender again.',
		say: 'This lets the other side spend your tokens until you take it back.',
		observer: 'This lets the other side spend the sender’s tokens until the sender takes it back.',
		means: 'After an allowance, they can move tokens within it without asking you again.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Until it is used up or the sender takes it back, they can move those tokens at any time.',
		say: 'This lets the other side spend a set amount of your tokens.',
		observer: 'This lets the other side spend a set amount of the sender’s tokens.',
		means: 'Until it is used up or you take it back, they can move those tokens at any time.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'An unlimited allowance also covers what the sender receives of this token later, until the sender takes it back.',
		say: 'This lets the other side spend any amount of this token of yours.',
		observer: 'This lets the other side spend any amount of this token of the sender’s.',
		means:
			'An unlimited allowance also covers what you receive of this token later, until you take it back.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'This signature lets the other side spend any amount of this token, with no transaction from you.',
		observer:
			'This signature lets the other side spend any amount of this token, with no transaction from the sender.',
		means: 'Anyone can submit such a permit; once submitted it works like an unlimited allowance.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Within the amount and time it sets, they can move the sender’s tokens through Permit2 without asking again.',
		say: 'This lets the other side move your tokens through Permit2.',
		observer: 'This lets the other side move the sender’s tokens through Permit2.',
		means:
			'Within the amount and time it sets, they can move your tokens through Permit2 without asking again.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Whatever the sender holds of it can be moved through Permit2 until the allowance expires or is taken back.',
		say: 'This lets the other side move any amount of this token through Permit2.',
		means:
			'Whatever you hold of it can be moved through Permit2 until the allowance expires or is taken back.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'There is no cap: whatever is in the sender’s wallet of this token can be moved until it expires.',
		say: 'The other side can move all of this token you hold, through Permit2.',
		observer: 'The other side can move all of this token the sender holds, through Permit2.',
		means:
			'There is no cap: whatever is in your wallet of this token can be moved until it expires.'
	},
	'Unlimited allowance': {
		observerMeans: 'It stays in force until the sender takes it back.',
		say: 'The other side can move all of this token of yours, now and later.',
		observer: 'The other side can move all of this token of the sender’s, now and later.',
		means: 'It stays in force until you take it back.'
	},
	'The allowance never expires': {
		observerMeans: 'It lasts until the sender takes it back or it is used up.',
		say: 'This allowance has no end date in practice.',
		means: 'It lasts until you take it back or it is used up.'
	},
	'No practical deadline': {
		say: 'This signature has no deadline in practice.',
		means: 'Until it is used, it can be submitted at any time.'
	},
	'Already expired': {
		say: 'This signature is past its deadline.',
		means:
			'Its deadline is before the latest block, so the chain refuses it: it can no longer be used.'
	},
	'The nonce is already used': {
		say: "This signature's nonce has already been used.",
		means: 'Each nonce works once; this one is spent, so the signature no longer takes effect.'
	},
	'Permit2 cannot move this token yet': {
		say: 'You have not approved Permit2 for this token, so the signature cannot move it yet.',
		observer:
			'The sender has not approved Permit2 for this token, so the signature cannot move it yet.',
		means: 'Only after a separate approval of Permit2 could this signature be used.'
	},
	'The recipient is not signed': {
		say: 'Where the tokens end up is not part of what you sign.',
		observer: 'Where the tokens end up is not part of what the sender signs.',
		means: 'Whoever uses the signature chooses where they go.'
	},
	'The spender has no code': {
		say: 'The address being allowed has no contract code.',
		means: 'It may be an account controlled by a key, or a contract not deployed on this chain.'
	},
	'Who the spender is': {
		say: 'Elume did not look up who the spender is.',
		means: 'Whether it is a known contract or someone’s account was not checked.'
	},
	'What it lets someone do': {
		say: 'Once you hand it over, someone can use this signature to do what it says.',
		observer: 'Once the sender hands it over, someone can use this signature to do what it says.',
		means: 'Whether and when it is used is up to whoever holds it.'
	},
	'Grants a delegate': {
		say: 'This lets another address act for you inside a contract.',
		observer: 'This lets another address act for the sender inside a contract.',
		means:
			"What a delegate may do there (borrow, redeem, move positions) is up to that contract's code."
	},
	'Transfers ownership': {
		say: 'This hands ownership of a contract to another address.',
		means:
			'What the new owner may do (upgrade it, change settings, move what it holds) is up to its code.'
	},
	'Delegates the account (EIP-7702)': {
		say: "This makes your account run another contract's code (EIP-7702).",
		observer: "This makes the sender’s account run another contract's code (EIP-7702).",
		means: 'Once set, that code can control everything the account holds.'
	},
	'Delegation assumed': {
		observerMeans:
			'The request carries no signed delegation, so Elume assumes one for this chain and the sender’s next nonce; a different one changes the outcome.',
		say: 'This check assumes you sign the delegation.',
		observer: 'This check assumes the sender signs the delegation.',
		means:
			'The request carries no signed delegation, so Elume assumes one for this chain and your next nonce; a different one changes the outcome.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'After the delegation, ETH sent to your account does not stay: it goes to another address.',
		observer:
			'After the delegation, ETH sent to the sender’s account does not stay: it goes to another address.',
		means:
			"That is what the simulation showed: the account's new code passes on the ETH it receives."
	},
	'Checked through the delegate': {
		say: 'What is checked here is the code your account delegates to.',
		observer: 'What is checked here is the code the sender’s account delegates to.',
		means: 'The account can change its delegation later; this describes it as it is now.'
	},
	'Domain has no chain ID': {
		say: 'The signed request does not name a chain.',
		means:
			'Its domain has no chain ID. Whether the signature is also accepted on another chain depends on whether the contract that checks it adds the chain itself; Elume did not determine that.'
	},
	'Not bound to a chain': {
		say: 'This signature may also be usable on other chains.',
		means: 'Wherever the same contract accepts it, on another chain, it is valid there too.'
	},
	'Whether the token honours this': {
		say: 'Elume did not check that this token handles such signatures as the standard says.',
		means: 'What the token really does is up to its own code.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'This is a message to sign in to a site with your wallet.',
		observer: 'This is a message to sign in to a site with the sender’s wallet.',
		means: 'Elume did not check that the site it names is the one asking you to sign.',
		observerMeans:
			'Elume did not check that the site it names is the one that asked the sender to sign.'
	},

	// Orders
	'Part of the proceeds goes to another address': {
		say: 'Part of what the order pays goes to another address.',
		means: 'Besides what you are paid, the order names a payment to someone else.',
		observerMeans: 'Besides what the sender is paid, the order names a payment to someone else.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'This order gives things away for almost nothing in return.',
		means: 'What the order pays you in all is very small; whoever fills it takes what you give.',
		observerMeans:
			'What the order pays the sender in all is very small; whoever fills it takes what the sender gives.'
	},
	'What comes back to the offerer': {
		say: 'This order states what you get back for what you give; prices are not known here.',
		observer: 'This order states what the sender gets back for what it gives; prices are not known here.',
		means: 'Elume reads the amounts, not what the items are worth: compare the two yourself.'
	},
	'Nothing comes back to the signer': {
		say: 'You give, and everything this order pays goes to other addresses.',
		observer: 'The sender gives, and everything this order pays goes to other addresses.',
		means: 'Whoever fills it takes what you give; none of what it pays comes to you.',
		observerMeans: 'Whoever fills it takes what the sender gives; none of what it pays comes to the sender.'
	},
	'Cancelling it before it is used': {
		say: 'How this signature is cancelled before it is used: by its nonce, not by revoking an allowance.',
		means: 'Revoking an allowance leaves the signature usable; only using up its nonce cancels it.'
	},
	'The sign-in account is not the signer': {
		say: 'The message signs in an account other than the one asked to sign it.',
		means: 'The signature would be yours, over a message that names another account.',
		observerMeans: 'The signature would be the sender’s, over a message that names another account.'
	},
	'A module can act for the Safe alone': {
		say: 'This enables a module: it can then move anything from the Safe without any owner signing.',
		means: 'Until the module is disabled, the owners’ threshold does not apply to it.'
	},
	"Another account's assets move": {
		say: 'In this run, another account’s assets move out.',
		means: 'The re-run shows assets leaving an account other than the sender’s.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'The data reads like an approval, but the address called has no code, so nothing runs there.',
		means: 'At the block read, the call grants or moves nothing; code could still be deployed there later.'
	},
	'Nothing comes back to the offerer': {
		say: 'This order gives things away and pays you nothing.',
		observer: 'This order gives things away and pays the sender nothing.',
		means: 'Whoever fills it takes what you give; any payment goes to others.',
		observerMeans: 'Whoever fills it takes what the sender gives; any payment goes to others.'
	},
	'Payments to others': {
		say: 'Payments in this order go to addresses other than yours.',
		observer: 'Payments in this order go to addresses other than the sender’s.',
		means: 'Some of what the order pays is set to go to someone else.'
	},
	'What comes back for each item given': {
		say: 'This order sells several things together; it does not say what each one brings back.',
		means: 'Only the total coming back is stated, not a split per item.'
	},
	'What the items are worth': {
		say: 'Elume does not know what these items are worth.',
		means: 'There are no prices here: only what is given and what comes back.'
	},
	'Whether the items can move': {
		say: 'Elume did not check whether these items can be moved right now.',
		means: 'Filling it needs your approval of Seaport (or its conduit); that was not read.',
		observerMeans:
			'Filling it needs the sender’s approval of Seaport (or its conduit); that was not read.'
	},
	'Whether the tokens can move': {
		say: 'Elume did not check that the token you sell is approved for the settlement.',
		observer: 'Elume did not check that the token the sender sells is approved for the settlement.',
		means: 'A CoW trade needs your approval of its vault relayer; that was not read.',
		observerMeans:
			'A CoW trade needs the sender’s approval of its vault relayer; that was not read.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'The amount in the signature does not match the order, so it cannot be filled as signed.',
		means:
			'The reactor rebuilds the transfer from the order and checks the signature; a mismatch is refused.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: "It reads as a UniswapX order, but the address taking the signature is not one of UniswapX's contracts Elume lists.",
		means:
			'UniswapX orders normally go to its published reactor contracts; this address is not on that list.'
	},
	'What the witness means': {
		say: "The order attached to the signature is interpreted by the other side's contract.",
		means: 'Elume did not interpret what exactly it commits to.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: "A hook in this order gives or sends your tokens to an address other than CoW's relayer.",
		observer:
			"A hook in this order gives or sends the sender’s tokens to an address other than CoW's relayer.",
		means:
			'Hooks run automatically around the trade; this one uses your signature to hand out use of your tokens.',
		observerMeans:
			'Hooks run automatically around the trade; this one uses the sender’s signature to hand out use of the sender’s tokens.'
	},

	// Swaps
	'Accepts less than this run returned': {
		observerMeans:
			'If the price moves or someone trades first, the sender may receive far less than shown now.',
		say: (v) =>
			v.min && v.got
				? `The least this swap accepts is ${v.min}${v.assumed ? " (if it is in the received token's units)" : ''}; this simulation got ${v.got}.`
				: 'The least this swap accepts is below what this simulation got.',
		means: 'If the price moves or someone trades first, you may receive far less than shown now.'
	},

	// Contracts
	'Upgradeable proxy': {
		say: (v) => `${v.subject ?? 'This contract'}'s code can be replaced by whoever manages it.`,
		means:
			'It stores the address of the code it runs: what you see is that code now, and whoever controls the proxy can point it at other code at any time.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			`Two sources disagree on which code ${v.subject ? v.subject.replace(/^The /, 'the ') : 'this contract'} actually runs.`,
		means: 'A proxy hands each call to another piece of code; the sources name different code.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			`${v.subject ?? 'This contract'} calls other code, but not in a common proxy layout.`,
		means: 'It may be a custom proxy or code using libraries; what runs is not fully certain.'
	},
	'No verified sources': {
		say: (v) => `${v.subject ?? 'This contract'} has no published, checkable source code.`,
		means: 'Without its source code, what it does cannot be read.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `The code this proxy runs: ${v.args[0]}.`,
		means: 'A proxy hands every call to that code, so it decides what the contract does.'
	},
	'Partial match': {
		say: (v) =>
			`${v.subject ?? 'This contract'}'s published source code matches its code on chain, though not word for word.`,
		means: 'The code is the same; only comments, names or file layout may differ.'
	},
	'Function not in the ABI': {
		say: "The function called is not in this contract's published interface.",
		means: 'The call may reach code Elume did not identify, such as a custom proxy or a fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `The function called is probably ${v.args[0]}.`,
		means:
			'It was looked up by its number in a public database; different functions can share a number.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `If the function is ${v.args[0]}, its arguments read like this.`,
		means: "Without the contract's own interface, the arguments follow the function looked up."
	},
	'Not a contract': {
		say: 'This address had no contract code when it was read (code can still be deployed there later).',
		means: 'Data sent to it runs no code now; Elume cannot know what may be deployed there later.'
	},
	'Address profile': {
		say: 'Elume asked a block explorer about this address.',
		means:
			'Such as who created it, when, and how many transactions it has; that is the explorer’s account.'
	},
	'EntryPoint {}': {
		say: (v) => `This is the standard address of EntryPoint ${v.args[0]}.`,
		means:
			'The EntryPoint is the shared entry contract for smart accounts; only its address was checked.'
	},
	'Names shown for addresses': {
		say: 'Names on this page are what tokens and addresses say about themselves.',
		means: 'A contract can call itself anything, so the address is shown next to each name.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'This is shown as a standard token action.',
		means:
			'No descriptor was found for this contract; its function number is a token one, so it is read as one. The contract may not behave like a standard token.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'This is the action as a token list and the standard token template read it.',
		means:
			"The list names the token and the standard names the function; the token's own code decides what really happens."
	},
	'What the template says this does': {
		say: 'This is the action as the standard token template reads it.',
		means:
			"The template follows the function number; the contract's code decides what really happens."
	},
	'What the descriptor says this does': {
		say: "This is the wallet descriptor's account of the action.",
		means: "It comes from whoever wrote the descriptor, not from the contract's code."
	},
	'Descriptor not attested': {
		say: 'No auditor you trust vouches for this descriptor.',
		means: 'So what it shows is a preview only.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans: 'They are still in what the sender signed; a wallet just does not show them.',
		say: 'The descriptor hides some arguments on purpose.',
		means: 'They are still in what you sign; a wallet just does not show them.'
	},
	'Arguments this rendering does not show': {
		say: 'Some arguments are in what you sign but this rendering does not show them.',
		observer: 'Some arguments are in what the sender signs but this rendering does not show them.',
		means: 'The descriptor neither shows them nor marks them hidden.'
	},
	'The rendering is incomplete': {
		say: 'The wallet descriptor could not read all of this request.',
		means: 'Part of it has no display format.'
	},
	'contract call': {
		say: 'This is a call to a contract.',
		means: "The transaction calls a contract's function; what happens is up to the contract's code."
	},
	'plain transfer, by shape': {
		say: 'This looks like a plain transfer.',
		means: 'It carries no call data; if the recipient is a contract, its code may still run.'
	},
	'Transaction type: not stated': {
		say: 'The request does not state a transaction type; the wallet decides.',
		means: 'The type decides how fees and similar fields are filled in.'
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Such a transaction can set the code of the sender’s account to a contract’s code.',
		say: "This transaction changes an account's code (EIP-7702).",
		means: "Such a transaction can set your account's code to a contract's code."
	},
	'Transaction type: legacy': {
		say: 'Transaction type: legacy.',
		means: 'The type decides how fees and similar fields are filled in.'
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Transaction type: access list (EIP-2930).',
		means: 'The type decides how fees and similar fields are filled in.'
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Transaction type: dynamic fee (EIP-1559).',
		means: 'The type decides how fees and similar fields are filled in.'
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Transaction type: blob (EIP-4844).',
		means: 'The type decides how fees and similar fields are filled in.'
	},
	"The account's own call is interpreted by its code": {
		say: "What the smart account runs is interpreted by the account's own code.",
		means: 'Smart accounts differ; it is shown only where a descriptor exists.'
	},
	'What the call forwards, by its signature': {
		say: 'By its function name, this call passes on other calls.',
		means: "That is read from the name; what really runs is up to the contract's code."
	},

	// Smart accounts and Safes
	'A failing operation is still included': {
		say: 'Even if this operation fails, it is still included and its fees are paid.',
		means: 'A failure undoes only its effects, not the fees.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'The EntryPoint refused this operation; what follows is it run directly, without it.',
		means:
			'Sent as it is, it would not run, unless what failed is something only a bundler supplies.'
	},
	Validation: {
		say: "This operation does not pass the EntryPoint's check.",
		means:
			'An operation that fails it does not run; Elume ran it without the check, as an approximation.'
	},
	'User operation execution context': {
		say: 'This simulation runs a little differently from a real bundle.',
		means:
			'The caller matches a real one, but the sender of the transaction and the gas limit are approximated.'
	},
	'Safe execution context': {
		say: 'The simulation ran this as the Safe itself.',
		means: 'As on chain, the Safe makes the call.'
	},
	'Approvals assumed': {
		say: 'The simulation assumes the other owners approved.',
		means:
			'A Safe needs enough owners to approve; here that is assumed, not checked against real signatures.'
	},
	'Approvals given as approved hashes': {
		say: "The simulation supplies the owners' approvals in another form.",
		means: 'For the Safe it is the same; a guard that checks signature bytes may see a difference.'
	},
	DELEGATECALL: {
		say: 'This runs other code as your Safe itself.',
		observer: 'This runs other code as the sender’s Safe itself.',
		means: "That code gets full control of the Safe's storage and assets."
	},
	'DELEGATECALL to {}': {
		say: (v) => `This runs ${v.args[0]}'s code as your Safe itself.`,
		observer: (v) => `This runs ${v.args[0]}'s code as the sender’s Safe itself.`,
		means: 'A DELEGATECALL runs the target code inside the Safe, with the Safe’s own permissions.'
	},
	'DELEGATECALL, emulated': {
		say: "The simulation runs the target's code as the Safe in a stand-in way, not exactly as the Safe would.",
		means:
			"The caller that code sees, the Safe's own code read from inside the call, and the Safe's checks, guard and refund around it can differ from the real execution."
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'This looks like a token transfer, but it runs other code as the Safe itself.',
		means:
			"The function name is just a name; the target's code runs, and it can use everything the Safe has."
	},
	'The Safe would not execute it as signed': {
		say: 'As signed, the Safe would not execute this transaction.',
		means:
			'For example its nonce is already used; so nothing was simulated and no effects are shown.'
	},
	"The Safe's implementation changes": {
		say: 'This replaces the code your Safe runs.',
		observer: 'This replaces the code the sender’s Safe runs.',
		means: 'From then on, the new code decides everything the Safe does.'
	},
	"What the Safe's call does": {
		say: 'Elume could not reduce this Safe transaction to a few clear actions.',
		means: 'The full report in Pro lists what is known about it.'
	},
	'Whether the nonce is current': {
		say: "Elume did not check whether this Safe transaction's nonce is the current one.",
		means: 'If it is a future nonce, the signature may still be used later.'
	},
	'Who owns the Safe': {
		say: 'Elume did not check whether you own this Safe or how many owners must sign.',
		observer: 'Elume did not check whether the sender owns this Safe or how many owners must sign.',
		means: 'That was not read from the chain this time.'
	},
	'What the delegatecall does beyond one run': {
		say: 'What that code does in other situations, this simulation cannot show.',
		means: "The simulation ran it once, on one block's state."
	},
	'Who signs it': {
		say: 'The request does not say who signs it.',
		means: 'So whether the signer owns the assets, or receives the proceeds, cannot be told here.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: "The contract that checks this signature is not at Permit2's standard address.",
		means:
			"It uses Permit2's format but names another address to check it; that address's code decides what the signature can do."
	},
	'What is signed': {
		say: 'Elume could not determine exactly what is signed.',
		means:
			'The export does not say which Safe on which chain, and the digest the owners sign is computed over both.'
	},
	'Not compiled locally': {
		say: "The contract's source code was not recompiled in your browser to check it.",
		means: "The source platform's own check is taken on its word here, not reproduced."
	},
	"Called function, per {}'s ABI": {
		say: (v) => `The function called, as ${v.args[0]}'s interface reads it.`,
		means: 'The interface comes from that platform: its account, not reproduced here.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `The arguments, as ${v.args[0]}'s interface reads them.`,
		means: 'Their types and names come from that platform: its account.'
	},
	'Universal Router commands': {
		say: "A list of Uniswap router commands, read with Uniswap's published command table.",
		means: 'Whether the contract runs them as the table says is up to its code.'
	},
	'V4 swap actions are listed by name only': {
		say: 'The V4 swap steps are listed by name only; their parameters are not read.',
		means: 'How much each step swaps, and for whom, is not read here.'
	},
	'Run through the EntryPoint': {
		say: 'This simulation ran the operation through the EntryPoint, as a bundler would.',
		means: "So the EntryPoint's checks (signature, fees) were run too."
	},
	'An authorization would be skipped': {
		say: "This delegation's signature, nonce or chain does not match: the network skips it, and nothing is delegated.",
		means:
			'The network applies only authorizations whose signature, nonce and chain all match; any other is skipped.'
	},
	'An authorization is skipped': {
		say: 'In the simulation, the network skipped this delegation: the account was not delegated.',
		means:
			"A skipped authorization does not change the account's code; the rest of the transaction runs."
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume could not determine whether this delegation takes effect.',
		means:
			"That depends on the signature, the account's nonce at the time and the chain, not all checked here."
	},
	'An authorization valid on every chain': {
		say: 'This delegation is valid on every chain.',
		means:
			"Its chain ID is 0: wherever the account's nonce matches, the same signature delegates the account on any EVM chain."
	},
	'An address fails its checksum': {
		say: 'An address in the request fails its upper/lower-case checksum.',
		means:
			'A typo or a hand edit can do this; the address is read as written, but whether it is the one meant is not known.'
	},
	'The account does not answer as a Safe': {
		say: 'This account does not answer as a Safe.',
		means:
			'A Safe transaction signed for it executes only if it is (or works like) a Safe; the effects here are emulated as if it were.'
	},
	'No approval answered': {
		say: 'Elume could not read whether these items are approved for the filler.',
		means:
			'The contract did not answer the approval query, so whether the items can move is not known.'
	},
	'No code at a listed address': {
		say: 'This address is on Elume’s list, but there is no code at it on this chain.',
		means: 'It is not the listed contract here, so no name is given to it.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'This contract was read at the latest block, not at the position asked for.',
		means:
			'That block could not be read, so its code and state may differ from what the simulation used.'
	},
	'The message mentions what a transaction would': {
		say: 'The message text mentions things only a transaction does (a transfer, an approval).',
		means:
			'Signing a message moves nothing by itself; what the party holding the signature does with it is not known.'
	},
	'The order cannot be filled yet': {
		say: 'What the order gives is not approved for Seaport or its conduit, so it cannot be filled yet.',
		means:
			'Until you approve it, the items cannot move, so the order cannot be filled as things stand.',
		observerMeans:
			'Until the sender approves it, the items cannot move, so the order cannot be filled as things stand.'
	},
	'What accepts this signature': {
		say: 'Elume cannot tell what accepts this signature.',
		means:
			'A message signature is checked by whatever code or service it is handed to; the request does not say which.'
	},
	'Where this signature is used': {
		say: 'Elume cannot tell where this signature will be used.',
		means: 'Unless its text says so, a message signature is bound to no site, contract or chain.'
	},
	'The offerer does not own an offered item': {
		say: 'The signer does not own one of the items this order gives.',
		means: 'Until it does, that item cannot move, so the order cannot be filled as things stand.'
	},
	ABI: {
		say: 'No interface (ABI) was found for this contract, so the call cannot be read item by item.',
		means:
			"An ABI lists a contract's functions and arguments; without one, only the function number is there to go on."
	},
	// Simulation
	'Fees, nonce and block': {
		say: 'The simulation charges no fees and does not check the nonce.',
		means:
			"A real transaction also pays gas; the block's time and such come from the block the state was read at."
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Balances, prices, allowances and transactions ahead of this one can all change it.',
		say: 'The chain can change before this is included, so the result can differ.',
		means: 'Balances, prices, allowances and transactions ahead of yours can all change it.'
	},
	"Events are the tokens' own account": {
		say: 'Token transfers shown are what the token contracts report.',
		means: 'A contract can report anything; ETH changes come from the simulation itself.'
	},
	'Other events': {
		say: 'The transaction also leaves records that are not standard token events.',
		means: 'What they may report is not shown here.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Assets leave your account and nothing comes back.',
		observer: 'Assets leave the sender’s account and nothing comes back.',
		means:
			'A payment or a gift looks like this, and so does assets being taken; the difference is where they go.'
	},
	"Assets leave the sender's account and nothing comes back": {
		say: "Assets leave the sender's account and nothing comes back.",
		means:
			'A payment or a gift looks like this, and so does assets being taken; the difference is where they go.'
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Assets leave the Safe and nothing comes back.',
		means:
			'A payment or a gift looks like this, and so does assets being taken; the difference is where they go.'
	},
	'The simulation is incomplete': {
		say: 'The simulation did not finish, so no result is shown.',
		means: 'Elume shows nothing rather than half a result.'
	},
	'The chain could not be read': {
		say: 'Elume could not read what it needed from the chain.',
		means: 'So no partial answer is shown.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'No simulation ran, so whether assets move is not known.',
		means: 'The request names no network, and none was chosen.'
	},
	'What the request moves when it runs': {
		say: "These are what the request's data names, not what running it shows.",
		means: "The simulation does not show it, so only the request's data is read."
	},
	'Sends tokens': {
		say: 'This sends tokens to another address.',
		means: 'It was recognised by its function number as a standard token transfer.'
	},
	'Which tokens these are': {
		say: "Elume did not read these tokens' names and decimals.",
		means: 'So amounts are raw numbers in the smallest unit.'
	}
};
