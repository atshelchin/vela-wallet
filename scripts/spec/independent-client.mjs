#!/usr/bin/env node
/**
 * VELA-ACCOUNT-001 independent client.
 *
 * A third-party client for Vela accounts, written from the specification
 * only: the normative rules of VELA-ACCOUNT-001 (prose), its machine-readable
 * half (docs/spec/VELA-ACCOUNT-001/parameters.json, vectors.json), and public
 * standards and contract sources (Safe 1.4.1, safe-modules Safe4337Module
 * 0.3.0 and passkey 0.2.1, ERC-4337 EntryPoint v0.7, WebAuthn); for the relay,
 * VELA-RELAY-API-001 (docs/spec/VELA-RELAY-API-001/openrpc.json, read with
 * ./json-schema.mjs: vectors mode checks the requests relay mode sends). It does not
 * import or read any Vela implementation code. It exists to test the
 * "client independence" principle: anyone can derive a Vela account, build a
 * UserOperation for it, sign it with a passkey, and submit it, with nothing
 * but the specification and a public RPC (and optionally a self-hosted relay).
 *
 * Run from the repository root:
 *
 *   node scripts/spec/independent-client.mjs [vectors]
 *     Offline, no network, a few seconds: recompute every value in vectors.json
 *     from the rules alone and print OK/FAIL per item. Exit 1 on any mismatch.
 *     Suitable for CI. Since spec 112 that includes the m-of-n account (address
 *     with m, m sorted signatures, ERC-6492, the dummy), the account's record
 *     read on Ethereum, key changes (Safe's linked list, prevOwner) and the
 *     update of other networks — each from parameters.json and Safe's own rules.
 *
 *   node scripts/spec/independent-client.mjs anvil
 *     Starts `anvil --fork-url <Ethereum public RPC>` (scripts/chain-rpcs.json
 *     "1"), or uses ANVIL_RPC=http://… if set, then self-bundles through
 *     EntryPoint.handleOps from an anvil account (no relay):
 *       1. a fresh random 2-key account: deploy + send 0.01 ETH, signed by key 0
 *          (the shared signer), with real EntryPoint fees paid by the Safe;
 *       2. its second operation, signed by key 1 (its signer proxy), zero fees
 *          and an in-band fee leg to the bundler;
 *       3. the vectors.json userOperation verbatim, once with each of its two
 *          signatures (state reverted in between).
 *     Writes only to the local anvil fork.
 *
 *   node scripts/spec/independent-client.mjs relay
 *     Submits a fresh account's first operation through a SELF-HOSTED Vela
 *     relay (services/vela-relay): eth_estimateUserOperationGas →
 *     vela_getInBandGasQuote → pimlico_getUserOperationGasPrice →
 *     eth_sendUserOperation (maxFee = 0, one in-band fee leg) →
 *     eth_getUserOperationReceipt.
 *     RELAY_URL (default http://127.0.0.1:4599) and CHAIN_RPC (default
 *     http://127.0.0.1:8545, sent as x-vela-rpc-url and used to fund the Safe
 *     with anvil_setBalance) must point at LOCAL services; the script refuses
 *     anything else. A setup that works (no Vela-operated service involved;
 *     only Binance is read, for the ETH price):
 *       anvil --fork-url <Ethereum RPC> --port 8546 --hardfork osaka
 *       a directory: http://127.0.0.1:8547/chains/eip155-1.json =
 *         {"chainId":1,"rpc":["http://127.0.0.1:8546"],
 *          "nativeCurrency":{"symbol":"ETH","decimals":18},"stables":[]}
 *       Redis + Iggy containers as in services/vela-relay/README.md, then the
 *       relay with VELA_RELAY_CHAIN_DIRECTORY_URL=http://127.0.0.1:8547,
 *       VELA_RELAY_ALLOW_PRIVATE_RPC=true,
 *       VELA_RELAY_EXECUTOR_RPC_URLS={"1":"http://127.0.0.1:8546"},
 *       OPERATOR_SECRET=<random>, VELA_RELAY_LISTEN_ADDR=127.0.0.1:4599, and
 *       its treasury (GET /v1/treasury/1 → address) funded with
 *       anvil_setBalance.
 *
 * No embedded constants: the two CREATE2 creation codes (SafeProxyFactory's
 * proxyCreationCode() and SafeWebAuthnSignerProxy's creation code) are read
 * from parameters.json and checked against their keccak256 values there at
 * start-up.
 */

