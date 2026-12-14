// Rebuilds the signature requests of historical attacks from chain data,
// for elume-core's incident tests. Each incident names the transaction that
// used the victims' signature(s); the request they were asked to sign is
// rebuilt from its calldata and the state at its block, and the rebuild is
// verified, never assumed:
//
//   safe:        the SafeTx hash computed from the rebuilt typed data must
//                equal the txHash the Safe emitted (ExecutionSuccess/Failure).
//   permit:      an EIP-2612 or DAI permit() call inside the transaction (found
//                in its call trace); the domain must equal the token's own
//                DOMAIN_SEPARATOR() at the block, and v,r,s must recover to
//                the owner over the rebuilt digest.
//   permit2:     a Permit2 permit / permitTransferFrom call (any of its
//                single, batch and witness forms); the signature must recover
//                to the owner.
//   seaport:     a Seaport fulfilment; the order and counter rebuilt, and the
//                signature must recover to the offerer.
//   transaction: the mined transaction itself (approve, setApprovalForAll,
//                an upgrade…), as eth_sendTransaction.
//
// Writes one JSON file per incident: the request (eth_signTypedData_v4 or
// eth_sendTransaction) and `rebuild_verification`: how the chain proves it is
// exactly what was signed and used. That the transaction belongs to the
// incident named (`attribution`, with its sources) is not proven here: it is
// added to each fixture from the incident list's `annotations`.
//
// Hashes and incidents: rust/README.md, "Historical attacks".
//
// usage: node rust/tools/sim-replay/incidents.mjs rust/tools/sim-replay/incidents.json <out dir>
import fs from 'node:fs';
import path from 'node:path';
import { Interface, Signature, TypedDataEncoder, getAddress, recoverAddress, id } from 'ethers';

const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
// The chain an incident is on (Ethereum by default).
const NETWORKS = { 1: 'eth-mainnet', 42161: 'arb-mainnet', 56: 'bnb-mainnet' };
let chainId = 1;
async function rpc(method, params) {
	const url = `https://${NETWORKS[chainId]}.g.alchemy.com/v2/${key}`;
	for (let attempt = 0; ; attempt++) {
		try {
			const r = await (
				await fetch(url, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
				})
			).json();
			if (r.error) throw new Error(`${method}: ${r.error.message}`);
			return r.result;
		} catch (e) {
			if (attempt >= 4) throw e;
			await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
		}
	}
}

const safeAbi = new Interface([
	'function execTransaction(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,bytes signatures)',
	'function nonce() view returns (uint256)',
	'function VERSION() view returns (string)',
	'function getOwners() view returns (address[])',
	'event ExecutionSuccess(bytes32 txHash, uint256 payment)',
	'event ExecutionFailure(bytes32 txHash, uint256 payment)'
]);
const call = async (to, data, block) => rpc('eth_call', [{ to, data }, block]);

