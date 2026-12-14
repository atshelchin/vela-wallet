/**
 * The core's messages, report: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_REPORT = {
	EnvelopeReadAsTransaction: 'none: read as a transaction because it has {fields}',
	EnvelopeReadAsTypedData: 'none: read as EIP-712 typed data because it has {fields}',
	EnvelopeReadAsUserOperation: 'none: read as an ERC-4337 user operation because it has {fields}',
	EnvelopeReadAsSafeExport:
		'none: read as a Safe transaction (as Safe’s interface exports it) because it has {fields}',
	EnvelopeReadAsAuthorization: 'none: read as an EIP-7702 authorization because it has {fields}',
	EnvelopeReadAsAuthorizationList:
		'none: read as an EIP-7702 authorization list of one because it has {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'not set',
	ByteCount: '{n} {n|one:byte|other:bytes}',
	ByteCountSelector: '{bytes} (selector {selector})',
	BroadcastNotStated:
		'not stated: a bare transaction object does not say whether it is sent or only signed',
	BroadcastYes: 'yes: signed and sent to the network',
	BroadcastNo: 'no: signed only; whoever receives it can send it later',
	ToNoRecipient: 'none (no recipient field)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} of the chain’s native coin (18 decimals)',
	TxTypeNotStated: 'No type and no type-specific fields: the wallet decides.',
	TxTypeFromGasPrice: 'Taken from “type”, or from “gasPrice”.',
	TxTypeFromAccessList: 'Taken from “type”, or from “accessList”.',
	TxTypeFromFeeFields: 'Taken from “type”, or from the EIP-1559 fee fields.',
	TxTypeFromBlobFields: 'Taken from “type”, or from the blob fields.',
	TxTypeFromAuthorizationList: 'Taken from “type”, or from the authorization list.',
	CallSummary: 'to {to} · value {value} · calldata {calldata}',
	TypedDataFlatV1: 'a flat list of typed values (v1)',
	SignerNotStated: 'not stated',
	ContentUtf8Text: 'UTF-8 text',
	ContentBytesNotText: 'bytes that are not readable text, {bytes}',
	TupleUnsigned: 'none: the tuple is still to be signed',
	SignatureIsAnothers:
		"The tuple’s signature recovers {who}, not the account asked to sign it: it delegates {who}'s account.",
	SignedAuthorizationDoes:
		'Signed, this tuple is a permission anyone holding it can include in an EIP-7702 transaction (type 4), sent by any account: the protocol then sets the signer’s account code to the delegate’s, and that code controls everything the account holds, until another authorization replaces it.',
	WhatAcceptsSignature:
		'A message signature is checked by whatever code or service it is handed to; the request does not say which, so what it is accepted as is not determined.',
	WhereSignatureUsed:
		'Nothing in a message signature binds it to a site, contract or chain unless its text does; where it will be used is not determined from the request.',
	SubmittedNotStated: 'not stated: the operation was pasted alone',
	SubmittedToBundler: 'eth_sendUserOperation (bundler RPC)',
	SubmittedAsTypedData: 'an EIP-712 signature over the operation',
	TreatedAsUserOperation:
		'Primary type {primary} is a known signing format for ERC-4337 operations (EntryPoint v0.8+, or Safe’s 4337 module), so it is classified by what the operation would do. This rests on the type’s name and fields alone.',
	DeploysAccountYes: 'yes (initCode / factory is set)',
	DeploysAccountEip7702:
		'no: initCode is the EIP-7702 marker (EntryPoint v0.8+), so the sender is an EIP-7702 account',
	DeploysAccountNo: 'no',
	FactoryChoosesAccount:
		'The EntryPoint calls the factory and requires it to create exactly the sender named here; whether it does depends on the factory’s code, which the simulation below runs.',
	EntryPointCanonical:
		'The address matches a canonical EntryPoint deployment. That the contract at this address on this chain is that deployment has not been verified.',
	EntryPointUnrecognized:
		'{address} is not one of the canonical EntryPoint deployments (v0.6 to v0.9). The operation would be validated by code nobody has identified here.',
	EntryPointNotStated: 'The request does not name the EntryPoint, so its version is unknown.',
	AccountCallInterpretedByCode:
		'callData is interpreted by the smart account’s code, which varies by account implementation; it is rendered below only if the ERC-7730 registry describes that account.',
	BadChecksum:
		'{addresses} {n|one:is|other:are} written in mixed case that is not {n|one:its|other:their} EIP-55 checksum: a typo or a hand edit can give this. The address is read as its hex digits; whether it is the one meant is not known.',
	DuplicateKeys:
		'{keys} {n|one:is|other:are} named twice in one object of the typed data’s JSON. Parsers keep one of the two (most the last, as here), so what a page shows and what a wallet signs may differ.',
	HiddenCharacters:
		'Its text holds {points}: characters that are invisible or reverse the direction text is shown in, so what a screen shows can differ from what is signed.',
	NoteParamsSwapped:
		'The signer address and the data are swapped relative to the method’s specification. Wallets accept this order, though the specification puts them the other way round.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 binds the signature to no app, contract or chain: anything that accepts these fields will accept this signature.',
	NoteDomainWithoutChainId:
		'The signature is not bound to one chain and may be replayable on others.',
	NoteLooksLikeHash:
		'The 32 bytes to sign are not readable. If they are a hash, it could be the hash of anything, including a transaction.',
	NoteBlindSigning:
		'eth_sign asks to sign 32 bytes the request cannot show the meaning of. The JSON-RPC specification and geth prepend "\\x19Ethereum Signed Message:\\n32" before signing; some wallets sign the bytes as they are, and a raw hash signed so can be a transaction’s. Which of the two this wallet does is not determined from the request, nor what the bytes authorize.',
	NoteDelegatesAccount:
		'The transaction carries EIP-7702 authorizations: each one the protocol applies sets its signer’s account code to the listed contract, which then controls everything that account holds. Whether each applies is stated with it.',
	AuthorizationNWouldBeSkipped:
		'Authorization {n} would be skipped by the protocol: {why}. No delegation follows from it.',
	AuthorizationWouldBeSkipped:
		'The authorization would be skipped by the protocol: {why}. No delegation follows from it.',
	AuthorizationNUndetermined: 'Authorization {n}: {why}.',
	AuthorizationUndetermined: '{why}.',
	TupleParityNot01: 'its y parity is {parity}, not 0 or 1',
	TupleHighS: 'its s value is in the upper half of the curve order, which EIP-7702 refuses (EIP-2)',
	TupleRsOutOfRange: 'its r or s is zero or not below the curve order',
	TupleParityInvalid: 'its y parity is not 0 or 1',
	TupleNoKey: 'its signature does not recover to any key',
	TupleIncomplete: 'its signature is incomplete (r, s and yParity are all needed)',
	TupleRsTooLong: 'its r or s does not fit in 32 bytes',
	TupleAddressInvalid: 'its address is not an address',
	TupleNoNonce:
		'the request does not state its nonce, which the signature covers: who signed it cannot be recovered',
	TupleNonceTooLarge: 'its nonce does not fit in 64 bits',
	TupleNonceMax: 'its nonce is 2^64 − 1, which EIP-7702 refuses',
	TupleNoChainId:
		'the request does not state its chainId, which the signature covers: who signed it cannot be recovered',
	TupleOtherChain: 'it is signed for chain {signed}, and the transaction is for chain {tx}',
	TupleChainUnnamed: 'it is signed for chain {signed}, and the transaction names no chain',
	AuthorizationDelegateOnEvery: 'delegate to {address} on every chain (chain ID 0)',
	AuthorizationDelegateOnChain: 'delegate to {address} on chain {id}',
	AuthorizationDelegateOnUnstated: 'delegate to {address} on an unstated chain',
	AuthorizationClearOnEvery:
		'clear the account’s delegation (the zero address) on every chain (chain ID 0)',
	AuthorizationClearOnChain: 'clear the account’s delegation (the zero address) on chain {id}',
	AuthorizationClearOnUnstated:
		'clear the account’s delegation (the zero address) on an unstated chain',
	TupleNonceNotCurrent:
		'it is signed for nonce {signed}, and the account’s nonce at block {block} is {current}: {sender|true:the account sends this transaction itself, so the tuple must carry {need}|false:the tuple must carry {need}}',
	SiweAccountNotSigner:
		'The message names {account} as the account signing in, and the request asks {signer} to sign it: the signature would be {signer}’s, over a message that names another account.',
	NoCodeSoNoGrant:
		'At block {block} there is no code at the address called, so the call runs nothing there and grants or moves nothing. Read by the function its data names, it would be: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
