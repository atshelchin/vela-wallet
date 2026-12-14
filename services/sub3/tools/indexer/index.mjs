// Rebuild sub3 statistics from events and reconcile them with the contract's own counters.
//
//   node index.mjs --rpc <url> [--contract 0x… | --chain 5042|5042002] [--from <block>] [--out report.json]
//
// --chain reads the address and start block from deployments/<chainId>.json. Exits non-zero when the events and the
// on-chain counters disagree, so it can run as a scheduled check.
import { readFile, writeFile } from 'node:fs/promises';
import { createPublicClient, http, getAbiItem } from 'viem';
import { aggregate, reconcile } from './aggregate.mjs';

const root = new URL('../../', import.meta.url);
const abi = JSON.parse(await readFile(new URL('interfaces/abi/Sub3Checkout.v2.json', root), 'utf8'));
const EVENTS = ['MerchantRegistered', 'MerchantTransferred', 'ProductCreated', 'Paid'];
const STEP = 10_000n;

function option(name) {
	const i = process.argv.indexOf(`--${name}`);
	return i > 0 ? process.argv[i + 1] : undefined;
}

const rpc = option('rpc') ?? process.env.SUB3_RPC;
if (!rpc) throw Error('--rpc <url> is required');
let address = option('contract');
let from = option('from') ? BigInt(option('from')) : undefined;
if (option('chain')) {
	const d = JSON.parse(await readFile(new URL(`deployments/${option('chain')}.json`, root), 'utf8'));
	if (!d.address) throw Error(`deployments/${option('chain')}.json has no address yet`);
	address ??= d.address;
	from ??= d.block === null ? undefined : BigInt(d.block);
}
if (!address) throw Error('--contract or --chain is required');

const client = createPublicClient({ transport: http(rpc) });
const head = await client.getBlockNumber();
const events = [];
const blockTimes = new Map();
for (let start = from ?? 0n; start <= head; start += STEP) {
	const end = start + STEP - 1n < head ? start + STEP - 1n : head;
	const logs = await client.getLogs({
		address,
		events: EVENTS.map((name) => getAbiItem({ abi, name })),
		fromBlock: start,
		toBlock: end,
		strict: true
	});
	for (const log of logs) {
		if (!blockTimes.has(log.blockNumber)) {
			blockTimes.set(log.blockNumber, (await client.getBlock({ blockNumber: log.blockNumber })).timestamp);
		}
		events.push({ ...log, timestamp: blockTimes.get(log.blockNumber) });
	}
}

const report = aggregate(events);
const [merchants, products, totals] = await client.readContract({
	address,
	abi,
	functionName: 'globalStats',
	blockNumber: head
});
const problems = reconcile(report, { merchants, products, totals });
const json = JSON.stringify({ contract: address, block: head.toString(), ...report, problems }, (_, v) =>
	typeof v === 'bigint' ? v.toString() : v, 2);
if (option('out')) await writeFile(option('out'), json);
else console.log(json);
if (problems.length) {
	console.error(`events and on-chain statistics disagree:\n  ${problems.join('\n  ')}`);
	process.exit(1);
}
