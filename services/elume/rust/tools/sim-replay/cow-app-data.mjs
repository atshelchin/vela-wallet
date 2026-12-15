// CoW Protocol orders settled on Ethereum mainnet, with their app data, for
// elume-core's app data tests (`inspect/app_data.rs`): recent Trade events of
// the settlement contract, each order fetched from CoW's API, rebuilt as the
// GPv2Order typed data its owner signed (kept only if the owner's EIP-712
// signature recovers from it), and its app data document's exact bytes.
// Kinds, at most `--per` of each: hooks with a permit, other pre-hooks,
// post-hooks, no hooks, the zero appData.
//
// usage: node rust/tools/sim-replay/cow-app-data.mjs <out.json> [--per 2] [--blocks 3000]
import fs from 'node:fs';
import path from 'node:path';
import { AbiCoder, TypedDataEncoder, id, keccak256, recoverAddress, toUtf8Bytes } from 'ethers';

const args = process.argv.slice(2);
const out = args[0];
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? args[i + 1] : fallback;
};
if (!out) throw new Error('usage: cow-app-data.mjs <out.json> [--per 2] [--blocks 3000]');
const per = Number(opt('per', 2));
const blocks = Number(opt('blocks', 3000));
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
async function rpc(method, params) {
	const r = await fetch(`https://eth-mainnet.g.alchemy.com/v2/${key}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
	});
	const a = await r.json();
	if (a.error) throw new Error(`${method}: ${a.error.message}`);
	return a.result;
}

const SETTLEMENT = '0x9008D19f58AAbD9eD0D60971565AA8510560ab41';
const ORDER = [
	{ name: 'sellToken', type: 'address' },
	{ name: 'buyToken', type: 'address' },
	{ name: 'receiver', type: 'address' },
	{ name: 'sellAmount', type: 'uint256' },
	{ name: 'buyAmount', type: 'uint256' },
	{ name: 'validTo', type: 'uint32' },
	{ name: 'appData', type: 'bytes32' },
	{ name: 'feeAmount', type: 'uint256' },
	{ name: 'kind', type: 'string' },
	{ name: 'partiallyFillable', type: 'bool' },
	{ name: 'sellTokenBalance', type: 'string' },
	{ name: 'buyTokenBalance', type: 'string' }
];
const domain = { name: 'Gnosis Protocol', version: 'v2', chainId: 1, verifyingContract: SETTLEMENT };

function kindOf(o) {
	if (/^0x0{64}$/.test(o.appData)) return 'zero';
	let doc;
	try {
		doc = JSON.parse(o.fullAppData);
	} catch {
		return null;
	}
	const h = doc?.metadata?.hooks ?? {};
	const all = [...(h.pre ?? []), ...(h.post ?? [])];
	if (all.some((x) => x.callData?.startsWith('0xd505accf') || x.callData?.startsWith('0x8fcbaf0c'))) return 'permit-hook';
	if ((h.pre ?? []).length > 0) return 'pre-hook';
	if ((h.post ?? []).length > 0) return 'post-hook';
	return 'no-hooks';
}

const head = Number(await rpc('eth_blockNumber', []));
const coder = AbiCoder.defaultAbiCoder();
const counts = {};
const cases = [];
const want = ['permit-hook', 'pre-hook', 'post-hook', 'no-hooks', 'zero'];
for (let to = head; to > head - blocks && want.some((k) => (counts[k] ?? 0) < per); to -= 500) {
	const logs = await rpc('eth_getLogs', [
		{
			address: SETTLEMENT,
			topics: [id('Trade(address,address,address,uint256,uint256,uint256,bytes)')],
			fromBlock: '0x' + (to - 499).toString(16),
			toBlock: '0x' + to.toString(16)
		}
	]);
	for (const l of logs.reverse()) {
		const [, , , , , uid] = coder.decode(['address', 'address', 'uint256', 'uint256', 'uint256', 'bytes'], l.data);
		const r = await fetch(`https://api.cow.fi/mainnet/api/v1/orders/${uid}`);
		if (r.status !== 200) continue;
		const o = await r.json();
		if (o.signingScheme !== 'eip712' || typeof o.fullAppData !== 'string') continue;
		const kind = kindOf(o);
		if (!kind || (counts[kind] ?? 0) >= per) continue;
		const message = {
			sellToken: o.sellToken,
			buyToken: o.buyToken,
			receiver: o.receiver ?? '0x0000000000000000000000000000000000000000',
			sellAmount: o.sellAmount,
			buyAmount: o.buyAmount,
			validTo: o.validTo,
			appData: o.appData,
			feeAmount: o.feeAmount,
			kind: o.kind,
			partiallyFillable: o.partiallyFillable,
			sellTokenBalance: o.sellTokenBalance,
			buyTokenBalance: o.buyTokenBalance
		};
		const digest = TypedDataEncoder.hash(domain, { Order: ORDER }, message);
		let signer;
		try {
			signer = recoverAddress(digest, o.signature).toLowerCase();
		} catch {
			continue;
		}
		if (signer !== o.owner.toLowerCase()) continue;
		// The document's bytes hash to the signed appData (the zero hash has none).
		const hashes = keccak256(toUtf8Bytes(o.fullAppData)) === o.appData;
		if (kind !== 'zero' && !hashes) continue;
		counts[kind] = (counts[kind] ?? 0) + 1;
		cases.push({
			id: `${kind}-${counts[kind]}`,
			kind,
			uid,
			tx: l.transactionHash,
			signer,
			digest,
			typed: {
				types: {
					EIP712Domain: [
						{ name: 'name', type: 'string' },
						{ name: 'version', type: 'string' },
						{ name: 'chainId', type: 'uint256' },
						{ name: 'verifyingContract', type: 'address' }
					],
					Order: ORDER
				},
				primaryType: 'Order',
				domain,
				message
			},
			// CoW's API for the zero hash serves "{}", a convention: kept to test it is not taken as the document.
			fullAppData: o.fullAppData
		});
		process.stderr.write(`  + ${kind}-${counts[kind]}: ${uid.slice(0, 18)}…\n`);
	}
}
fs.writeFileSync(out, JSON.stringify({ source: 'rust/tools/sim-replay/cow-app-data.mjs', head, cases }, null, 1) + '\n');
process.stderr.write(`wrote ${cases.length} cases: ${JSON.stringify(counts)}\n`);
