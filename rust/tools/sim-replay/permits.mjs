// Builds a corpus of permits inside transactions from Ethereum mainnet, for
// elume-core's permit tests (`inspect/permit_replay.rs`): successful
// transactions that set an allowance of their own sender's by a permit or
// through Permit2, each turned into the request a wallet would show
// (eth_sendTransaction), to be run through Inspect at its own position.
//
// Kinds, most recent first, at most `--per` of each:
//   permit2-approve  Permit2's approve(token, spender, amount, expiration), sent to Permit2
//   permit2-permit   Permit2's permit(owner, PermitSingle | PermitBatch, signature), sent to Permit2
//   permit2-router   a Permit2 Permit event from a call to another contract (a router's own permit command)
//   token-permit     an EIP-2612 or DAI permit, alone or inside a router's call, for the sender's tokens
// For each, what the chain recorded, from the receipt: the allowances its
// events set for the sender (Permit2's Approval and Permit events; the
// token's own Approval events), for the test to compare with Inspect's.
//
// usage: node rust/tools/sim-replay/permits.mjs <out.json> [--per 3] [--blocks 400]
import fs from 'node:fs';
import path from 'node:path';
import { id } from 'ethers';

const args = process.argv.slice(2);
const out = args[0];
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? args[i + 1] : fallback;
};
if (!out) throw new Error('usage: permits.mjs <out.json> [--per 3] [--blocks 400]');
const per = Number(opt('per', 3));
const blocks = Number(opt('blocks', 400));
const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
async function rpc(method, params) {
	for (let attempt = 0; ; attempt++) {
		try {
			const r = await fetch(`https://eth-mainnet.g.alchemy.com/v2/${key}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
			});
			const a = await r.json();
			if (a.error) throw new Error(`${method}: ${a.error.message}`);
			return a.result;
		} catch (e) {
			// The URL holds the key: only the method is ever reported.
			if (attempt >= 6) throw new Error(`${method}: ${e.message}`, { cause: e });
			await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
		}
	}
}

const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
const sel = (signature) => id(signature).slice(0, 10);
const PERMIT2_APPROVE = sel('approve(address,address,uint160,uint48)');
const PERMIT2_PERMITS = [
	sel('permit(address,((address,uint160,uint48,uint48),address,uint256),bytes)'),
	sel('permit(address,((address,uint160,uint48,uint48)[],address,uint256),bytes)')
];
const TOKEN_PERMITS = [
	sel('permit(address,address,uint256,uint256,uint8,bytes32,bytes32)'),
	sel('permit(address,address,uint256,uint256,bool,uint8,bytes32,bytes32)'),
	sel('selfPermit(address,uint256,uint256,uint8,bytes32,bytes32)'),
	sel('selfPermitIfNecessary(address,uint256,uint256,uint8,bytes32,bytes32)'),
	sel('selfPermitAllowed(address,uint256,uint256,uint8,bytes32,bytes32)'),
	sel('selfPermitAllowedIfNecessary(address,uint256,uint256,uint8,bytes32,bytes32)')
];
const T = {
	approval: id('Approval(address,address,uint256)'),
	p2Approval: id('Approval(address,address,address,uint160,uint48)'),
	p2Permit: id('Permit(address,address,address,uint160,uint48,uint48)')
};
const word = (data, i) => BigInt('0x' + (data.slice(2 + 64 * i, 66 + 64 * i) || '0'));
const topicAddress = (t) => '0x' + t.slice(26);

/** The allowances the receipt's events set for `owner`. */
function recorded(receipt, owner) {
	const out = [];
	for (const l of receipt.logs) {
		const [t0, t1, t2, t3] = l.topics;
		if (l.address.toLowerCase() === PERMIT2 && (t0 === T.p2Approval || t0 === T.p2Permit) && l.topics.length === 4) {
			if (topicAddress(t1) !== owner) continue;
			out.push({
				kind: 'permit2',
				token: topicAddress(t2),
				spender: topicAddress(t3),
				amount: word(l.data, 0).toString(),
				expiration: word(l.data, 1).toString()
			});
		} else if (t0 === T.approval && l.topics.length === 3 && l.data.length === 66) {
			if (topicAddress(t1) !== owner) continue;
			out.push({ kind: 'token', token: l.address.toLowerCase(), spender: topicAddress(t2), amount: word(l.data, 0).toString() });
		}
	}
	return out;
}

function kindOf(tx, receipt, from) {
	const to = tx.to?.toLowerCase();
	const selector = tx.input.slice(0, 10);
	const events = recorded(receipt, from);
	if (to === PERMIT2 && selector === PERMIT2_APPROVE) return 'permit2-approve';
	if (to === PERMIT2 && PERMIT2_PERMITS.includes(selector)) return 'permit2-permit';
	const permitted = receipt.logs.some(
		(l) => l.address.toLowerCase() === PERMIT2 && l.topics[0] === T.p2Permit && topicAddress(l.topics[1]) === from
	);
	if (to !== PERMIT2 && permitted) return 'permit2-router';
	// A token permit's selector anywhere in the call (direct, or in a router's multicall).
	const carries = TOKEN_PERMITS.some((s) => tx.input.includes(s.slice(2)));
	if (carries && events.some((e) => e.kind === 'token')) return 'token-permit';
	return null;
}

const head = Number(await rpc('eth_blockNumber', []));
const counts = {};
const cases = [];
const want = ['permit2-approve', 'permit2-permit', 'permit2-router', 'token-permit'];
for (let b = head; b > head - blocks && want.some((k) => (counts[k] ?? 0) < per); b--) {
	const block = await rpc('eth_getBlockByNumber', ['0x' + b.toString(16), true]);
	const receipts = await rpc('eth_getBlockReceipts', ['0x' + b.toString(16)]);
	const byHash = new Map(receipts.map((r) => [r.transactionHash, r]));
	for (const tx of block.transactions) {
		const receipt = byHash.get(tx.hash);
		if (!receipt || receipt.status !== '0x1' || !tx.to) continue;
		// Only plain calls: a type-4 transaction is the delegation corpus's.
		if (tx.type === '0x4') continue;
		const from = tx.from.toLowerCase();
		const kind = kindOf(tx, receipt, from);
		if (!kind || (counts[kind] ?? 0) >= per) continue;
		counts[kind] = (counts[kind] ?? 0) + 1;
		cases.push({
			id: `${kind}-${counts[kind]}`,
			kind,
			chainId: 1,
			tx: tx.hash,
			block: b,
			index: Number(tx.transactionIndex),
			recorded: recorded(receipt, from),
			request: {
				method: 'eth_sendTransaction',
				params: [{ from, to: tx.to.toLowerCase(), value: tx.value, data: tx.input, chainId: '0x1' }]
			}
		});
		process.stderr.write(`  + ${kind}-${counts[kind]}: ${tx.hash} (block ${b})\n`);
	}
}
fs.writeFileSync(
	out,
	JSON.stringify({ source: 'rust/tools/sim-replay/permits.mjs', head, blocks, cases }, null, 2) + '\n'
);
process.stderr.write(`wrote ${cases.length} cases: ${JSON.stringify(counts)}\n`);