async function safe(incident) {
	const tx0 = await rpc('eth_getTransactionByHash', [incident.tx]);
	const receipt = await rpc('eth_getTransactionReceipt', [incident.tx]);
	// The execTransaction call, at the top or inside the attacker's own
	// contract (Radiant's was in a multicall): found in the call trace.
	const execSel = safeAbi.getFunction('execTransaction').selector;
	const frame = (await frames(incident.tx)).find((f) => (f.input ?? '').toLowerCase().startsWith(execSel) && !f.error);
	if (!frame) throw new Error('no execTransaction in the transaction');
	const tx = { ...tx0, to: getAddress(frame.to), input: frame.input };
	const parsed = safeAbi.parseTransaction({ data: tx.input });
	const parent = '0x' + (Number(tx.blockNumber) - 1).toString(16);
	const nonce = safeAbi.decodeFunctionResult('nonce', await call(tx.to, safeAbi.encodeFunctionData('nonce'), parent))[0];
	const version = safeAbi.decodeFunctionResult('VERSION', await call(tx.to, safeAbi.encodeFunctionData('VERSION'), parent))[0];
	const [to, value, data, operation, safeTxGas, baseGas, gasPrice, gasToken, refundReceiver] = parsed.args;
	// The request is shown as one owner would see it: the Safe's first owner
	// at the block before (which owners actually signed is not established).
	const owners = safeAbi.decodeFunctionResult('getOwners', await call(tx.to, safeAbi.encodeFunctionData('getOwners'), parent))[0];
	// Safe 1.3.0 and later sign (chainId, verifyingContract); earlier
	// versions only verifyingContract (as their own code says: the rebuilt
	// hash is checked against the one the Safe emitted).
	const [major, minor] = version.split('.').map(Number);
	const withChain = major > 1 || (major === 1 && minor >= 3);
	const types = {
		EIP712Domain: [
			...(withChain ? [{ name: 'chainId', type: 'uint256' }] : []),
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
	const domain = withChain ? { chainId, verifyingContract: tx.to } : { verifyingContract: tx.to };
	const message = {
		to,
		value: value.toString(),
		data,
		operation: Number(operation),
		safeTxGas: safeTxGas.toString(),
		baseGas: baseGas.toString(),
		gasPrice: gasPrice.toString(),
		gasToken,
		refundReceiver,
		nonce: nonce.toString()
	};
	const rest = { ...types };
	delete rest.EIP712Domain;
	const digest = TypedDataEncoder.hash(domain, rest, message);
	const emitted = receipt.logs
		.filter((l) => l.address.toLowerCase() === tx.to.toLowerCase())
		.map((l) => {
			try {
				return safeAbi.parseLog(l);
			} catch {
				return null;
			}
		})
		.find((l) => l?.name === 'ExecutionSuccess' || l?.name === 'ExecutionFailure');
	const verified = emitted?.args.txHash === digest;
	if (!verified) throw new Error(`rebuilt SafeTx hash ${digest} is not the emitted ${emitted?.args.txHash}`);
	return {
		request: {
			method: 'eth_signTypedData_v4',
			params: [owners[0], JSON.stringify({ types, primaryType: 'SafeTx', domain, message })]
		},
		digest,
		rebuild_verification: `the SafeTx hash rebuilt here (${digest}) is the txHash the Safe ${tx.to} (version ${version}) emitted in ${incident.tx} (${emitted.name})`,
		block: Number(tx.blockNumber)
	};
}

// --- Calls inside a transaction, from its call trace --------------------------
async function frames(hash) {
	const top = await rpc('debug_traceTransaction', [hash, { tracer: 'callTracer' }]);
	const out = [];
	const walk = (c) => {
		out.push(c);
		for (const x of c.calls ?? []) walk(x);
	};
	walk(top);
	return out;
}
const sel = (signature) => id(signature).slice(0, 10);
const findFrame = (all, signatures) =>
	all.find((f) => signatures.some((s) => (f.input ?? '').toLowerCase().startsWith(sel(s))) && !f.error);
const sigOf = (v, r, s) => Signature.from({ v: Number(v), r, s }).serialized;
const verifyRecovers = (digest, signature, owner) => {
	const who = recoverAddress(digest, signature);
	if (who.toLowerCase() !== owner.toLowerCase()) throw new Error(`the signature recovers to ${who}, not ${owner}`);
	return who;
};
const DOMAIN = (fields) =>
	[
		['name', 'string'],
		['version', 'string'],
		['chainId', 'uint256'],
		['verifyingContract', 'address'],
		['salt', 'bytes32']
	]
		.filter(([n]) => n in fields)
		.map(([name, type]) => ({ name, type }));
const blockOf = (tx) => '0x' + (Number(tx.blockNumber) - 1).toString(16);

async function permit(incident) {
	const tx = await rpc('eth_getTransactionByHash', [incident.tx]);
	const all = await frames(incident.tx);
	const EIP2612 = 'permit(address,address,uint256,uint256,uint8,bytes32,bytes32)';
	const DAI = 'permit(address,address,uint256,uint256,bool,uint8,bytes32,bytes32)';
	const f = findFrame(all, [EIP2612, DAI]);
	if (!f) throw new Error('no permit() call in the transaction');
	const token = getAddress(f.to);
	const dai = f.input.toLowerCase().startsWith(sel(DAI));
	const abi = new Interface([`function ${dai ? DAI : EIP2612}`, 'function DOMAIN_SEPARATOR() view returns (bytes32)', 'function name() view returns (string)', 'function version() view returns (string)', 'function nonces(address) view returns (uint256)']);
	const a = abi.decodeFunctionData('permit', f.input);
	const at = blockOf(tx);
	const separator = abi.decodeFunctionResult('DOMAIN_SEPARATOR', await call(token, abi.encodeFunctionData('DOMAIN_SEPARATOR'), at))[0];
	const name = abi.decodeFunctionResult('name', await call(token, abi.encodeFunctionData('name'), at))[0];
	const owner = a[0];
	const nonce = dai ? a[2] : abi.decodeFunctionResult('nonces', await call(token, abi.encodeFunctionData('nonces', [owner]), at))[0];
	// The domain whose separator is the token's own: with or without a version.
	let domain;
	for (const version of [undefined, '1', '2']) {
		const d = { name, ...(version ? { version } : {}), chainId, verifyingContract: token };
		if (TypedDataEncoder.hashDomain(d) === separator) domain = d;
	}
	if (!domain) throw new Error(`no domain of ${name} gives the token's DOMAIN_SEPARATOR()`);
	const types = dai
		? { Permit: [{ name: 'holder', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'nonce', type: 'uint256' }, { name: 'expiry', type: 'uint256' }, { name: 'allowed', type: 'bool' }] }
		: { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] };
	const message = dai
		? { holder: owner, spender: a[1], nonce: a[2].toString(), expiry: a[3].toString(), allowed: a[4] }
		: { owner, spender: a[1], value: a[2].toString(), nonce: nonce.toString(), deadline: a[3].toString() };
	const digest = TypedDataEncoder.hash(domain, types, message);
	const [v, r, s] = dai ? [a[5], a[6], a[7]] : [a[4], a[5], a[6]];
	verifyRecovers(digest, sigOf(v, r, s), owner);
	return {
		request: { method: 'eth_signTypedData_v4', params: [owner, JSON.stringify({ types: { EIP712Domain: DOMAIN(domain), ...types }, primaryType: 'Permit', domain, message })] },
		digest,
		rebuild_verification: `the permit's v,r,s in ${incident.tx} recover to the owner ${owner} over the digest rebuilt here (${digest}), whose domain equals ${name}'s own DOMAIN_SEPARATOR() at block ${Number(tx.blockNumber) - 1}`,
		block: Number(tx.blockNumber)
	};
}

const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const P2 = {
	single: 'permit(address,((address,uint160,uint48,uint48),address,uint256),bytes)',
	batch: 'permit(address,((address,uint160,uint48,uint48)[],address,uint256),bytes)',
	transfer: 'permitTransferFrom(((address,uint256),uint256,uint256),(address,uint256),address,bytes)',
	batchTransfer: 'permitTransferFrom(((address,uint256)[],uint256,uint256),(address,uint256)[],address,bytes)'
};
async function permit2(incident) {
	const tx = await rpc('eth_getTransactionByHash', [incident.tx]);
	const all = await frames(incident.tx);
	const f = all.find((x) => x.to?.toLowerCase() === PERMIT2.toLowerCase() && !x.error && Object.values(P2).some((s) => x.input.toLowerCase().startsWith(sel(s))));
	if (!f) throw new Error('no Permit2 permit or permitTransferFrom call in the transaction');
	const kind = Object.entries(P2).find(([, s]) => f.input.toLowerCase().startsWith(sel(s)))[0];
	const abi = new Interface([`function ${P2[kind]}`]);
	const a = abi.parseTransaction({ data: f.input }).args;
	const domain = { name: 'Permit2', chainId, verifyingContract: PERMIT2 };
	const details = [{ name: 'token', type: 'address' }, { name: 'amount', type: 'uint160' }, { name: 'expiration', type: 'uint48' }, { name: 'nonce', type: 'uint48' }];
	const tp = [{ name: 'token', type: 'address' }, { name: 'amount', type: 'uint256' }];
	let types, message, primaryType, owner, signature;
	const d = (x) => ({ token: x[0], amount: x[1].toString(), expiration: x[2].toString(), nonce: x[3].toString() });
	if (kind === 'single' || kind === 'batch') {
		[owner, , signature] = a;
		const p = a[1];
		primaryType = kind === 'single' ? 'PermitSingle' : 'PermitBatch';
		types = { [primaryType]: [{ name: 'details', type: kind === 'single' ? 'PermitDetails' : 'PermitDetails[]' }, { name: 'spender', type: 'address' }, { name: 'sigDeadline', type: 'uint256' }], PermitDetails: details };
		message = { details: kind === 'single' ? d(p[0]) : p[0].map(d), spender: p[1], sigDeadline: p[2].toString() };
	} else {
		const [p, , o, sig] = a;
		owner = o;
		signature = sig;
		primaryType = kind === 'transfer' ? 'PermitTransferFrom' : 'PermitBatchTransferFrom';
		const perm = (x) => ({ token: x[0], amount: x[1].toString() });
		types = { [primaryType]: [{ name: 'permitted', type: kind === 'transfer' ? 'TokenPermissions' : 'TokenPermissions[]' }, { name: 'spender', type: 'address' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }], TokenPermissions: tp };
		// The spender is whoever called Permit2 (it is signed as msg.sender).
		message = { permitted: kind === 'transfer' ? perm(p[0]) : p[0].map(perm), spender: getAddress(f.from), nonce: p[1].toString(), deadline: p[2].toString() };
	}
	const digest = TypedDataEncoder.hash(domain, types, message);
	verifyRecovers(digest, signature, owner);
	return {
		request: { method: 'eth_signTypedData_v4', params: [owner, JSON.stringify({ types: { EIP712Domain: DOMAIN(domain), ...types }, primaryType, domain, message })] },
		digest,
		rebuild_verification: `the signature Permit2 accepted in ${incident.tx} recovers to the owner ${owner} over the ${primaryType} digest rebuilt here (${digest})`,
		block: Number(tx.blockNumber)
	};
}

const SEAPORT_PARAMS =
	'(address offerer,address zone,(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)[] offer,(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 totalOriginalConsiderationItems)';
const seaportAbi = new Interface([
	`function fulfillOrder((${SEAPORT_PARAMS} parameters,bytes signature) order,bytes32 fulfillerConduitKey)`,
	`function fulfillAdvancedOrder((${SEAPORT_PARAMS} parameters,uint120 numerator,uint120 denominator,bytes signature,bytes extraData) advancedOrder,(uint256 orderIndex,uint8 side,uint256 index,uint256 identifier,bytes32[] criteriaProof)[] criteriaResolvers,bytes32 fulfillerConduitKey,address recipient)`,
	`function matchOrders((${SEAPORT_PARAMS} parameters,bytes signature)[] orders,((uint256 orderIndex,uint256 itemIndex)[] offerComponents,(uint256 orderIndex,uint256 itemIndex)[] considerationComponents)[] fulfillments)`,
	`function matchAdvancedOrders((${SEAPORT_PARAMS} parameters,uint120 numerator,uint120 denominator,bytes signature,bytes extraData)[] orders,(uint256 orderIndex,uint8 side,uint256 index,uint256 identifier,bytes32[] criteriaProof)[] criteriaResolvers,((uint256 orderIndex,uint256 itemIndex)[] offerComponents,(uint256 orderIndex,uint256 itemIndex)[] considerationComponents)[] fulfillments,address recipient)`,
	'function getCounter(address) view returns (uint256)',
	'function information() view returns (string version,bytes32 domainSeparator,address conduitController)',
	'event OrderFulfilled(bytes32 orderHash,address indexed offerer,address indexed zone,address recipient,(uint8 itemType,address token,uint256 identifier,uint256 amount)[] offer,(uint8 itemType,address token,uint256 identifier,uint256 amount,address recipient)[] consideration)'
]);
async function seaport(incident) {
	const tx = await rpc('eth_getTransactionByHash', [incident.tx]);
	const receipt = await rpc('eth_getTransactionReceipt', [incident.tx]);
	const all = await frames(incident.tx);
	const names = ['fulfillOrder', 'fulfillAdvancedOrder', 'matchOrders', 'matchAdvancedOrders'];
	let found;
	for (const f of all) {
		if (f.error) continue;
		let parsed;
		try {
			parsed = seaportAbi.parseTransaction({ data: f.input });
		} catch {
			continue;
		}
		if (!parsed || !names.includes(parsed.name)) continue;
		const orders = parsed.name.startsWith('match') ? parsed.args[0] : [parsed.args[0]];
		// The victim's order: the offerer named, or (`auto`) the order giving the most items.
		const victim =
			incident.victim === 'auto'
				? [...orders].sort((a, b) => b.parameters.offer.length - a.parameters.offer.length)[0]
				: orders.find((o) => o.parameters.offerer.toLowerCase() === incident.victim.toLowerCase());
		if (victim) found = { seaport: getAddress(f.to), order: victim };
	}
	if (!found) throw new Error(`no Seaport order by ${incident.victim} in the transaction`);
	const at = blockOf(tx);
	const p = found.order.parameters;
	const counter = seaportAbi.decodeFunctionResult('getCounter', await call(found.seaport, seaportAbi.encodeFunctionData('getCounter', [p.offerer]), at))[0];
	const info = seaportAbi.decodeFunctionResult('information', await call(found.seaport, seaportAbi.encodeFunctionData('information'), at));
	const domain = { name: 'Seaport', version: info.version, chainId, verifyingContract: found.seaport };
	if (TypedDataEncoder.hashDomain(domain) !== info.domainSeparator) throw new Error("the rebuilt domain is not Seaport's own");
	const item = [{ name: 'itemType', type: 'uint8' }, { name: 'token', type: 'address' }, { name: 'identifierOrCriteria', type: 'uint256' }, { name: 'startAmount', type: 'uint256' }, { name: 'endAmount', type: 'uint256' }];
	const types = {
		OrderComponents: [
			{ name: 'offerer', type: 'address' }, { name: 'zone', type: 'address' }, { name: 'offer', type: 'OfferItem[]' },
			{ name: 'consideration', type: 'ConsiderationItem[]' }, { name: 'orderType', type: 'uint8' }, { name: 'startTime', type: 'uint256' },
			{ name: 'endTime', type: 'uint256' }, { name: 'zoneHash', type: 'bytes32' }, { name: 'salt', type: 'uint256' },
			{ name: 'conduitKey', type: 'bytes32' }, { name: 'counter', type: 'uint256' }
		],
		OfferItem: item,
		ConsiderationItem: [...item, { name: 'recipient', type: 'address' }]
	};
	const it = (x) => ({ itemType: Number(x.itemType), token: x.token, identifierOrCriteria: x.identifierOrCriteria.toString(), startAmount: x.startAmount.toString(), endAmount: x.endAmount.toString() });
	const message = {
		offerer: p.offerer, zone: p.zone, offer: p.offer.map(it), consideration: p.consideration.map((c) => ({ ...it(c), recipient: c.recipient })),
		orderType: Number(p.orderType), startTime: p.startTime.toString(), endTime: p.endTime.toString(), zoneHash: p.zoneHash,
		salt: p.salt.toString(), conduitKey: p.conduitKey, counter: counter.toString()
	};
	const orderHash = TypedDataEncoder.from(types).hash(message);
	const emitted = receipt.logs
		.map((l) => { try { return seaportAbi.parseLog(l); } catch { return null; } })
		.filter((l) => l?.name === 'OrderFulfilled')
		.map((l) => l.args.orderHash);
	if (!emitted.includes(orderHash)) throw new Error(`the rebuilt order hash ${orderHash} was not fulfilled in the transaction`);
	const digest = TypedDataEncoder.hash(domain, types, message);
	const sig = found.order.signature;
	const how = sig.length === 132 ? (verifyRecovers(digest, sig, p.offerer), 'and its signature recovers to the offerer') : '(a bulk or contract signature: its recovery is not checked here)';
	return {
		request: { method: 'eth_signTypedData_v4', params: [p.offerer, JSON.stringify({ types: { EIP712Domain: DOMAIN(domain), ...types }, primaryType: 'OrderComponents', domain, message })] },
		digest,
		rebuild_verification: `the order rebuilt here hashes to ${orderHash}, an order Seaport ${info.version} fulfilled in ${incident.tx}, ${how}`,
		block: Number(tx.blockNumber)
	};
}

async function transaction(incident) {
	const tx = await rpc('eth_getTransactionByHash', [incident.tx]);
	const receipt = await rpc('eth_getTransactionReceipt', [incident.tx]);
	const request = { from: tx.from, to: tx.to, value: tx.value, data: tx.input, chainId: '0x' + chainId.toString(16), nonce: tx.nonce };
	if (tx.authorizationList?.length) request.authorizationList = tx.authorizationList;
	return {
		request: { method: 'eth_sendTransaction', params: [request] },
		digest: null,
		rebuild_verification: `the transaction ${incident.tx} itself, as mined in block ${Number(tx.blockNumber)} (status ${receipt.status})`,
		block: Number(tx.blockNumber)
	};
}

const [incidentsFile, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const incidents = JSON.parse(fs.readFileSync(incidentsFile, 'utf8'));
for (const incident of incidents) {
	try {
		chainId = incident.chainId ?? 1;
		const built = { safe, permit, permit2, seaport, transaction }[incident.kind];
		if (!built) throw new Error(`no rebuilder for ${incident.kind}`);
		const out = await built(incident);
		fs.writeFileSync(
			path.join(outDir, `${incident.id}.json`),
			JSON.stringify({ ...incident, ...out, ...(incident.annotations ?? {}) }, null, 2) + '\n'
		);
		console.log(`OK   ${incident.id}: ${out.rebuild_verification}`);
	} catch (e) {
		console.log(`FAIL ${incident.id}: ${e.message}`);
	}
}