import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';
import {
	bytesToHex,
	concat,
	createPublicClient,
	createWalletClient,
	decodeAbiParameters,
	decodeEventLog,
	decodeFunctionData,
	decodeFunctionResult,
	encodeAbiParameters,
	encodeFunctionData,
	encodePacked,
	getAddress,
	getContractAddress,
	hashMessage,
	hashTypedData,
	hexToBigInt,
	hexToBytes,
	http,
	keccak256,
	pad,
	parseAbi,
	parseAbiParameters,
	parseEther,
	size,
	toHex
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { validate as validateSchema } from './json-schema.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SPEC_DIR = resolve(ROOT, 'docs/spec/VELA-ACCOUNT-001');
const params = JSON.parse(readFileSync(resolve(SPEC_DIR, 'parameters.json'), 'utf8'));
// VELA-RELAY-API-001: the relay's interface, which relay mode speaks and vectors mode checks the
// requests of (its OpenRPC document, read with the shared schema validator).
const RELAY_API = JSON.parse(readFileSync(resolve(ROOT, 'docs/spec/VELA-RELAY-API-001/openrpc.json'), 'utf8'));

/** A UserOperation on the relay's wire: v0.7's unpacked JSON, numbers as QUANTITY (VELA-RELAY-API-001 §3). */
const relayWire = (op) => ({
	sender: op.sender, nonce: toHex(op.nonce), factory: op.factory, factoryData: op.factoryData, callData: op.callData,
	callGasLimit: toHex(op.callGasLimit), verificationGasLimit: toHex(op.verificationGasLimit),
	preVerificationGas: toHex(op.preVerificationGas), maxFeePerGas: toHex(op.maxFeePerGas),
	maxPriorityFeePerGas: toHex(op.maxPriorityFeePerGas), signature: op.signature
});

/** The problems of `params` as `method`'s params in VELA-RELAY-API-001 ([] when they conform). */
function relayParamsProblems(method, params) {
	const m = RELAY_API.methods.find((x) => x.name === method);
	if (!m) return [`${method} is not a VELA-RELAY-API-001 method`];
	if (params.length > m.params.length) return [`${method}: ${params.length} params, ${m.params.length} declared`];
	return m.params.flatMap((p, i) => i < params.length
		? validateSchema(p.schema, params[i], { root: RELAY_API, path: `${method}.${p.name}` })
		: p.required ? [`${method}: ${p.name} missing`] : []);
}

// ---------------------------------------------------------------------------
// Constants from the specification
// ---------------------------------------------------------------------------

const C = Object.fromEntries(
	Object.entries(params.contracts).map(([name, c]) => [name, getAddress(c.address)])
);
const VERIFIERS = BigInt(params.cryptography.p256Verifiers); // 0x100: the EIP-7951 / RIP-7212 precompile
const N = BigInt(params.cryptography.curveOrderN);
const ZERO = '0x0000000000000000000000000000000000000000';

// The two CREATE2 creation codes, from parameters.json (A.3, A.4): SafeProxyFactory 1.4.1's
// proxyCreationCode(), and SafeWebAuthnSignerProxy 0.2.1's, SafeWebAuthnSignerFactory's runtime code
// bytes [0x675, 0x675 + 0x1b5) (the factory CODECOPYs exactly this range for
// `new SafeWebAuthnSignerProxy{salt: 0}(...)`). Each is checked against its keccak256 there too.
const SAFE_PROXY_CREATION_CODE = params.account.proxyCreationCode;
const SIGNER_PROXY_CREATION_CODE = params.account.signerProxyCreationCode;

if (keccak256(SAFE_PROXY_CREATION_CODE) !== params.account.proxyCreationCodeKeccak)
	throw new Error('parameters.json: proxyCreationCode does not hash to proxyCreationCodeKeccak');
if (keccak256(SIGNER_PROXY_CREATION_CODE) !== params.account.signerProxyCreationCodeKeccak)
	throw new Error('parameters.json: signerProxyCreationCode does not hash to signerProxyCreationCodeKeccak');

const ABI = parseAbi([
	'function setup(address[] _owners, uint256 _threshold, address to, bytes data, address fallbackHandler, address paymentToken, uint256 payment, address paymentReceiver)',
	'function createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce) returns (address)',
	'function enableModules(address[] modules)',
	'function configure((uint256 x, uint256 y, uint176 verifiers) signer)',
	'function createSigner(uint256 x, uint256 y, uint176 verifiers) returns (address)',
	'function getSigner(uint256 x, uint256 y, uint176 verifiers) view returns (address)',
	'function multiSend(bytes transactions)',
	'function executeUserOp(address to, uint256 value, bytes data, uint8 operation)',
	'function getOwners() view returns (address[])',
	'function getThreshold() view returns (uint256)',
	'function getStorageAt(uint256 offset, uint256 length) view returns (bytes)',
	'function getModulesPaginated(address start, uint256 pageSize) view returns (address[] array, address next)',
	'function addOwnerWithThreshold(address owner, uint256 _threshold)',
	'function removeOwner(address prevOwner, address owner, uint256 _threshold)',
	'function swapOwner(address prevOwner, address oldOwner, address newOwner)',
	'function changeThreshold(uint256 _threshold)',
	'event SafeSetup(address indexed initiator, address[] owners, uint256 threshold, address initializer, address fallbackHandler)',
	'function isModuleEnabled(address module) view returns (bool)',
	'function getConfiguration(address account) view returns ((uint256 x, uint256 y, uint176 verifiers) signer)',
	'function getNonce(address sender, uint192 key) view returns (uint256)',
	'function getUserOpHash((address sender, uint256 nonce, bytes initCode, bytes callData, bytes32 accountGasLimits, uint256 preVerificationGas, bytes32 gasFees, bytes paymasterAndData, bytes signature) userOp) view returns (bytes32)',
	'function handleOps((address sender, uint256 nonce, bytes initCode, bytes callData, bytes32 accountGasLimits, uint256 preVerificationGas, bytes32 gasFees, bytes paymasterAndData, bytes signature)[] ops, address beneficiary)',
	'event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)',
	'event AccountDeployed(bytes32 indexed userOpHash, address indexed sender, address factory, address paymaster)',
	'event UserOperationRevertReason(bytes32 indexed userOpHash, address indexed sender, uint256 nonce, bytes revertReason)',
	'error FailedOp(uint256 opIndex, string reason)',
	'error FailedOpWithRevert(uint256 opIndex, string reason, bytes inner)'
]);

// ---------------------------------------------------------------------------
// The specification, as functions
// ---------------------------------------------------------------------------

const lower = (h) => h.toLowerCase();
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');

/** 0x04‖x‖y → { x, y } as 0x-hex 32-byte words. */
function splitKey(pub) {
	const b = hexToBytes(pub);
	if (b.length !== 65 || b[0] !== 4) throw new Error(`not an uncompressed P-256 key: ${pub}`);
	return { x: bytesToHex(b.slice(1, 33)), y: bytesToHex(b.slice(33, 65)) };
}

/** Founding order: key 0 pinned, keys 1..n-1 ascending by x‖y (32-byte big-endian each). */
function foundingOrder(keys) {
	if (keys.length < params.account.minKeys || keys.length > params.account.maxKeys)
		throw new Error(`a Vela account has ${params.account.minKeys}..${params.account.maxKeys} keys`);
	const norm = keys.map((k) => lower(k));
	if (new Set(norm).size !== norm.length) throw new Error('duplicate key');
	const [k0, ...rest] = norm;
	// Same-length lowercase hex of 0x04‖x‖y: string order is x‖y byte order.
	rest.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
	return [k0, ...rest];
}

const saltNonce = (order) =>
	keccak256(concat(order.flatMap((k) => { const { x, y } = splitKey(k); return [x, y]; })));

/** Packed MultiSend: operation(1) ‖ to(20) ‖ value(32) ‖ dataLen(32) ‖ data, per transaction. */
const packMultiSend = (txs) =>
	concat(txs.map((t) => encodePacked(
		['uint8', 'address', 'uint256', 'uint256', 'bytes'],
		[t.operation, t.to, t.value ?? 0n, BigInt(size(t.data ?? '0x')), t.data ?? '0x']
	)));
const multiSendCall = (txs) => encodeFunctionData({ abi: ABI, functionName: 'multiSend', args: [packMultiSend(txs)] });

/** factory.getSigner(x, y, 0x100), computed offline. */
function signerProxy(pub) {
	const { x, y } = splitKey(pub);
	const initCodeHash = keccak256(concat([
		SIGNER_PROXY_CREATION_CODE,
		encodeAbiParameters(parseAbiParameters('address, uint256, uint256, uint256'),
			[C.SafeWebAuthnSignerSingleton, hexToBigInt(x), hexToBigInt(y), VERIFIERS])
	]));
	return getContractAddress({
		opcode: 'CREATE2', from: C.SafeWebAuthnSignerFactory,
		salt: params.account.signerProxySalt, bytecodeHash: initCodeHash
	});
}

function setupData(order, m = 1) {
	const [k0, ...extra] = order;
	const { x: x0, y: y0 } = splitKey(k0);
	const txs = [
		{ operation: 1, to: C.SafeModuleSetup,
			data: encodeFunctionData({ abi: ABI, functionName: 'enableModules', args: [[C.Safe4337Module]] }) },
		{ operation: 1, to: C.SafeWebAuthnSharedSigner,
			data: encodeFunctionData({ abi: ABI, functionName: 'configure',
				args: [{ x: hexToBigInt(x0), y: hexToBigInt(y0), verifiers: VERIFIERS }] }) },
		...extra.map((k) => {
			const { x, y } = splitKey(k);
			return { operation: 0, to: C.SafeWebAuthnSignerFactory,
				data: encodeFunctionData({ abi: ABI, functionName: 'createSigner',
					args: [hexToBigInt(x), hexToBigInt(y), VERIFIERS] }) };
		})
	];
	return encodeFunctionData({
		abi: ABI, functionName: 'setup',
		args: [[C.SafeWebAuthnSharedSigner, ...extra.map(signerProxy)], BigInt(m), C.MultiSend, multiSendCall(txs),
			C.Safe4337Module, ZERO, 0n, ZERO]
	});
}

const PROXY_INIT_CODE_HASH = keccak256(concat([
	SAFE_PROXY_CREATION_CODE, encodeAbiParameters(parseAbiParameters('address'), [C.SafeL2])
]));

/** Everything about an account, from its keys (key 0 first) and its threshold m (A.3, A.5). */
function deriveAccount(keys, m = 1) {
	const order = foundingOrder(keys);
	const t = params.account.threshold;
	if (!(m >= t.min && m <= order.length && m <= t.max)) throw new Error(`threshold ${m} of ${order.length}: 1 <= m <= n <= 7`);
	const nonce = saltNonce(order);
	const setup = setupData(order, m);
	const create2Salt = keccak256(concat([keccak256(setup), nonce]));
	const address = getContractAddress({
		opcode: 'CREATE2', from: C.SafeProxyFactory, salt: create2Salt, bytecodeHash: PROXY_INIT_CODE_HASH
	});
	const factoryData = encodeFunctionData({
		abi: ABI, functionName: 'createProxyWithNonce', args: [C.SafeL2, setup, hexToBigInt(nonce)]
	});
	return {
		order, saltNonce: nonce, setupData: setup, setupDataKeccak: keccak256(setup), create2Salt, address,
		factory: C.SafeProxyFactory, factoryData, initCode: concat([C.SafeProxyFactory, factoryData]),
		extraOwners: order.slice(1).map((k) => ({ publicKey: k, signerProxy: signerProxy(k) })),
		verifierOf: (pub) => (lower(pub) === order[0] ? C.SafeWebAuthnSharedSigner : signerProxy(pub))
	};
}

/** callData: one call → executeUserOp(to, value, data, 0); several → MultiSend batch, DELEGATECALL. */
function callData(calls) {
	if (calls.length === 1) {
		const [c] = calls;
		return encodeFunctionData({ abi: ABI, functionName: 'executeUserOp', args: [c.to, c.value ?? 0n, c.data ?? '0x', 0] });
	}
	return encodeFunctionData({
		abi: ABI, functionName: 'executeUserOp',
		args: [C.MultiSend, 0n, multiSendCall(calls.map((c) => ({ ...c, operation: 0 }))), 1]
	});
}

/** EIP-712 type list from a type string such as params.userOperation.safeOpType. */
function typeFields(typeString) {
	const inner = typeString.slice(typeString.indexOf('(') + 1, -1);
	return inner.split(',').map((f) => { const [type, name] = f.trim().split(/\s+/); return { name, type }; });
}

function safeOpHash(op, chainId) {
	const initCode = op.factory ? concat([op.factory, op.factoryData]) : '0x';
	return hashTypedData({
		domain: { chainId, verifyingContract: C[params.userOperation.domainVerifyingContract] },
		types: { SafeOp: typeFields(params.userOperation.safeOpType) },
		primaryType: 'SafeOp',
		message: {
			safe: op.sender, nonce: op.nonce, initCode, callData: op.callData,
			verificationGasLimit: op.verificationGasLimit, callGasLimit: op.callGasLimit,
			preVerificationGas: op.preVerificationGas, maxPriorityFeePerGas: op.maxPriorityFeePerGas,
			maxFeePerGas: op.maxFeePerGas, paymasterAndData: op.paymasterAndData ?? '0x',
			validAfter: op.validAfter, validUntil: op.validUntil, entryPoint: C.EntryPoint
		}
	});
}

/** ERC-4337 v0.7 PackedUserOperation. */
function packOp(op) {
	return {
		sender: op.sender, nonce: op.nonce,
		initCode: op.factory ? concat([op.factory, op.factoryData]) : '0x',
		callData: op.callData,
		accountGasLimits: concat([pad(toHex(op.verificationGasLimit), { size: 16 }), pad(toHex(op.callGasLimit), { size: 16 })]),
		preVerificationGas: op.preVerificationGas,
		gasFees: concat([pad(toHex(op.maxPriorityFeePerGas), { size: 16 }), pad(toHex(op.maxFeePerGas), { size: 16 })]),
		paymasterAndData: op.paymasterAndData ?? '0x',
		signature: op.signature ?? '0x'
	};
}

/** EntryPoint v0.7 getUserOpHash, offline. */
function userOpHash(op, chainId) {
	const p = packOp(op);
	const inner = keccak256(encodeAbiParameters(
		parseAbiParameters('address, uint256, bytes32, bytes32, bytes32, uint256, bytes32, bytes32'),
		[p.sender, p.nonce, keccak256(p.initCode), keccak256(p.callData), p.accountGasLimits,
			p.preVerificationGas, p.gasFees, keccak256(p.paymasterAndData)]
	));
	return keccak256(encodeAbiParameters(parseAbiParameters('bytes32, address, uint256'), [inner, C.EntryPoint, BigInt(chainId)]));
}

/** A software WebAuthn assertion (what a passkey returns for navigator.credentials.get). */
function webauthnAssert(privateKey, challenge, {
	// The legacy vectors' rpId (getvela.app); new passkeys are params.webauthn.rpId (spec 114).
	rpId = params.webauthn.legacyRpIds[0], flags = 0x05, signCount = 0,
	clientDataFields = '"origin":"https://getvela.app","crossOrigin":false'
} = {}) {
	const authenticatorData = concat([bytesToHex(sha256(new TextEncoder().encode(rpId))),
		toHex(flags, { size: 1 }), toHex(signCount, { size: 4 })]);
	const challengeBase64url = b64url(hexToBytes(challenge));
	const clientDataJSON = `${params.webauthn.clientDataGetPrefix}${challengeBase64url}",${clientDataFields}}`;
	const signedMessage = bytesToHex(sha256(concat([
		hexToBytes(authenticatorData), sha256(new TextEncoder().encode(clientDataJSON))
	])));
	// The authenticator signs sha256(authData ‖ sha256(clientDataJSON)): ECDSA over that 32-byte
	// digest (no second hash), RFC 6979 nonces, either s; low-s is applied after.
	const der = p256.sign(hexToBytes(signedMessage), hexToBytes(privateKey), { prehash: false, lowS: false, format: 'der' });
	const sig = p256.Signature.fromBytes(der, 'der');
	const s = sig.s > N / 2n ? N - sig.s : sig.s;
	return { authenticatorData, challengeBase64url, clientDataJSON, clientDataFields, signedMessage,
		signatureDer: bytesToHex(der), r: pad(toHex(sig.r)), s: pad(toHex(s)) };
}

/** clientDataFields from a full clientDataJSON (what a real browser returns). */
function clientDataFieldsOf(clientDataJSON, challengeBase64url) {
	const head = `${params.webauthn.clientDataGetPrefix}${challengeBase64url}",`;
	if (!clientDataJSON.startsWith(head) || !clientDataJSON.endsWith('}')) throw new Error('clientDataJSON not in the required form');
	return clientDataJSON.slice(head.length, -1);
}

/** Safe contract signature (v = 0) carrying a WebAuthn assertion for `verifier`. */
function contractSignature(verifier, a) {
	const data = encodeAbiParameters(parseAbiParameters('bytes, string, uint256, uint256'),
		[a.authenticatorData, a.clientDataFields, hexToBigInt(a.r), hexToBigInt(a.s)]);
	return concat([pad(verifier), pad(toHex(65)), '0x00', pad(toHex(size(data))), data]);
}

/** m contract signatures (A.7): static parts sorted by verifier ascending, each s = the offset of
 *  its dynamic part, then the dynamic parts in that order. `parts`: [{ verifier, a }]. */
function contractSignatures(parts) {
	const sorted = [...parts].sort((p, q) => (hexToBigInt(p.verifier) < hexToBigInt(q.verifier) ? -1 : 1));
	const datas = sorted.map((p) => encodeAbiParameters(parseAbiParameters('bytes, string, uint256, uint256'),
		[p.a.authenticatorData, p.a.clientDataFields, hexToBigInt(p.a.r), hexToBigInt(p.a.s)]));
	let offset = 65 * sorted.length;
	const statics = [], dynamics = [];
	sorted.forEach((p, i) => {
		statics.push(pad(p.verifier), pad(toHex(offset)), '0x00');
		dynamics.push(pad(toHex(size(datas[i]))), datas[i]);
		offset += 32 + size(datas[i]);
	});
	return concat([...statics, ...dynamics]);
}

const userOpSignature = (validAfter, validUntil, contractSig) =>
	concat([pad(toHex(validAfter), { size: 6 }), pad(toHex(validUntil), { size: 6 }), contractSig]);

function safeMessageHash(safe, chainId, originalHash) {
	return hashTypedData({
		domain: { chainId, verifyingContract: safe },
		types: { SafeMessage: typeFields(params.userOperation.safeMessageType) },
		primaryType: 'SafeMessage',
		message: { message: encodeAbiParameters(parseAbiParameters('bytes32'), [originalHash]) }
	});
}

/** Sign a UserOperation with one key of the account: returns op.signature. */
function signOp(op, chainId, account, privateKey, opts) {
	const pub = bytesToHex(p256.getPublicKey(hexToBytes(privateKey), false));
	const a = webauthnAssert(privateKey, safeOpHash(op, chainId), opts);
	return userOpSignature(op.validAfter, op.validUntil, contractSignature(account.verifierOf(pub), a));
}

const newKey = () => {
	const sk = p256.utils.randomSecretKey();
	return { privateKey: bytesToHex(sk), publicKey: bytesToHex(p256.getPublicKey(sk, false)) };
};

/** A minimal CBOR reader (maps, arrays, byte and text strings, integers): enough for an attestation. */
function cborRead(bytes, at = 0) {
	const head = bytes[at], major = head >> 5, info = head & 31;
	let pos = at + 1, n = info;
	if (info === 24) n = bytes[pos++];
	else if (info === 25) { n = (bytes[pos] << 8) | bytes[pos + 1]; pos += 2; }
	else if (info > 25) throw new Error(`CBOR: length form ${info} not needed here`);
	if (major === 0) return { value: n, end: pos };
	if (major === 1) return { value: -1 - n, end: pos };
	if (major === 2) return { value: bytes.slice(pos, pos + n), end: pos + n };
	if (major === 3) return { value: new TextDecoder().decode(bytes.slice(pos, pos + n)), end: pos + n };
	if (major === 4) { const a = []; for (let i = 0; i < n; i++) { const r = cborRead(bytes, pos); a.push(r.value); pos = r.end; } return { value: a, end: pos }; }
	if (major === 5) { const m = new Map(); for (let i = 0; i < n; i++) { const k = cborRead(bytes, pos); const x = cborRead(bytes, k.end); m.set(k.value, x.value); pos = x.end; } return { value: m, end: pos }; }
	throw new Error(`CBOR: major type ${major} not needed here`);
}

const utf8 = (text) => new TextEncoder().encode(text);
const sha256Hex = (bytes) => bytesToHex(sha256(bytes));
const decHex = (h) => new TextDecoder().decode(hexToBytes(h));

/** A.13's checks of an answer (SIGNTHIS-PROTOCOL-001 §4.3), with the account's key for a `get`. */
function answerProblems(answerText, { requestText, method, rpId, endpoint, challenge, key, credentialId }) {
	const a = JSON.parse(answerText);
	const out = [];
	const req = JSON.parse(requestText);
	if (a.v !== 1 || a.id !== req.id) out.push('id');
	if (a.requestHash !== sha256Hex(utf8(requestText))) out.push('requestHash');
	if (!a.result) out.push('result');
	if (!params.services.signThisWebVersions.includes(a.signer.version)) out.push('signer.version');
	if (a.signer.rpId !== rpId) out.push('signer.rpId');
	const part = method === 'create' ? a.result.credential : a.result.assertion;
	const client = JSON.parse(decHex(part.clientDataJSON));
	if (client.type !== (method === 'create' ? 'webauthn.create' : 'webauthn.get')) out.push('type');
	if (client.challenge !== b64url(hexToBytes(challenge))) out.push('challenge');
	if (client.origin !== endpoint) out.push('origin');
	const authData = method === 'create'
		? cborRead(hexToBytes(part.attestationObject)).value.get('authData')
		: hexToBytes(part.authenticatorData);
	if (bytesToHex(authData.slice(0, 32)) !== sha256Hex(utf8(rpId))) out.push('rpIdHash');
	if (!(authData[32] & 0x04)) out.push('UV');
	// Rule 8: the assertion is by one of the account's credentials (and rule 7 verifies under its key).
	if (method === 'get' && lower(part.credentialId) !== lower(credentialId)) out.push('credentialId');
	if (method === 'get') {
		const message = sha256(hexToBytes(concat([bytesToHex(authData), bytesToHex(sha256(hexToBytes(part.clientDataJSON)))])));
		if (!p256.verify(hexToBytes(part.signature), message, hexToBytes(key), { prehash: false, lowS: false, format: 'der' })) out.push('signature');
	}
	return out;
}

function runWalkthrough(w, outer, label = 'walkthrough') {
	const check = (name, a, b) => outer(name.replace(/^walkthrough/, label), a, b);
	const { rpId, endpoint, version } = w;
	const launch = `${endpoint}/b/${version.slice(2)}/sign.html`;
	check('walkthrough: the version opened is pinned', params.services.signThisWebVersions.includes(version), true);
	if (params.webauthn.legacyRpIds.includes(rpId)) {
		// Spec 114: the legacy walkthrough is history — made on a SIGNTHIS-PROTOCOL-001 page, which
		// signed for a parent domain. Today a getvela.app key signs in the extension only.
		check('walkthrough: (legacy, 001) the endpoint is under the rpId', new URL(endpoint).hostname.endsWith(`.${rpId}`), true);
	} else {
		// SIGNTHIS-PROTOCOL-002 §4.1: an endpoint serves the rpId that is its host name.
		check('walkthrough: the endpoint serves the rpId (its host name)', new URL(endpoint).hostname, rpId);
		check('walkthrough: the new rpId is parameters.json webauthn.rpId', rpId, params.webauthn.rpId);
	}

	// Step: create.
	const c = w.create;
	const creq = JSON.parse(c.signThisRequest);
	check('walkthrough create: expect = UTF-8 of the text challenge', creq.params.expect, bytesToHex(utf8(creq.params.challenge.text)));
	check('walkthrough create: requestHash', sha256Hex(utf8(c.signThisRequest)), c.requestHash);
	check('walkthrough create: the link', `${launch}#r=${b64url(utf8(c.signThisRequest))}`, c.signThisUrl);
	check('walkthrough create: the answer passes §4.3', answerProblems(c.answer, { requestText: c.signThisRequest, method: 'create', rpId, endpoint,
		challenge: creq.params.expect }), []);
	const cred = JSON.parse(c.answer).result.credential;
	const authData = cborRead(hexToBytes(cred.attestationObject)).value.get('authData');
	const idLen = (authData[53] << 8) | authData[54];
	check('walkthrough create: AT flag', (authData[32] & 0x40) !== 0, true);
	check('walkthrough create: credential id (attested = returned)', bytesToHex(authData.slice(55, 55 + idLen)), cred.id);
	const cose = cborRead(authData, 55 + idLen).value;
	check('walkthrough create: COSE key is EC2 P-256 ES256', [cose.get(1), cose.get(3), cose.get(-1)], [2, -7, 1]);
	const publicKey = bytesToHex(new Uint8Array([4, ...cose.get(-2), ...cose.get(-3)]));
	check('walkthrough create: public key (from the COSE key)', publicKey, c.publicKey);
	check('walkthrough create: publicKey (SPKI) = fixed prefix ‖ the same point', cred.publicKey,
		`0x3059301306072a8648ce3d020106082a8648ce3d030107034200${publicKey.slice(2)}`);
	// A.13.2: the page's fingerprint of a `text` challenge is the first 4 bytes of its SHA-256.
	check('walkthrough create: fingerprint = SHA-256(text challenge)[0..4]', bytesToHex(sha256(utf8(creq.params.challenge.text)).slice(0, 4)), c.fingerprint);
	const acct = deriveAccount([publicKey]);
	check('walkthrough create: the address (A.5, one key)', acct.address, w.account.address);
	check('walkthrough create: factoryData', acct.factoryData, w.account.factoryData);

	// Steps: the operations. In-band callData is always the MultiSend batch (VELA-RELAY-API-001 §4.1).
	const inBand = (calls) => encodeFunctionData({ abi: ABI, functionName: 'executeUserOp',
		args: [C.MultiSend, 0n, multiSendCall(calls.map((x) => ({ ...x, operation: 0 }))), 1] });
	const dummyFields = `"origin":"${endpoint}","crossOrigin":false`;
	for (const o of w.operations) {
		const L = `walkthrough chain ${o.chainId}`;
		const reqText = o.signThisRequest, req = JSON.parse(reqText);
		const inner = o.calls.slice(0, -1).map((x) => ({ to: getAddress(x.to), value: BigInt(x.value), data: x.data }));
		const feeLeg = o.calls.at(-1);
		const native = o.fee.asset === 'native';
		const transfer = (to, amount) => encodeFunctionData({ abi: parseAbi(['function transfer(address,uint256)']), functionName: 'transfer', args: [to, amount] });
		const leg = (to, amount) => native ? { to: getAddress(to), value: amount, data: '0x' } : { to: getAddress(o.fee.asset), value: 0n, data: transfer(to, amount) };
		// The draft for the estimate: a 1-unit placeholder leg to the account itself; a dummy signature.
		const draft = o.estimateRequest.params[0];
		check(`${L}: estimate draft callData (calls + placeholder leg)`, inBand([...inner, leg(acct.address, 1n)]), draft.callData);
		const dummy = userOpSignature(0, 0, contractSignature(C.SafeWebAuthnSharedSigner, {
			authenticatorData: concat([sha256Hex(utf8(rpId)), '0x05', '0x00000000']), clientDataFields: dummyFields, r: pad('0x1'), s: pad('0x1') }));
		check(`${L}: estimate draft signature (dummy of the real length)`, dummy, draft.signature);
		const relayProblems = relayParamsProblems('eth_estimateUserOperationGas', o.estimateRequest.params);
		check(`${L}: estimate request conforms to VELA-RELAY-API-001`, relayProblems, []);
		// The limits signed and the fee.
		const e = o.estimate, deployed = false;
		const vgl = !deployed && !e.settlementGas ? (hexToBigInt(e.verificationGasLimit) > 2_000_000n ? hexToBigInt(e.verificationGasLimit) : 2_000_000n) : hexToBigInt(e.verificationGasLimit);
		const cgl = hexToBigInt(e.callGasLimit) > 100_000n ? hexToBigInt(e.callGasLimit) : 100_000n;
		const pvg = hexToBigInt(e.preVerificationGas);
		check(`${L}: limits (A.13 rule)`, [vgl, cgl, pvg].map(String), [o.limits.verificationGasLimit, o.limits.callGasLimit, o.limits.preVerificationGas]);
		const nativeRow = o.quote.find((r) => r.asset === 'native');
		const max = (a, b) => (a > b ? a : b);
		let feeNative = e.settlementGas
			? hexToBigInt(e.settlementGas) * hexToBigInt(o.gasPriceStandard.inBandFeePerGas)
			: 3n * (vgl + cgl + pvg) * max(hexToBigInt(o.ownGasPrice), hexToBigInt(o.gasPriceStandard.networkFeePerGas));
		let fee;
		if (native) fee = max(feeNative, hexToBigInt(nativeRow.minimumAmount));
		else {
			const row = o.quote.find((r) => lower(r.feeToken ?? '') === lower(o.fee.asset));
			const [whole, frac = ''] = nativeRow.usdPrice.split('.');
			const priceE8 = BigInt(whole) * 10n ** 8n + BigInt((frac + '00000000').slice(0, 8));
			const den = 10n ** 8n * 10n ** BigInt(18 - row.decimals);
			fee = max((feeNative * priceE8 + den - 1n) / den, hexToBigInt(row.minimumAmount));
		}
		check(`${L}: fee (A.13 rule)`, String(fee), o.fee.amount);
		check(`${L}: no relay figure above 3 × own gas price`, hexToBigInt(o.gasPriceStandard.networkFeePerGas) <= 3n * hexToBigInt(o.ownGasPrice), true);
		const calls = [...inner, leg(o.fee.recipient, fee)];
		const cd = inBand(calls);
		check(`${L}: callData (MultiSend batch, the fee leg last)`, cd, o.callData);
		const op = { sender: acct.address, nonce: 0n, factory: acct.factory, factoryData: acct.factoryData, callData: cd,
			verificationGasLimit: vgl, callGasLimit: cgl, preVerificationGas: pvg, maxPriorityFeePerGas: 0n, maxFeePerGas: 0n,
			paymasterAndData: '0x', validAfter: o.validAfter, validUntil: o.validUntil };
		const h = safeOpHash(op, o.chainId);
		check(`${L}: SafeOp hash`, h, o.safeOpHash);
		// The SignThis request: the SafeOp as EIP-712 data, every value a literal; expect = the hash.
		const m = req.params.challenge.message;
		check(`${L}: request recipe = the SafeOp`, [req.params.challenge.op, req.params.challenge.primaryType, req.params.challenge.domain.chainId,
			lower(req.params.challenge.domain.verifyingContract), lower(m.safe), m.nonce, m.initCode, m.callData, m.verificationGasLimit, m.callGasLimit,
			m.preVerificationGas, m.maxPriorityFeePerGas, m.maxFeePerGas, m.paymasterAndData, m.validAfter, m.validUntil, lower(m.entryPoint)],
			['eip712', 'SafeOp', o.chainId, lower(C.Safe4337Module), lower(acct.address), '0', lower(acct.initCode), lower(cd), String(vgl), String(cgl),
				String(pvg), '0', '0', '0x', String(o.validAfter), String(o.validUntil), lower(C.EntryPoint)]);
		check(`${L}: request types = SafeOp's type string`, req.params.challenge.types.SafeOp, typeFields(params.userOperation.safeOpType));
		check(`${L}: request expect`, req.params.expect, h);
		check(`${L}: fingerprint = SafeOp hash[0..4] (an eip712 challenge)`, h.slice(0, 10), o.fingerprint);
		check(`${L}: requestHash`, sha256Hex(utf8(reqText)), o.requestHash);
		check(`${L}: the link`, `${launch}#r=${b64url(utf8(reqText))}`, o.signThisUrl);
		check(`${L}: the link is under 8 KB (CHANNELS §1)`, o.signThisUrl.length < 8192, true);
		check(`${L}: the answer passes §4.3`, answerProblems(o.answer, { requestText: reqText, method: 'get', rpId, endpoint, challenge: h, key: publicKey, credentialId: cred.id }), []);
		// The signature.
		const as = JSON.parse(o.answer).result.assertion;
		const client = decHex(as.clientDataJSON);
		const fields = clientDataFieldsOf(client, b64url(hexToBytes(h)));
		const sig = p256.Signature.fromBytes(hexToBytes(as.signature), 'der');
		const sLow = sig.s > N / 2n ? N - sig.s : sig.s;
		check(`${L}: clientDataFields`, fields, o.signature.clientDataFields);
		check(`${L}: r, s (low-s)`, [pad(toHex(sig.r)), pad(toHex(sLow))], [o.signature.r, o.signature.s]);
		const cs = contractSignature(C.SafeWebAuthnSharedSigner, { authenticatorData: as.authenticatorData, clientDataFields: fields, r: pad(toHex(sig.r)), s: pad(toHex(sLow)) });
		check(`${L}: contractSignature`, cs, o.signature.contractSignature);
		const us = userOpSignature(o.validAfter, o.validUntil, cs);
		check(`${L}: userOp.signature`, us, o.signature.userOpSignature);
		const signed = { ...op, signature: us };
		check(`${L}: eth_sendUserOperation body`, JSON.stringify(o.sendRequest.params[0], Object.keys(o.sendRequest.params[0]).sort()).toLowerCase(),
			JSON.stringify(relayWire(signed), Object.keys(o.sendRequest.params[0]).sort()).toLowerCase());
		check(`${L}: eth_sendUserOperation conforms`, relayParamsProblems('eth_sendUserOperation', o.sendRequest.params), []);
		check(`${L}: userOpHash`, userOpHash(op, o.chainId), o.userOpHash);
		check(`${L}: receipt request conforms`, relayParamsProblems('eth_getUserOperationReceipt', o.receiptRequest.params), []);
		check(`${L}: UserOperationEvent topics`, o.eventTopics, [params.userOperation.userOperationEventTopic, userOpHash(op, o.chainId), pad(lower(acct.address))]);
		if (o.confirm) {
			// A.13.9 step 3: the deploying operation read through the agent's own RPC — one eth_getLogs
			// for the EntryPoint's AccountDeployed and UserOperationEvent by the computed userOpHash and
			// the account; both in one transaction, whose hash is the one the record keeps.
			const uoh = userOpHash(op, o.chainId);
			const UOE = params.userOperation.userOperationEventTopic;
			const AD = keccak256(utf8('AccountDeployed(bytes32,address,address,address)'));
			check('parameters.json accountDeployedTopic = keccak256("AccountDeployed(bytes32,address,address,address)")', params.userOperation.accountDeployedTopic, AD);
			const f = o.confirm.request.params[0];
			check(`${L}: confirm = eth_getLogs(EntryPoint, [[AccountDeployed, UserOperationEvent], userOpHash, account], the block)`,
				[o.confirm.request.method, lower(f.address), f.topics[0].map(lower).sort(), lower(f.topics[1]), lower(f.topics[2]), f.fromBlock === f.toBlock],
				['eth_getLogs', lower(C.EntryPoint), [AD, UOE].sort(), uoh, pad(lower(acct.address)), true]);
			const logs = o.confirm.result.filter((l) => lower(l.address) === lower(C.EntryPoint));
			const ad = logs.map((l) => { try { return { l, e: decodeEventLog({ abi: ABI, ...l }) }; } catch { return null; } }).filter(Boolean);
			const dep = ad.find((x) => x.e.eventName === 'AccountDeployed');
			const ev = ad.find((x) => x.e.eventName === 'UserOperationEvent');
			check(`${L}: confirm AccountDeployed(userOpHash, account, SafeProxyFactory)`,
				[dep?.e.args.userOpHash, lower(dep?.e.args.sender ?? ''), lower(dep?.e.args.factory ?? '')], [uoh, lower(acct.address), lower(C.SafeProxyFactory)]);
			check(`${L}: confirm UserOperationEvent(userOpHash, account) success`,
				[ev?.e.args.userOpHash, lower(ev?.e.args.sender ?? ''), ev?.e.args.success], [uoh, lower(acct.address), true]);
			check(`${L}: confirm both events in one transaction, in the block asked`,
				[dep?.l.transactionHash, dep?.l.blockNumber, ev?.l.blockNumber], [ev?.l.transactionHash, f.fromBlock, f.fromBlock]);
			check(`${L}: confirm transactionHash = the logs'`, o.confirm.transactionHash, ev?.l.transactionHash);
			check(`walkthrough record: savedOnEthereum.transactionHash = the deploying transaction from the agent's own eth_getLogs`,
				[w.record.savedOnEthereum.userOpHash, w.record.savedOnEthereum.transactionHash], [uoh, ev?.l.transactionHash]);
		}
		if (o.reads.ethereumGetConfiguration) {
			// The record read on Ethereum: owners = [the shared signer]; its configuration = the key; they derive the address.
			const owners = decodeFunctionResult({ abi: ABI, functionName: 'getOwners', data: o.reads.ethereumGetOwners.result });
			check(`${L}: Ethereum getOwners() = [SafeWebAuthnSharedSigner]`, owners.map(lower), [lower(C.SafeWebAuthnSharedSigner)]);
			const cfg = decodeFunctionResult({ abi: ABI, functionName: 'getConfiguration', data: o.reads.ethereumGetConfiguration.result });
			const readKey = concat(['0x04', pad(toHex(cfg.x)), pad(toHex(cfg.y))]);
			check(`${L}: Ethereum getConfiguration(account) = (x, y, 0x100)`, [readKey, String(cfg.verifiers)], [publicKey, String(VERIFIERS)]);
			check(`${L}: the key read on Ethereum derives the address`, deriveAccount([readKey]).address, w.account.address);
		}
	}

	// A.13.11: a message — personal_sign of a text, the account's SafeMessage on the chain named.
	const m = w.message, mreq = JSON.parse(m.signThisRequest);
	const original = hashMessage(m.text);
	check('walkthrough message: originalHash = EIP-191 hash of the text', original, m.originalHash);
	const smh = safeMessageHash(acct.address, m.chainId, original);
	check('walkthrough message: SafeMessage hash (domain: the chain, the account)', smh, m.safeMessageHash);
	const ch = mreq.params.challenge;
	check('walkthrough message: request recipe = SafeMessage(abi(bytes32 eip191(text)))',
		[ch.op, ch.primaryType, ch.domain.chainId, lower(ch.domain.verifyingContract), JSON.stringify(ch.types.SafeMessage),
			ch.message.message.op, ch.message.message.items[0].type, ch.message.message.items[0].value.op, ch.message.message.items[0].value.message],
		['eip712', 'SafeMessage', m.chainId, lower(acct.address), JSON.stringify(typeFields(params.userOperation.safeMessageType)),
			'abi', 'bytes32', 'eip191', bytesToHex(utf8(m.text))]);
	check('walkthrough message: request expect', mreq.params.expect, smh);
	check('walkthrough message: fingerprint = SafeMessage hash[0..4] (an eip712 challenge)', smh.slice(0, 10), m.fingerprint);
	check('walkthrough message: requestHash', sha256Hex(utf8(m.signThisRequest)), m.requestHash);
	check('walkthrough message: the link', `${launch}#r=${b64url(utf8(m.signThisRequest))}`, m.signThisUrl);
	check('walkthrough message: the answer passes §4.3', answerProblems(m.answer, { requestText: m.signThisRequest, method: 'get', rpId, endpoint,
		challenge: smh, key: publicKey, credentialId: cred.id }), []);
	const mas = JSON.parse(m.answer).result.assertion;
	const mfields = clientDataFieldsOf(decHex(mas.clientDataJSON), b64url(hexToBytes(smh)));
	const msig = p256.Signature.fromBytes(hexToBytes(mas.signature), 'der');
	const msLow = msig.s > N / 2n ? N - msig.s : msig.s;
	const mcs = contractSignature(C.SafeWebAuthnSharedSigner, { authenticatorData: mas.authenticatorData, clientDataFields: mfields, r: pad(toHex(msig.r)), s: pad(toHex(msLow)) });
	check('walkthrough message: EIP-1271 signature (the contract signature, no validity prefix)', mcs, m.signature.contractSignature);
	const MAGIC = `0x${'6492'.repeat(16)}`;
	const env = concat([encodeAbiParameters(parseAbiParameters('address, bytes, bytes'), [acct.factory, acct.factoryData, mcs]), MAGIC]);
	check('walkthrough message: ERC-6492 envelope = abi.encode(factory, factoryData, signature) ‖ 0x6492…', env, m.signature.erc6492Signature);
	const isValid = concat([params.selectors['isValidSignature(bytes32,bytes)'], encodeAbiParameters(parseAbiParameters('bytes32, bytes'), [original, mcs])]);
	check('walkthrough message: isValidSignature(originalHash, signature) call', [lower(m.isValidSignature.params[0].to), lower(m.isValidSignature.params[0].data)],
		[lower(acct.address), lower(isValid)]);
	check('walkthrough message: isValidSignature answers the EIP-1271 magic value', m.isValidSignature.result.slice(0, 10), params.selectors['isValidSignature(bytes32,bytes)']);

	// A.13: the account record, and the one read that re-checks "saved".
	if (!w.record) return;
	const r = w.record;
	check('walkthrough record: the keys derive the address', deriveAccount(r.keys.filter((k) => k.key0).concat(r.keys.filter((k) => !k.key0)).map((k) => k.publicKey)).address, r.address);
	check('walkthrough record: saltNonce', acct.saltNonce, r.saltNonce);
	check('walkthrough record: the credential and rpId are the creation\'s', [r.keys[0].credentialId, r.rpId, r.signThisEndpoint], [cred.id, rpId, endpoint]);
	check('walkthrough record: "saved" = eth_getCode on chain 1 hashes to the SafeProxy runtime', [r.checkSaved.chainId, r.checkSaved.method, r.checkSaved.codeKeccak256],
		[1, 'eth_getCode', params.account.proxyRuntimeCodeKeccak]);
	check('walkthrough record: saved by the Ethereum operation', r.savedOnEthereum.userOpHash, w.operations.find((o) => o.chainId === 1).userOpHash);
	check('walkthrough record: the endpoints in use, the creation one first, each able to serve the rpId',
		[r.signThisEndpoints[0], r.signThisEndpoints.every((o) => { const h = new URL(o).hostname; return h === r.rpId || h.endsWith(`.${r.rpId}`); })],
		[r.signThisEndpoint, true]);
	// A.13.6: the token the person sends is the built-in table's (parameters.json tokens.list).
	const usdcBase = params.tokens.list.find((t) => t.chainId === 8453 && t.symbol === 'USDC');
	const baseOp = w.operations.find((o) => o.chainId === 8453);
	check('walkthrough: the USDC sent on Base is parameters.json tokens.list\'s, 6 decimals',
		[lower(baseOp.calls[0].to), usdcBase.decimals], [usdcBase.address, 6]);
}

/**
 * A.9 item 1, A.10, A.13.10 step 2 over recorded chain-1 answers (`reads`: method, params,
 * result): the account's record. Code; getOwners(), getThreshold(); the singleton, guard and
 * fallback-handler slots and the modules MUST be Vela's setup; key 0 from the shared signer's
 * getConfiguration(account), verifiers 0x100; each further owner's getConfiguration(): a signer
 * proxy when its key under 0x100 makes its address, else an owner Vela can't sign with. The founding
 * set: key 0 and a subset of the current proxies' keys with some m that derive the address, else the
 * SafeSetup log at the deployment block, its owners resolved and its threshold, which MUST derive it.
 * Returns the core's shape: { type: 'record', record } or { type: 'refused', reason }.
 */
function walkRecord(address, reads, block) {
	const call = (to, data) => reads.find((r) => r.method === 'eth_call' && lower(r.params[0].to) === lower(to) && lower(r.params[0].data) === lower(data))?.result;
	const self = (fn, args) => call(address, encodeFunctionData({ abi: ABI, functionName: fn, args }));
	const code = reads.find((r) => r.method === 'eth_getCode' && lower(r.params[0]) === lower(address))?.result;
	if (!code || /^0x0*$/.test(code)) return { type: 'not_deployed' };
	const out = (fn, data) => decodeFunctionResult({ abi: ABI, functionName: fn, data });
	const owners = out('getOwners', self('getOwners')).map(lower);
	const threshold = Number(out('getThreshold', self('getThreshold')));
	const R = params.account.record;
	const slot = (s) => out('getStorageAt', self('getStorageAt', [hexToBigInt(s), 1n]));
	const asAddress = (word) => lower(getAddress(`0x${word.slice(26)}`));
	const modules = out('getModulesPaginated', self('getModulesPaginated', [R.sentinel, 10n]))[0];
	if (asAddress(slot('0x0')) !== lower(C.SafeL2) || hexToBigInt(slot(R.guardSlot)) !== 0n
		|| asAddress(slot(R.fallbackHandlerSlot)) !== lower(C.Safe4337Module)
		|| modules.length !== 1 || lower(modules[0]) !== lower(C.Safe4337Module))
		return { type: 'refused', reason: 'not_vela_setup' };
	const config = (to, data) => {
		const o = call(to, data);
		if (!o || size(o) < 96) return null;
		const [x, y, verifiers] = decodeAbiParameters(parseAbiParameters('uint256, uint256, uint176'), o);
		return { pub: lower(concat(['0x04', pad(toHex(x)), pad(toHex(y))])), verifiers };
	};
	const k0 = config(C.SafeWebAuthnSharedSigner, encodeFunctionData({ abi: ABI, functionName: 'getConfiguration', args: [address] }));
	if (!k0 || k0.verifiers !== VERIFIERS || hexToBigInt(k0.pub) === 4n << 512n) return { type: 'refused', reason: 'not_vela_setup' };
	const proxyKey = (owner) => {
		const c = config(owner, '0x6bd50cef');
		return c && c.verifiers === VERIFIERS && lower(signerProxy(c.pub)) === lower(owner) ? c.pub : null;
	};
	const current = owners.map((o) => {
		if (o === lower(C.SafeWebAuthnSharedSigner)) return { address: o, kind: 'shared_signer', key: k0.pub };
		const key = proxyKey(o);
		return key ? { address: o, kind: 'signer_proxy', key } : { address: o, kind: 'other' };
	});
	const proxies = current.filter((o) => o.kind === 'signer_proxy').map((o) => o.key);
	let founding = null;
	if (proxies.length < params.account.maxKeys) {
		const subsets = [...Array(1 << proxies.length).keys()].sort((a, b) => bitCount(b) - bitCount(a));
		for (const mask of subsets) {
			const rest = proxies.filter((_, i) => mask & (1 << i));
			for (let m = 1; m <= rest.length + 1 && !founding; m++)
				if (lower(deriveAccount([k0.pub, ...rest], m).address) === lower(address))
					founding = { keys: foundingOrder([k0.pub, ...rest]), threshold: m, source: 'derived' };
			if (founding) break;
		}
	}
	if (!founding && block !== undefined) {
		const logs = reads.find((r) => r.method === 'eth_getLogs')?.result ?? [];
		const log = logs.find((l) => lower(l.address) === lower(address) && lower(l.topics[0]) === lower(R.safeSetupTopic) && !l.removed);
		if (log) {
			if (keccak256(toHex('SafeSetup(address,address[],uint256,address,address)')) !== R.safeSetupTopic) throw new Error('safeSetupTopic');
			const ev = decodeEventLog({ abi: ABI, eventName: 'SafeSetup', topics: log.topics, data: log.data }).args;
			const founders = ev.owners.map(lower);
			if (founders[0] !== lower(C.SafeWebAuthnSharedSigner)) return { type: 'refused', reason: 'founding_mismatch' };
			const keys = [k0.pub, ...founders.slice(1).map(proxyKey)];
			if (keys.some((k) => !k)) return { type: 'refused', reason: 'founding_mismatch' };
			const m = Number(ev.threshold);
			let ok = false;
			try { ok = lower(deriveAccount(keys, m).address) === lower(address); } catch { ok = false; }
			if (!ok) return { type: 'refused', reason: 'founding_mismatch' };
			founding = { keys: foundingOrder(keys), threshold: m, source: 'setup_event' };
		}
	}
	return { type: 'record', record: { address: lower(address), key0: k0.pub, current: { owners: current, threshold }, founding } };
}

const bitCount = (n) => n.toString(2).replace(/0/g, '').length;
/** The core writes keys without 0x; this client with it. Compare in one form. */
const keyForm = (k) => (k ? lower(k.startsWith('0x') ? k : `0x${k}`) : k);
function normRecord(o) {
	if (o.type === 'refused') return { type: 'refused', reason: o.reason };
	if (o.type !== 'record') return { type: o.type };
	const r = o.record;
	return { type: 'record', record: {
		address: lower(r.address), key0: keyForm(r.key0),
		current: { owners: r.current.owners.map((x) => ({ address: lower(x.address), kind: x.kind, ...(x.key ? { key: keyForm(x.key) } : {}) })), threshold: r.current.threshold },
		founding: r.founding ? { keys: r.founding.keys.map(keyForm), threshold: r.founding.threshold, source: r.founding.source } : null
	} };
}

// --- A.10: changing keys, written from parameters.json keyChange and Safe's OwnerManager ---------

const SENTINEL = params.account.record.sentinel;
const selfCall = (to, fn, args) => ({ to: lower(to), data: encodeFunctionData({ abi: ABI, functionName: fn, args }) });
const createSigner = (pub) => { const { x, y } = splitKey(pub); return selfCall(C.SafeWebAuthnSignerFactory, 'createSigner', [hexToBigInt(x), hexToBigInt(y), VERIFIERS]); };
const ownerOfKey = (pub) => ({ address: lower(signerProxy(pub)), kind: 'signer_proxy', key: lower(pub) });

/** The owner list as Safe's linked list; each call changes it as the contract would. */
function ownerList(account, set) {
	const L = { owners: set.owners.map((o) => ({ ...o })), threshold: set.threshold, calls: [] };
	const prev = (a) => { const i = L.owners.findIndex((o) => o.address === a); return i === 0 ? SENTINEL : L.owners[i - 1].address; };
	L.add = (o, t) => {
		if (o.kind === 'signer_proxy') L.calls.push(createSigner(o.key));
		L.calls.push(selfCall(account, 'addOwnerWithThreshold', [getAddress(o.address), BigInt(t)]));
		L.owners.unshift(o); L.threshold = t;
	};
	L.remove = (a, t) => {
		L.calls.push(selfCall(account, 'removeOwner', [getAddress(prev(a)), getAddress(a), BigInt(t)]));
		L.owners = L.owners.filter((o) => o.address !== a); L.threshold = t;
	};
	L.swap = (a, o) => {
		L.calls.push(createSigner(o.key));
		L.calls.push(selfCall(account, 'swapOwner', [getAddress(prev(a)), getAddress(a), getAddress(o.address)]));
		L.owners = L.owners.map((x) => (x.address === a ? o : x));
	};
	L.change = (t) => { L.calls.push(selfCall(account, 'changeThreshold', [BigInt(t)])); L.threshold = t; };
	return L;
}

/**
 * One change (A.10), or the reason it is refused. `rpId`: the rpId of the wallet's keys, when
 * named (spec 114 C2: a key joins only a wallet of its own rpId; a migration replaces every key).
 */
function keyChange(account, before, change, rpId = undefined) {
	const n = before.owners.length;
	const norm = (r) => (r ? r.trim().toLowerCase() : undefined);
	if ((change.type === 'add_key' || change.type === 'replace_key') && norm(change.rp_id) !== norm(rpId))
		return { refused: 'mixed_rp_ids' };
	if (change.type === 'migrate_rp_id') {
		if (!norm(rpId) || !norm(change.rp_id)) return { refused: 'rp_id_unknown' };
		if (norm(rpId) === norm(change.rp_id)) return { refused: 'no_change' };
		if (change.keys.length === 0) return { refused: 'too_few_keys' };
		if (change.keys.length > params.account.maxKeys) return { refused: 'too_many_keys' };
		if (change.threshold < 1) return { refused: 'threshold_too_low' };
		if (change.threshold > change.keys.length) return { refused: 'threshold_too_high' };
		const owners = [];
		for (const k of change.keys) {
			if (!isKeyHex(keyForm(k))) return { refused: 'invalid_key' };
			const o = ownerOfKey(keyForm(k));
			if (before.owners.some((x) => x.address === o.address || x.key === o.key) || owners.some((x) => x.address === o.address))
				return { refused: 'key_already_added' };
			owners.push(o);
		}
		const target = { owners, threshold: change.threshold };
		let L;
		if (before.owners.length === 1 && owners.length === 1 && change.threshold === 1) {
			// One key for one: createSigner + one swapOwner (spec 114 §3).
			L = ownerList(lower(account), before);
			L.swap(before.owners[0].address, owners[0]);
			if (L.threshold !== 1) L.change(1);
		} else {
			// Adds first, every old owner removed, then m: parameters.json keyChange.networkDiff.
			const d = networkDiffList(account, before, target);
			L = d;
		}
		if (L.owners.some((o) => !owners.some((t) => t.address === o.address))) return { refused: 'mixed_rp_ids' };
		return { calls: L.calls, after: { owners: L.owners, threshold: L.threshold } };
	}
	const isKey = isKeyHex;
	const L = ownerList(lower(account), before);
	const named = (a) => before.owners.some((o) => o.address === lower(a));
	const fresh = (k) => {
		if (!isKey(k)) return 'invalid_key';
		const o = ownerOfKey(k);
		if (before.owners.some((x) => x.address === o.address || x.key === o.key)) return 'key_already_added';
		return o;
	};
	if (change.type === 'add_key') {
		const o = fresh(keyForm(change.key));
		if (typeof o === 'string') return { refused: o };
		if (change.threshold < 1) return { refused: 'threshold_too_low' };
		if (n + 1 > params.account.maxKeys) return { refused: 'too_many_keys' };
		if (change.threshold > n + 1) return { refused: 'threshold_too_high' };
		L.add(o, change.threshold);
	} else if (change.type === 'remove_key') {
		if (!named(change.owner)) return { refused: 'not_an_owner' };
		if (change.threshold < 1) return { refused: 'threshold_too_low' };
		if (change.threshold > n - 1) return { refused: 'threshold_too_high' };
		L.remove(lower(change.owner), change.threshold);
	} else if (change.type === 'replace_key') {
		if (!named(change.owner)) return { refused: 'not_an_owner' };
		const o = fresh(keyForm(change.key));
		if (typeof o === 'string') return { refused: o };
		L.swap(lower(change.owner), o);
	} else {
		if (change.threshold === before.threshold) return { refused: 'no_change' };
		if (change.threshold < 1) return { refused: 'threshold_too_low' };
		if (change.threshold > n) return { refused: 'threshold_too_high' };
		L.change(change.threshold);
	}
	if (L.owners.filter((o) => o.kind !== 'other').length < L.threshold) return { refused: 'too_few_keys' };
	return { calls: L.calls, after: { owners: L.owners, threshold: L.threshold } };
}

/** A P-256 point, `0x04‖x‖y`? */
function isKeyHex(k) {
	try { return !!p256.Point.fromHex(k.slice(2)); } catch { return false; }
}

/** {@link networkDiff}, the list it leaves as well as its calls. */
function networkDiffList(account, from, to) {
	const L = ownerList(lower(account), from);
	for (const o of [...to.owners].reverse()) if (!L.owners.some((x) => x.address === o.address)) L.add(o, L.threshold);
	for (const a of L.owners.filter((x) => !to.owners.some((o) => o.address === x.address)).map((x) => x.address))
		L.remove(a, Math.max(1, Math.min(L.threshold, L.owners.length - 1)));
	if (L.threshold !== to.threshold) L.change(to.threshold);
	return L;
}

/** A network's owners to the target set: parameters.json keyChange.networkDiff. */
function networkDiff(account, from, to) {
	const L = ownerList(lower(account), from);
	for (const o of [...to.owners].reverse()) if (!L.owners.some((x) => x.address === o.address)) L.add(o, L.threshold);
	for (const a of L.owners.filter((x) => !to.owners.some((o) => o.address === x.address)).map((x) => x.address))
		L.remove(a, Math.max(1, Math.min(L.threshold, L.owners.length - 1)));
	if (L.threshold !== to.threshold) L.change(to.threshold);
	return L.calls;
}

const normSet = (set) => ({ owners: set.owners.map((o) => ({ address: lower(o.address), kind: o.kind, ...(o.key ? { key: keyForm(o.key) } : {}) })), threshold: set.threshold });
const normCalls = (calls) => calls.map((c) => ({ to: lower(c.to), data: lower(c.data) }));

/** A dummy for estimation (A.13.6): one part per verifier, authenticatorData SHA-256(rpId) ‖ 05 ‖
 *  00000000, the given clientDataFields, r = s = 1, the zero window in front. */
function dummySignature(verifiers, rpId, clientDataFields) {
	const a = { authenticatorData: concat([bytesToHex(sha256(utf8(rpId))), '0x05', '0x00000000']), clientDataFields, r: pad('0x01'), s: pad('0x01') };
	return userOpSignature(0, 0, contractSignatures(verifiers.map((verifier) => ({ verifier, a }))));
}

/** The MultiSend calls packed in an executeUserOp(MultiSend, 0, multiSend(packed), 1). */
function batchCalls(callDataHex) {
	const ex = decodeFunctionData({ abi: ABI, data: callDataHex });
	const packed = decodeFunctionData({ abi: ABI, data: ex.args[2] }).args[0].slice(2);
	const out = []; let i = 0;
	const at = (n) => { const s = '0x' + packed.slice(i, i + 2 * n); i += 2 * n; return s; };
	while (i < packed.length) {
		const operation = Number(at(1)); const to = getAddress(at(20)); const value = hexToBigInt(at(32));
		const len = Number(hexToBigInt(at(32))); const data = len ? at(len) : '0x';
		out.push({ operation, to, value, data });
	}
	return out;
}

/** An m-of-n operation of the vectors, recomputed: hash, each assertion, the signature, userOpHash. */
function checkMOfNOperation(L, u, signersByKey, privOf, check) {
	const op = {
		sender: u.sender, nonce: BigInt(u.nonce), factory: size(u.initCode) ? u.initCode.slice(0, 42) : undefined,
		factoryData: size(u.initCode) ? `0x${u.initCode.slice(42)}` : undefined, callData: u.callData,
		verificationGasLimit: BigInt(u.verificationGasLimit), callGasLimit: BigInt(u.callGasLimit),
		preVerificationGas: BigInt(u.preVerificationGas), maxPriorityFeePerGas: BigInt(u.maxPriorityFeePerGas),
		maxFeePerGas: BigInt(u.maxFeePerGas), paymasterAndData: u.paymasterAndData, validAfter: u.validAfter, validUntil: u.validUntil
	};
	const h = safeOpHash(op, u.chainId);
	check(`${L} safeOpHash`, h, u.safeOpHash);
	check(`${L} callData (rebuilt)`, callData(batchCalls(u.callData).map(({ to, value, data }) => ({ to, value, data }))), u.callData);
	const parts = u.assertions.map((as) => {
		const pub = Object.keys(signersByKey).find((k) => lower(signersByKey[k]) === lower(as.verifier));
		const a = webauthnAssert(privOf[pub], h, { rpId: as.rpId, clientDataFields: as.clientDataFields });
		check(`${L} ${as.label}: signatureDer (RFC 6979)`, a.signatureDer, as.signatureDer);
		check(`${L} ${as.label}: verifier`, signersByKey[pub], as.verifier);
		return { verifier: signersByKey[pub], a };
	});
	const sig = userOpSignature(op.validAfter, op.validUntil, contractSignatures(parts));
	check(`${L} signature (${parts.length} parts, sorted by verifier)`, sig, u.signature);
	check(`${L} userOpHash`, userOpHash({ ...op, signature: sig }, u.chainId), u.userOpHash);
	return op;
}

// ---------------------------------------------------------------------------
// Mode: vectors (offline)
// ---------------------------------------------------------------------------

function runVectors() {
	const v = JSON.parse(readFileSync(resolve(SPEC_DIR, 'vectors.json'), 'utf8'));
	let fails = 0, oks = 0;
	const check = (label, got, want) => {
		const g = typeof got === 'string' ? lower(got) : JSON.stringify(got);
		const w = typeof want === 'string' ? lower(want) : JSON.stringify(want);
		if (g === w) { oks++; console.log(`OK    ${label}`); }
		else { fails++; console.log(`FAIL  ${label}\n        expected ${w}\n        computed ${g}`); }
	};

	// Test keys: private key = SHA-256("VELA-ACCOUNT-001 test key i").
	v.testKeys.forEach((k, i) => {
		check(`testKeys[${i}] privateKey`, bytesToHex(sha256(new TextEncoder().encode(`VELA-ACCOUNT-001 test key ${i + 1}`))), k.privateKey);
		check(`testKeys[${i}] publicKey`, bytesToHex(p256.getPublicKey(hexToBytes(k.privateKey), false)), k.publicKey);
	});
	const privOf = Object.fromEntries(v.testKeys.map((k) => [lower(k.publicKey), k.privateKey]));

	check('proxyInitCodeHash (SafeL2 proxy)', PROXY_INIT_CODE_HASH, v.addresses[0].proxyInitCodeHash);
	for (const e of v.addresses) {
		const a = deriveAccount(e.keysAsGiven);
		const L = `addresses["${e.label}"]`;
		check(`${L} foundingOrder`, a.order, e.foundingOrder.map(lower));
		check(`${L} saltNonce`, a.saltNonce, e.saltNonce);
		check(`${L} setupData`, a.setupData, e.setupData);
		check(`${L} setupDataKeccak`, a.setupDataKeccak, e.setupDataKeccak);
		check(`${L} proxyInitCodeHash`, PROXY_INIT_CODE_HASH, e.proxyInitCodeHash);
		check(`${L} create2Salt`, a.create2Salt, e.create2Salt);
		check(`${L} initCode`, a.initCode, e.initCode);
		check(`${L} extraOwners`, a.extraOwners.map((o) => [o.publicKey, lower(o.signerProxy)]),
			e.extraOwners.map((o) => [lower(o.publicKey), lower(o.signerProxy)]));
		check(`${L} address`, a.address, e.address);
	}

	for (const sp of v.signerProxies) {
		const pub = concat(['0x04', pad(sp.x), pad(sp.y)]);
		check(`signerProxies[x=${sp.x.slice(0, 10)}…] (verifiers ${sp.verifiers})`, signerProxy(pub), sp.address);
	}

	// lowS
	const lowSig = p256.Signature.fromBytes(hexToBytes(v.lowS.signatureDerHighS), 'der');
	check('lowS curveOrderN', pad(toHex(N)), v.lowS.curveOrderN);
	check('lowS r (from DER)', pad(toHex(lowSig.r)), v.lowS.r);
	check('lowS sHigh (from DER)', pad(toHex(lowSig.s)), v.lowS.sHigh);
	check('lowS sLow = n - sHigh', pad(toHex(N - hexToBigInt(v.lowS.sHigh))), v.lowS.sLow);

	// userOperation
	const u = v.userOperation;
	const owner = v.addresses.find((e) => lower(e.address) === lower(u.sender));
	const acct = deriveAccount(owner.keysAsGiven);
	check('userOperation sender is the derived account', acct.address, u.sender);
	check('userOperation initCode = factory ‖ factoryData', concat([u.factory, u.factoryData]), u.initCode);
	check('userOperation factory', acct.factory, u.factory);
	check('userOperation factoryData', acct.factoryData, u.factoryData);
	// callData: decode and rebuild with this client's encoder.
	const ex = decodeFunctionData({ abi: ABI, data: u.callData });
	let calls;
	if (ex.args[3] === 1) {
		const packed = decodeFunctionData({ abi: ABI, data: ex.args[2] }).args[0];
		calls = []; let i = 2;
		const hex = packed.slice(2);
		while (i < hex.length + 2) {
			const at = (n) => { const s = '0x' + hex.slice(i - 2, i - 2 + 2 * n); i += 2 * n; return s; };
			const operation = Number(at(1)); const to = getAddress(at(20)); const value = hexToBigInt(at(32));
			const len = Number(hexToBigInt(at(32))); const data = len ? at(len) : '0x';
			calls.push({ operation, to, value, data });
		}
		console.log(`      callData: batch of ${calls.length}: ${calls.map((c) => `op${c.operation} ${c.to} value ${c.value} data ${size(c.data)}B`).join('; ')}`);
	} else {
		calls = [{ to: ex.args[0], value: ex.args[1], data: ex.args[2] }];
	}
	check('userOperation callData (rebuilt)', callData(calls), u.callData);
	const op = {
		sender: u.sender, nonce: BigInt(u.nonce), factory: u.factory, factoryData: u.factoryData, callData: u.callData,
		verificationGasLimit: BigInt(u.verificationGasLimit), callGasLimit: BigInt(u.callGasLimit),
		preVerificationGas: BigInt(u.preVerificationGas), maxPriorityFeePerGas: BigInt(u.maxPriorityFeePerGas),
		maxFeePerGas: BigInt(u.maxFeePerGas), paymasterAndData: u.paymasterAndData, validAfter: u.validAfter, validUntil: u.validUntil
	};
	const h = safeOpHash(op, u.chainId);
	check('userOperation safeOpHash', h, u.safeOpHash);
	check('userOperation userOpHash', userOpHash(op, u.chainId), u.userOpHash);
	u.assertions.forEach((as, i) => {
		const L = `userOperation.assertions[${i}] (${as.label})`;
		const pub = acct.order.find((k) => lower(acct.verifierOf(k)) === lower(as.verifier));
		check(`${L} verifier is one of the account's keys`, !!pub, true);
		if (!pub) return;
		const got = webauthnAssert(privOf[pub], h, { rpId: as.rpId, clientDataFields: as.clientDataFields });
		check(`${L} authenticatorData`, got.authenticatorData, as.authenticatorData);
		check(`${L} challengeBase64url`, got.challengeBase64url, as.challengeBase64url);
		check(`${L} clientDataJSON`, got.clientDataJSON, as.clientDataJSON);
		check(`${L} clientDataFields (cut from clientDataJSON)`, clientDataFieldsOf(as.clientDataJSON, as.challengeBase64url), as.clientDataFields);
		check(`${L} signedMessage`, got.signedMessage, as.signedMessage);
		check(`${L} signatureDer (RFC 6979)`, got.signatureDer, as.signatureDer);
		check(`${L} r`, got.r, as.r);
		check(`${L} s (low-s)`, got.s, as.s);
		const sg = u.signatures.find((s) => lower(s.verifier) === lower(as.verifier));
		const cs = contractSignature(acct.verifierOf(pub), got);
		check(`${L} contractSignature`, cs, sg.contractSignature);
		check(`${L} userOpSignature`, userOpSignature(op.validAfter, op.validUntil, cs), sg.userOpSignature);
		check(`${L} (r, s) verifies under the key`, p256.verify(hexToBytes(concat([got.r, got.s])),
			hexToBytes(got.signedMessage), hexToBytes(pub), { prehash: false, lowS: true }), true);
	});

	// VELA-RELAY-API-001: the requests relay mode sends, built for the vector operation (signed by
	// key 0), conform to the relay's OpenRPC document; and the document's worked example is this
	// operation, hashing to the userOpHash computed here.
	const signed = { ...op, signature: u.signatures[0].userOpSignature };
	const EP = C.EntryPoint;
	for (const [method, p] of [
		['eth_estimateUserOperationGas', [relayWire(signed), EP]],
		['vela_getInBandGasQuote', [{ safeAddress: u.sender }]],
		['pimlico_getUserOperationGasPrice', []],
		['eth_sendUserOperation', [relayWire(signed), EP, 'standard']],
		['eth_getUserOperationReceipt', [u.userOpHash]],
		['pimlico_getUserOperationStatus', [u.userOpHash]]
	]) {
		const problems = relayParamsProblems(method, p);
		check(`VELA-RELAY-API-001 ${method} request conforms${problems.length ? ` (${problems.join('; ')})` : ''}`, problems.length, 0);
	}
	const example = RELAY_API.methods.find((m) => m.name === 'eth_sendUserOperation').examples[0];
	check('VELA-RELAY-API-001 example operation is this operation', JSON.stringify(Object.fromEntries(
		Object.entries(example.params[0].value).map(([k, x]) => [k, lower(x)]))),
		JSON.stringify(Object.fromEntries(Object.entries(relayWire(signed)).map(([k, x]) => [k, lower(x)]))));
	check('VELA-RELAY-API-001 example userOpHash', userOpHash(op, 1), example.result.value);

	// walkthrough — the whitepaper's A.13 worked example, recomputed from A.13's steps.
	runWalkthrough(v.walkthrough, check);
	// Spec 114: the same steps for a new account, its passkey under signthis.getvela.app.
	runWalkthrough(v.walkthroughNewRpId, check, 'walkthroughNewRpId');

	// record — A.9 item 1, A.10, A.13.10 step 2: the account's record on Ethereum, from the rules alone.
	check('record: pinned verifiers word = parameters.json p256Verifiers', String(hexToBigInt(v.record.pinnedVerifiers)), String(VERIFIERS));
	check('record: SafeSetup topic = keccak256 of the event', keccak256(toHex('SafeSetup(address,address[],uint256,address,address)')), v.record.safeSetupTopic);
	for (const c of v.record.cases)
		check(`record: ${c.label}`, JSON.stringify(normRecord(walkRecord(c.address, c.reads, c.deploymentBlock))), JSON.stringify(normRecord(c.outcome)));

	// mOfN — A.3, A.5, A.7: the 2-of-3 account, its first operation, a message, the dummy.
	{
		const m = v.mOfN;
		const a = deriveAccount(m.keysAsGiven, m.threshold);
		const L = 'mOfN';
		check(`${L} foundingOrder`, a.order, m.foundingOrder.map(lower));
		check(`${L} saltNonce (the keys alone)`, a.saltNonce, m.saltNonce);
		check(`${L} setupData (_threshold = 2)`, a.setupData, m.setupData);
		check(`${L} setupDataKeccak`, a.setupDataKeccak, m.setupDataKeccak);
		check(`${L} create2Salt`, a.create2Salt, m.create2Salt);
		check(`${L} initCode`, a.initCode, m.initCode);
		check(`${L} address`, a.address, m.address);
		check(`${L} the same keys with m = 1 are another address`, deriveAccount(m.keysAsGiven, 1).address, m.addressWithThreshold1);
		check(`${L} owners`, JSON.stringify(normSet({ owners: a.order.map((k, i) => (i === 0 ? { address: lower(C.SafeWebAuthnSharedSigner), kind: 'shared_signer', key: k } : ownerOfKey(k))), threshold: 2 })), JSON.stringify(normSet(m.owners)));
		const signersByKey = Object.fromEntries(a.order.map((k) => [k, lower(a.verifierOf(k))]));
		checkMOfNOperation(`${L}.userOperation`, m.userOperation, signersByKey, privOf, check);
		check(`${L}.userOperation progress: 1 of 2, then 2 of 2`, m.userOperation.progress.map((p) => `${p.collected}/${p.threshold}`).join(','), '1/2,2/2');
		const mm = m.message;
		const mh = safeMessageHash(a.address, mm.chainId, mm.originalHash);
		check(`${L}.message safeMessageHash`, mh, mm.safeMessageHash);
		const parts = mm.assertions.map((as) => {
			const pub = a.order.find((k) => lower(signersByKey[k]) === lower(as.verifier));
			return { verifier: signersByKey[pub], a: webauthnAssert(privOf[pub], mh, { rpId: as.rpId, clientDataFields: as.clientDataFields }) };
		});
		const sig1271 = contractSignatures(parts);
		check(`${L}.message EIP-1271 signature (2 parts)`, sig1271, mm.eip1271Signature);
		check(`${L}.message ERC-6492 envelope`, concat([encodeAbiParameters(parseAbiParameters('address, bytes, bytes'),
			[a.factory, a.factoryData, sig1271]), `0x${'6492'.repeat(16)}`]), mm.erc6492Signature);
		const d = m.dummySignature;
		check(`${L} dummy: the shared signer and the next key`, d.verifiers.map(lower), [lower(C.SafeWebAuthnSharedSigner), lower(signerProxy(a.order[1]))]);
		check(`${L} dummy signature`, dummySignature(d.verifiers, d.rpId, d.clientDataFields), d.signature);
	}

	// keyChange — A.10: each change from the set the last one left; the refusals.
	{
		const k = v.keyChange;
		for (const c of k.changes) {
			const got = keyChange(k.address, normSet(c.before), c.change);
			check(`keyChange "${c.label}" calls`, JSON.stringify(normCalls(got.calls ?? [])), JSON.stringify(normCalls(c.calls)));
			check(`keyChange "${c.label}" leaves`, JSON.stringify(got.after ? normSet(got.after) : got), JSON.stringify(normSet(c.after)));
			check(`keyChange "${c.label}" signatures needed (m before)`, c.signaturesNeeded, c.before.threshold);
			// Always the MultiSend form (A.7), even for one call.
			check(`keyChange "${c.label}" batch callData`, encodeFunctionData({ abi: ABI, functionName: 'executeUserOp',
				args: [C.MultiSend, 0n, multiSendCall(c.calls.map((x) => ({ operation: 0, to: getAddress(x.to), data: x.data }))), 1] }), c.callData);
			check(`keyChange "${c.label}" CALLs only, to the account or the signer factory`,
				batchCalls(c.callData).every((x) => x.operation === 0 && [lower(k.address), lower(C.SafeWebAuthnSignerFactory)].includes(lower(x.to))), true);
		}
		const last = normSet(k.changes.at(-1).after);
		for (const r of k.refusals)
			check(`keyChange refused: ${r.label}`, keyChange(k.address, last, r.change).refused, r.refused);
	}

	// rpIdMigration — spec 114 (A.2, A.10): one rpId per wallet; a legacy wallet moves to new keys in
	// one change on Ethereum; every other network then answers to its legacy keys until updated.
	{
		const g = v.rpIdMigration;
		check('rpIdMigration: the rpIds are parameters.json\'s', [g.rpId, g.legacyRpId], [params.webauthn.rpId, params.webauthn.legacyRpIds[0]]);
		for (const c of g.migrations) {
			const got = keyChange(c.address, normSet(c.before), c.change, c.beforeRpId);
			check(`rpIdMigration "${c.label}" calls`, JSON.stringify(normCalls(got.calls ?? [])), JSON.stringify(normCalls(c.calls)));
			check(`rpIdMigration "${c.label}" leaves`, JSON.stringify(got.after ? normSet(got.after) : got), JSON.stringify(normSet(c.after)));
			check(`rpIdMigration "${c.label}" every owner after is a new key`,
				normSet(c.after).owners.every((o) => c.change.keys.map(keyForm).includes(o.key)), true);
			check(`rpIdMigration "${c.label}" signed by m legacy keys`, [c.signaturesNeeded, c.signersRpId, c.afterRpId],
				[c.before.threshold, g.legacyRpId, g.rpId]);
			check(`rpIdMigration "${c.label}" batch callData`, encodeFunctionData({ abi: ABI, functionName: 'executeUserOp',
				args: [C.MultiSend, 0n, multiSendCall(c.calls.map((x) => ({ operation: 0, to: getAddress(x.to), data: x.data }))), 1] }), c.callData);
		}
		check('rpIdMigration: a 1-of-1 moves by one swapOwner', g.migrations[0].calls.length, 2);
		for (const r of g.refusals) {
			const before = normSet(g.migrations[1].before);
			const set = r.recordRpId === g.rpId ? normSet(g.migrations[1].after) : before;
			check(`rpIdMigration refused: ${r.label}`, keyChange(g.migrations[1].address, set, r.change, r.recordRpId ?? undefined).refused, r.refused);
		}
		for (const plan of g.plans)
			check(`rpIdMigration chain ${plan.chain_id}: not updated yet, signed by its legacy keys`, [plan.type.startsWith('needs_'), plan.rp_id], [true, g.legacyRpId]);
	}

	// networkUpdate — A.10: every other network follows Ethereum.
	{
		const nu = v.networkUpdate;
		const target = normSet(nu.record.current);
		const founding = deriveAccount(nu.record.founding.keys, nu.record.founding.threshold);
		const foundingSet = normSet({ owners: founding.order.map((key, i) => (i === 0 ? { address: lower(C.SafeWebAuthnSharedSigner), kind: 'shared_signer', key } : ownerOfKey(key))), threshold: nu.record.founding.threshold });
		const known = [...founding.order, ...target.owners.filter((o) => o.key).map((o) => o.key)];
		const resolve = (owners, threshold) => ({ owners: owners.map((a) => {
			const ad = lower(a);
			if (ad === lower(C.SafeWebAuthnSharedSigner)) return { address: ad, kind: 'shared_signer', key: founding.order[0] };
			const key = known.find((k) => lower(signerProxy(k)) === ad);
			return key ? { address: ad, kind: 'signer_proxy', key } : { address: ad, kind: 'other' };
		}), threshold });
		const same = (a, b) => JSON.stringify([...a].map(lower).sort()) === JSON.stringify([...b].map(lower).sort());
		nu.networks.forEach((n, i) => {
			const plan = nu.plans[i];
			const L = `networkUpdate chain ${n.chain_id}`;
			if (n.reading.type === 'deployed') {
				if (same(n.reading.owners, target.owners.map((o) => o.address)) && n.reading.threshold === target.threshold) {
					check(`${L}: in step`, plan.type, 'in_step');
				} else {
					const from = resolve(n.reading.owners, n.reading.threshold);
					check(`${L}: needs updating`, plan.type, 'needs_update');
					check(`${L}: the self-calls`, JSON.stringify(normCalls(networkDiff(founding.address, from, target))), JSON.stringify(normCalls(plan.calls)));
					check(`${L}: signed by that network's own keys and m`, JSON.stringify(normSet(plan.signers)), JSON.stringify(normSet(from)));
				}
			} else {
				check(`${L}: needs deploying and updating`, plan.type, 'needs_deploy_and_update');
				check(`${L}: the founding initCode`, plan.init_code, founding.initCode);
				check(`${L}: the self-calls from the founding set`, JSON.stringify(normCalls(networkDiff(founding.address, foundingSet, target))), JSON.stringify(normCalls(plan.calls)));
				check(`${L}: signed by m founding keys`, JSON.stringify(normSet(plan.signers)), JSON.stringify(foundingSet));
			}
		});
		const po = nu.polygonOperation;
		check('networkUpdate polygonOperation initCode = the founding initCode', po.initCode, founding.initCode);
		const calls = batchCalls(po.callData);
		const deployPlan = nu.plans.find((p) => p.type === 'needs_deploy_and_update');
		check('networkUpdate polygonOperation calls = the plan, then the fee leg',
			JSON.stringify(normCalls(calls.slice(0, -1).map((c) => ({ to: c.to, data: c.data })))), JSON.stringify(normCalls(deployPlan.calls)));
		const signersByKey = Object.fromEntries(founding.order.map((k) => [k, lower(founding.verifierOf(k))]));
		checkMOfNOperation('networkUpdate polygonOperation', po, signersByKey, privOf, check);
	}

	// safeMessage
	const sm = v.safeMessage;
	check('safeMessage safeMessageHash', safeMessageHash(sm.safe, sm.chainId, sm.originalHash), sm.safeMessageHash);

	// onchainSafes: key 0 is not marked in the vector; try each key as key 0.
	for (const s of v.onchainSafes) {
		let hit = null;
		for (let i = 0; i < s.keysReadOnChain.length && !hit; i++) {
			const keys = [s.keysReadOnChain[i], ...s.keysReadOnChain.filter((_, j) => j !== i)];
			if (lower(deriveAccount(keys).address) === lower(s.address)) hit = i;
		}
		check(`onchainSafes[${s.chainId}:${s.address}] derived from its keys`, hit !== null, true);
		if (hit !== null) console.log(`      (key 0 is keysReadOnChain[${hit}])`);
		check(`onchainSafes[${s.chainId}:${s.address}] derivedAddress field`, s.derivedAddress, s.address);
	}

	console.log(`\n${oks} OK, ${fails} FAIL`);
	return fails === 0;
}

// ---------------------------------------------------------------------------
// Chain helpers (anvil and relay modes)
// ---------------------------------------------------------------------------

const ANVIL_DEV_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'; // anvil account 0
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function rpc(url, method, params, headers = {}) {
	const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
	const text = await res.text();
	let j; try { j = JSON.parse(text); } catch { throw new Error(`${method}: HTTP ${res.status} ${text.slice(0, 300)}`); }
	if (j.error) { const e = new Error(`${method}: ${JSON.stringify(j.error)}`); e.rpc = j.error; throw e; }
	return j.result;
}

function assertLocal(url) {
	const h = new URL(url).hostname;
	if (!['127.0.0.1', 'localhost', '::1', '[::1]', 'host.docker.internal'].includes(h))
		throw new Error(`refusing to write to a non-local endpoint: ${url}`);
}

async function startAnvil(port) {
	const rpcs = JSON.parse(readFileSync(resolve(ROOT, 'scripts/chain-rpcs.json'), 'utf8'))['1'];
	for (const fork of rpcs) {
		const proc = spawn('anvil', ['--fork-url', fork, '--port', String(port), '--hardfork', 'osaka', '--silent'],
			{ stdio: ['ignore', 'ignore', 'pipe'] });
		let err = ''; proc.stderr.on('data', (d) => { err += d; });
		const url = `http://127.0.0.1:${port}`;
		for (let i = 0; i < 60; i++) {
			await sleep(500);
			if (proc.exitCode !== null) break;
			try { await rpc(url, 'eth_blockNumber', []); console.log(`anvil forking ${fork} on ${url}`); return { url, proc }; } catch {}
		}
		proc.kill(); console.log(`anvil could not fork ${fork}: ${err.slice(0, 200)}`);
	}
	throw new Error('no fork RPC worked');
}

/** The P-256 verifier precompile at 0x…0100 must return 1 for a valid input. */
async function checkP256Precompile(client) {
	const { privateKey, publicKey } = newKey();
	const msg = sha256(new TextEncoder().encode('p256 precompile probe'));
	const sig = p256.Signature.fromBytes(p256.sign(msg, hexToBytes(privateKey), { prehash: false }), 'compact');
	const { x, y } = splitKey(publicKey);
	const input = concat([bytesToHex(msg), pad(toHex(sig.r)), pad(toHex(sig.s)), x, y]);
	const { data } = await client.call({ to: params.cryptography.p256VerifierAddress, data: input });
	return data !== undefined && hexToBigInt(data) === 1n;
}

/** Submit ops with EntryPoint.handleOps from an anvil account; returns per-op results. */
async function selfBundle(client, wallet, ops, chainId) {
	const packed = ops.map(packOp);
	try {
		await client.simulateContract({ account: wallet.account, address: C.EntryPoint, abi: ABI, functionName: 'handleOps',
			args: [packed, wallet.account.address] });
	} catch (e) {
		throw new Error(`handleOps simulation reverted: ${e.shortMessage ?? e.message}\n${e.cause?.data ? JSON.stringify(e.cause.data, (k, v) => typeof v === 'bigint' ? v.toString() : v) : ''}`);
	}
	const hash = await wallet.writeContract({ address: C.EntryPoint, abi: ABI, functionName: 'handleOps',
		args: [packed, wallet.account.address], chain: null });
	const receipt = await client.waitForTransactionReceipt({ hash });
	const events = [];
	for (const log of receipt.logs) {
		if (lower(log.address) !== lower(C.EntryPoint)) continue;
		try {
			const ev = decodeEventLog({ abi: ABI, data: log.data, topics: log.topics });
			events.push(ev);
		} catch {}
	}
	for (const [i, op] of ops.entries()) {
		const want = userOpHash(op, chainId);
		const onchain = await client.readContract({ address: C.EntryPoint, abi: ABI, functionName: 'getUserOpHash', args: [packed[i]] });
		if (lower(onchain) !== lower(want)) throw new Error(`userOpHash mismatch: EntryPoint ${onchain}, client ${want}`);
	}
	return { hash, receipt, events };
}

function describeBundle(label, r) {
	const ev = r.events.find((e) => e.eventName === 'UserOperationEvent');
	const why = r.events.find((e) => e.eventName === 'UserOperationRevertReason');
	console.log(`${ev?.args.success ? 'OK  ' : 'FAIL'}  ${label}\n      tx ${r.hash} block ${r.receipt.blockNumber} status ${r.receipt.status} gasUsed ${r.receipt.gasUsed}` +
		(ev ? `\n      userOpHash ${ev.args.userOpHash} success ${ev.args.success} actualGasUsed ${ev.args.actualGasUsed} actualGasCost ${ev.args.actualGasCost}` : '\n      no UserOperationEvent') +
		(why ? `\n      revertReason ${why.args.revertReason}` : ''));
	return !!ev?.args.success;
}

// ---------------------------------------------------------------------------
// Mode: anvil (self-bundling on a local fork of Ethereum)
// ---------------------------------------------------------------------------

async function runAnvil() {
	let url = process.env.ANVIL_RPC, proc = null;
	if (!url) ({ url, proc } = await startAnvil(Number(process.env.ANVIL_PORT ?? 8545)));
	assertLocal(url);
	let ok = true;
	const must = (cond, label) => { console.log(`${cond ? 'OK  ' : 'FAIL'}  ${label}`); ok &&= !!cond; };
	try {
		const chainId = Number(await rpc(url, 'eth_chainId', []));
		const chain = { id: chainId, name: 'fork', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [url] } } };
		const client = createPublicClient({ chain, transport: http(url) });
		const wallet = createWalletClient({ chain, transport: http(url), account: privateKeyToAccount(ANVIL_DEV_KEY) });
		console.log(`chainId ${chainId}, block ${await client.getBlockNumber()}`);
		must(await checkP256Precompile(client), 'P-256 verifier precompile at 0x…0100 returns 1 for a valid input');
		for (const name of Object.keys(C)) must((await client.getCode({ address: C[name] }))?.length > 2, `${name} has code at ${C[name]}`);

		// --- a fresh 2-key account -------------------------------------------------
		const k0 = newKey(), k1 = newKey();
		const acct = deriveAccount([k0.publicKey, k1.publicKey]);
		console.log(`fresh keys: key0 ${k0.publicKey.slice(0, 18)}…, key1 ${k1.publicKey.slice(0, 18)}…\naccount ${acct.address}`);
		must(lower(signerProxy(acct.order[1])) === lower(await client.readContract({ address: C.SafeWebAuthnSignerFactory, abi: ABI,
			functionName: 'getSigner', args: [...Object.values(splitKey(acct.order[1])).map(hexToBigInt), VERIFIERS] })),
			'offline signer proxy address = SafeWebAuthnSignerFactory.getSigner');
		await rpc(url, 'anvil_setBalance', [acct.address, toHex(parseEther('1'))]);
		const recipient = privateKeyToAccount(bytesToHex(p256.utils.randomSecretKey())).address;
		const now = async () => { const b = await client.getBlock(); return Math.max(Number(b.timestamp), Math.floor(Date.now() / 1000)); };

		// Operation 1: deploy + 0.01 ETH, signed by key 0, real EntryPoint fees paid by the Safe.
		const nonce0 = await client.readContract({ address: C.EntryPoint, abi: ABI, functionName: 'getNonce', args: [acct.address, 0n] });
		const base = (await client.getBlock()).baseFeePerGas ?? 1n;
		const op1 = {
			sender: acct.address, nonce: nonce0, factory: acct.factory, factoryData: acct.factoryData,
			callData: callData([{ to: recipient, value: parseEther('0.01'), data: '0x' }]),
			verificationGasLimit: 1_000_000n, callGasLimit: 100_000n, preVerificationGas: 60_000n,
			maxPriorityFeePerGas: 1_000_000_000n, maxFeePerGas: 2n * base + 1_000_000_000n, paymasterAndData: '0x',
			validAfter: 0, validUntil: (await now()) + params.userOperation.lifetimeSeconds
		};
		op1.signature = signOp(op1, chainId, acct, k0.privateKey);
		const r1 = await selfBundle(client, wallet, [op1], chainId);
		ok &&= describeBundle('op 1: deploy + send 0.01 ETH, key 0 (shared signer), EntryPoint fees paid by the Safe', r1);
		must((await client.getCode({ address: acct.address }))?.length > 2, 'the Safe has code');
		must(await client.getBalance({ address: recipient }) === parseEther('0.01'), 'recipient received 0.01 ETH');
		const owners = await client.readContract({ address: acct.address, abi: ABI, functionName: 'getOwners' });
		must(JSON.stringify(owners.map(lower)) === JSON.stringify([C.SafeWebAuthnSharedSigner, signerProxy(acct.order[1])].map(lower)),
			`getOwners() = [SafeWebAuthnSharedSigner, signerProxy(key1)]: ${owners.join(', ')}`);
		must(await client.readContract({ address: acct.address, abi: ABI, functionName: 'getThreshold' }) === 1n, 'threshold 1');
		must(await client.readContract({ address: acct.address, abi: ABI, functionName: 'isModuleEnabled', args: [C.Safe4337Module] }), 'Safe4337Module enabled');
		const cfg = await client.readContract({ address: C.SafeWebAuthnSharedSigner, abi: ABI, functionName: 'getConfiguration', args: [acct.address] });
		const { x: x0, y: y0 } = splitKey(acct.order[0]);
		must(cfg.x === hexToBigInt(x0) && cfg.y === hexToBigInt(y0) && cfg.verifiers === VERIFIERS,
			'SafeWebAuthnSharedSigner.getConfiguration(safe) = (x0, y0, 0x100)');
		must((await client.getCode({ address: signerProxy(acct.order[1]) }))?.length > 2, 'key 1 signer proxy deployed');

		// Operation 2: key 1 (its signer proxy), zero EntryPoint fees, in-band fee leg to the bundler.
		const op2 = {
			sender: acct.address, nonce: await client.readContract({ address: C.EntryPoint, abi: ABI, functionName: 'getNonce', args: [acct.address, 0n] }),
			callData: callData([
				{ to: recipient, value: parseEther('0.002'), data: '0x' },
				{ to: wallet.account.address, value: parseEther('0.0001'), data: '0x' }
			]),
			verificationGasLimit: 300_000n, callGasLimit: 100_000n, preVerificationGas: 60_000n,
			maxPriorityFeePerGas: 0n, maxFeePerGas: 0n, paymasterAndData: '0x',
			validAfter: 0, validUntil: (await now()) + params.userOperation.lifetimeSeconds
		};
		op2.signature = signOp(op2, chainId, acct, k1.privateKey);
		const r2 = await selfBundle(client, wallet, [op2], chainId);
		ok &&= describeBundle('op 2: batch (0.002 ETH + 0.0001 ETH fee leg), key 1 (signer proxy), maxFee 0', r2);
		must(await client.getBalance({ address: recipient }) === parseEther('0.012'), 'recipient now holds 0.012 ETH');

		// --- the vectors.json userOperation, verbatim --------------------------------
		const v = JSON.parse(readFileSync(resolve(SPEC_DIR, 'vectors.json'), 'utf8')).userOperation;
		if (chainId !== v.chainId) { console.log(`skip vector op: it is for chain ${v.chainId}`); }
		else {
			const head = await now();
			if (head >= v.validUntil) console.log(`NOTE  the vector's validUntil ${v.validUntil} is past (${head}); it can no longer be accepted`);
			await rpc(url, 'anvil_setBalance', [v.sender, toHex(parseEther('1'))]);
			for (const sg of v.signatures) {
				const snap = await rpc(url, 'evm_snapshot', []);
				const op = {
					sender: v.sender, nonce: BigInt(v.nonce), factory: v.factory, factoryData: v.factoryData, callData: v.callData,
					verificationGasLimit: BigInt(v.verificationGasLimit), callGasLimit: BigInt(v.callGasLimit),
					preVerificationGas: BigInt(v.preVerificationGas), maxPriorityFeePerGas: BigInt(v.maxPriorityFeePerGas),
					maxFeePerGas: BigInt(v.maxFeePerGas), paymasterAndData: v.paymasterAndData, signature: sg.userOpSignature,
					validAfter: v.validAfter, validUntil: v.validUntil
				};
				const r = await selfBundle(client, wallet, [op], chainId);
				const ev = r.events.find((e) => e.eventName === 'UserOperationEvent');
				must(lower(ev?.args.userOpHash ?? '') === lower(v.userOpHash), `vector op userOpHash on chain = ${v.userOpHash}`);
				ok &&= describeBundle(`vectors.json userOperation verbatim, signature "${sg.label}"`, r);
				await rpc(url, 'evm_revert', [snap]);
			}
		}
	} finally {
		if (proc) proc.kill();
	}
	console.log(ok ? '\nall anvil checks passed' : '\nSOME ANVIL CHECKS FAILED');
	return ok;
}

