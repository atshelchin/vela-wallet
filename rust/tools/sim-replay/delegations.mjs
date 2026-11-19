// Builds a corpus of EIP-7702 delegations from Ethereum mainnet, for
// elume-core's delegation tests (`inspect/delegation_replay.rs`): type-4
// transactions whose sender signed its own authorization, each turned into
// the request a wallet would show (eth_sendTransaction with the
// authorization unsigned), so Inspect can be run on it at its own position,
// blind to what the delegate is.
//
// Each authorization's signer is recovered (EIP-7702's hash); those for
// chain 1 or every chain (0) are kept. One the sender signed itself is
// shown as the request it sent; one another address sponsored (as an
// attacker holding a leaked key does) is shown as the account delegating
// itself, with the sponsor's call if it was to the account (an
// initialization, often) and no ETH: the delegate and the account's state
// are real, the request is constructed (`sponsored: true`). For every delegate: its code at the block (size,
// hash) and Sourcify's verification (name and match), as labels for the
// test, never shown to Inspect. At most `--per` cases per delegate, most
// recent first, so no one wallet fills the corpus.
//
// usage: node rust/tools/sim-replay/delegations.mjs <out.json> --scan <type4.json> [--per 2] [--max 40]
import fs from 'node:fs';
import path from 'node:path';
import { keccak256, verifyAuthorization } from 'ethers';

const args = process.argv.slice(2);
const out = args[0];
const opt = (name, fallback) => {
	const i = args.indexOf(`--${name}`);
	return i > 0 ? args[i + 1] : fallback;
};
const scanFile = opt('scan');
if (!out || !scanFile) throw new Error('usage: delegations.mjs <out.json> --scan <type4.json> [--per 2] [--max 40]');
const per = Number(opt('per', 2));
const max = Number(opt('max', 40));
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
			if (attempt >= 6) throw e;
			await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
		}
	}
}
async function sourcify(address) {
	try {
		const r = await fetch(`https://sourcify.dev/server/v2/contract/1/${address}?fields=compilation`);
		if (r.status !== 200) return { match: null };
		const j = await r.json();
		return { match: j.match ?? null, name: j.compilation?.name ?? null };
	} catch {
		return { match: null };
	}
}

const scan = JSON.parse(fs.readFileSync(scanFile, 'utf8'));
const byDelegate = {};
const cases = [];
const delegates = {};
let sponsored = 0;
let otherChain = 0;
for (const t of scan.txs) {
	if (cases.length >= max) break;
	const tx = await rpc('eth_getTransactionByHash', [t.hash]);
	if (!tx?.to) continue;
	const own = [];
	let authority = null;
	for (const a of tx.authorizationList ?? []) {
		const chain = Number(a.chainId);
		const auth = { address: a.address, nonce: BigInt(a.nonce), chainId: BigInt(a.chainId) };
		let signer;
		try {
			signer = verifyAuthorization(auth, { r: a.r, s: a.s, yParity: Number(a.yParity) });
		} catch {
			continue;
		}
		if (chain !== 0 && chain !== 1) {
			otherChain++;
			continue;
		}
		// One authority per case: the first one met.
		authority ??= signer.toLowerCase();
		if (signer.toLowerCase() !== authority) continue;
		own.push({ address: a.address.toLowerCase(), chainId: chain });
	}
	if (own.length === 0) continue;
	const self = authority === tx.from.toLowerCase();
	if (!self) sponsored++;
	const delegate = own[own.length - 1].address;
	if ((byDelegate[delegate] ?? 0) >= per) continue;
	byDelegate[delegate] = (byDelegate[delegate] ?? 0) + 1;
	if (!delegates[delegate]) {
		const code = await rpc('eth_getCode', [delegate, `0x${Number(tx.blockNumber).toString(16)}`]);
		delegates[delegate] = {
			code_size: (code.length - 2) / 2,
			code_hash: code === '0x' ? null : keccak256(code),
			sourcify: await sourcify(delegate)
		};
	}
	const n = cases.length + 1;
	cases.push({
		id: `delegation-${n}`,
		chainId: 1,
		tx: tx.hash,
		block: Number(tx.blockNumber),
		index: Number(tx.transactionIndex),
		delegate,
		sponsored: !self,
		request: {
			method: 'eth_sendTransaction',
			params: [
				{
					from: authority,
					to: self ? tx.to : authority,
					value: self ? tx.value : '0x0',
					// A sponsor's call to the account itself (an initialization,
					// often) is kept; its ETH is the sponsor's, not the account's.
					data: self || tx.to.toLowerCase() === authority ? tx.input : '0x',
					chainId: '0x1',
					authorizationList: own.map((a) => ({ address: a.address, chainId: `0x${a.chainId.toString(16)}` }))
				}
			]
		}
	});
	process.stderr.write(`  + ${cases.length}: ${tx.hash} → ${delegate} (${delegates[delegate].sourcify.name ?? 'unverified'})\n`);
}
fs.writeFileSync(
	out,
	JSON.stringify({ scanned: scan.txs.length, sponsored, other_chain: otherChain, delegates, cases }, null, 2) + '\n'
);
process.stderr.write(`wrote ${cases.length} cases, ${Object.keys(delegates).length} delegates (${sponsored} sponsored)\n`);