// ---------------------------------------------------------------------------
// Mode: relay (a self-hosted Vela relay beside a local chain)
// ---------------------------------------------------------------------------

async function runRelay() {
	const relay = process.env.RELAY_URL ?? 'http://127.0.0.1:4599';
	const chainRpc = process.env.CHAIN_RPC ?? 'http://127.0.0.1:8545';
	assertLocal(relay); assertLocal(chainRpc);
	const chainId = Number(await rpc(chainRpc, 'eth_chainId', []));
	// The relay answers -32000 "… temporarily unavailable" when its read of the chain failed (a forked
	// anvil fetching cold state can outlast the relay's 1 s RPC timeout); it then cools that RPC for
	// 30 s. Retry such answers a few times.
	const R = async (method, p) => {
		for (let attempt = 1; ; attempt++) {
			try { return await rpc(`${relay}/${chainId}`, method, p, { 'x-vela-rpc-url': chainRpc }); }
			catch (e) {
				if (attempt >= 4 || !/temporarily unavailable/.test(e.message)) throw e;
				console.log(`${method}: ${e.rpc?.message}; retrying in 35 s`);
				await sleep(35_000);
			}
		}
	};
	const chain = { id: chainId, name: 'local', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [chainRpc] } } };
	const client = createPublicClient({ chain, transport: http(chainRpc) });
	const now = async () => { const b = await client.getBlock(); return Math.max(Number(b.timestamp), Math.floor(Date.now() / 1000)); };
	const show = (label, x) => console.log(`${label}: ${JSON.stringify(x, (k, v) => typeof v === 'bigint' ? toHex(v) : v)}`);

	const k0 = newKey();
	const acct = deriveAccount([k0.publicKey]);
	console.log(`chain ${chainId}; fresh account ${acct.address}`);
	await rpc(chainRpc, 'anvil_setBalance', [acct.address, toHex(parseEther('1'))]);
	const recipient = privateKeyToAccount(bytesToHex(p256.utils.randomSecretKey())).address;

	const quote = await R('vela_getInBandGasQuote', [{ safeAddress: acct.address }]);
	show('vela_getInBandGasQuote', quote);
	// The quote is an array of rows, one per fee asset: { asset: "native" | "erc20", recipient, minimumAmount, … }.
	const nativeRow = quote.find((q) => q.asset === 'native');
	if (!nativeRow) throw new Error('the relay quoted no native fee asset');
	const feeRecipient = getAddress(nativeRow.recipient);
	const minimum = hexToBigInt(nativeRow.minimumAmount);

	const nonce = await client.readContract({ address: C.EntryPoint, abi: ABI, functionName: 'getNonce', args: [acct.address, 0n] });
	const validUntil = (await now()) + params.userOperation.lifetimeSeconds;
	const build = (fee, gas) => ({
		sender: acct.address, nonce, factory: acct.factory, factoryData: acct.factoryData,
		callData: callData([
			{ to: recipient, value: parseEther('0.01'), data: '0x' },
			{ to: feeRecipient, value: fee, data: '0x' }
		]),
		verificationGasLimit: gas.verificationGasLimit, callGasLimit: gas.callGasLimit, preVerificationGas: gas.preVerificationGas,
		maxPriorityFeePerGas: 0n, maxFeePerGas: 0n, paymasterAndData: '0x', validAfter: 0, validUntil
	});
	const wire = relayWire;
	// Estimate with a placeholder fee and a real signature over the placeholder (a correct-length signature).
	let op = build(minimum, { verificationGasLimit: 1_000_000n, callGasLimit: 200_000n, preVerificationGas: 100_000n });
	op.signature = signOp(op, chainId, acct, k0.privateKey);
	// A forked anvil fetches cold state from its upstream on first touch, which can outlast the
	// relay's 1 s per-request RPC timeout: warm it by simulating the same handleOps locally first.
	await client.call({ account: C.EntryPoint, to: C.EntryPoint,
		data: encodeFunctionData({ abi: ABI, functionName: 'handleOps', args: [[packOp(op)], C.EntryPoint] }) }).catch(() => {});
	const est = await R('eth_estimateUserOperationGas', [wire(op), C.EntryPoint]);
	show('eth_estimateUserOperationGas', est);
	const prices = await R('pimlico_getUserOperationGasPrice', []);
	show('pimlico_getUserOperationGasPrice', prices);
	const tier = 'standard';
	const gas = { verificationGasLimit: hexToBigInt(est.verificationGasLimit), callGasLimit: hexToBigInt(est.callGasLimit), preVerificationGas: hexToBigInt(est.preVerificationGas) };
	// services/vela-relay/docs/fees.md §3: pay settlementGas × inBandFeePerGas[tier] where the relay
	// publishes them; on a chain without settlementGas, 3 × the returned limits × max(cap, networkFeePerGas).
	let fee;
	if (est.settlementGas && prices[tier]?.inBandFeePerGas) {
		fee = hexToBigInt(est.settlementGas) * hexToBigInt(prices[tier].inBandFeePerGas);
	} else {
		const limits = gas.verificationGasLimit + gas.callGasLimit + gas.preVerificationGas;
		const cap = hexToBigInt(prices[tier].maxFeePerGas), r = hexToBigInt(prices[tier].networkFeePerGas ?? '0x0');
		fee = 3n * limits * (cap > r ? cap : r);
	}
	if (fee < minimum) fee = minimum;
	console.log(`in-band fee: ${fee} wei to ${feeRecipient}`);
	op = build(fee, gas);
	op.signature = signOp(op, chainId, acct, k0.privateKey);
	const hash = await R('eth_sendUserOperation', [wire(op), C.EntryPoint, tier]);
	console.log(`eth_sendUserOperation → ${hash} (client computed ${userOpHash(op, chainId)})`);
	for (let i = 0; i < 90; i++) {
		const rc = await R('eth_getUserOperationReceipt', [hash]).catch((e) => ({ error: e.message }));
		if (rc && !rc.error) {
			show('eth_getUserOperationReceipt', { success: rc.success, actualGasUsed: rc.actualGasUsed, actualGasCost: rc.actualGasCost, tx: rc.receipt?.transactionHash ?? rc.transactionHash });
			const okDone = rc.success === true && (await client.getBalance({ address: recipient })) === parseEther('0.01');
			console.log(okDone ? 'OK    relayed operation mined; recipient received 0.01 ETH' : 'FAIL  relayed operation did not do what it should');
			return okDone;
		}
		await sleep(2000);
	}
	console.log('FAIL  no receipt after 180 s');
	return false;
}

// ---------------------------------------------------------------------------

const mode = process.argv[2] ?? 'vectors';
const run = { vectors: runVectors, anvil: runAnvil, relay: runRelay }[mode];
if (!run) { console.error(`unknown mode ${mode}: vectors | anvil | relay`); process.exit(2); }
Promise.resolve(run()).then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(e); process.exit(1); });
