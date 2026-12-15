// Checks the EIP-712 schemas elume recognizes against the contracts that
// verify them: each schema's typehash, keccak256(encodeType), must be a
// constant in the deployed code (Ethereum mainnet, latest block) of a
// contract that checks such signatures. Proxies are followed through their
// EIP-1967 implementation slot. Prints one line per check and writes the
// results as JSON.
//
// usage: node rust/tools/sim-replay/typehashes.mjs <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { id, hexlify, toUtf8Bytes } from 'ethers';

const root = path.resolve(import.meta.dirname, '../../..');
const key = fs
	.readFileSync(path.join(root, '.env'), 'utf8')
	.split('\n')
	.map((l) => l.match(/^alchemy_key=(.*)$/)?.[1]?.trim())
	.find(Boolean);
if (!key) throw new Error('no alchemy_key in .env');
const url = `https://eth-mainnet.g.alchemy.com/v2/${key}`;
const rpc = async (method, params) => {
	const r = await (
		await fetch(url, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
		})
	).json();
	if (r.error) throw new Error(r.error.message);
	return r.result;
};
// EIP-1967's implementation slot, and ZeppelinOS's (USDC's proxy).
const IMPLEMENTATION_SLOTS = [
	'0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc',
	'0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3'
];
async function code(address) {
	const own = (await rpc('eth_getCode', [address, 'latest'])).toLowerCase();
	for (const s of IMPLEMENTATION_SLOTS) {
		const impl = '0x' + (await rpc('eth_getStorageAt', [address, s, 'latest'])).slice(26);
		if (!/^0x0+$/.test(impl)) {
			return { impl, code: own + (await rpc('eth_getCode', [impl, 'latest'])).toLowerCase() };
		}
	}
	return { impl: null, code: own };
}
/** A string in code: whole, or as the 32-byte chunks long literals are pushed in (the last zero-padded). */
function stringIn(code, text) {
	const h = hexlify(toUtf8Bytes(text)).slice(2);
	if (code.includes(h)) return true;
	for (let i = 0; i < h.length; i += 64) {
		if (!code.includes(h.slice(i, i + 64).padEnd(64, '0'))) return false;
	}
	return true;
}

const PERMIT_DETAILS = 'PermitDetails(address token,uint160 amount,uint48 expiration,uint48 nonce)';
const TOKEN_PERMISSIONS = 'TokenPermissions(address token,uint256 amount)';
const checks = [
	// EIP-2612, in tokens that implement it.
	...[
		['USDC', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'],
		['UNI', '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984'],
		['AAVE', '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9']
	].map(([name, address]) => ({
		schema: 'eip2612-permit',
		type: 'Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)',
		contract: name,
		address
	})),
	{
		schema: 'dai-permit',
		type: 'Permit(address holder,address spender,uint256 nonce,uint256 expiry,bool allowed)',
		contract: 'DAI',
		address: '0x6B175474E89094C44Da98b954EedeAC495271d0F'
	},
	// Permit2: allowance transfers and signature transfers.
	...[
		['permit2-single', `PermitSingle(PermitDetails details,address spender,uint256 sigDeadline)${PERMIT_DETAILS}`],
		['permit2-batch', `PermitBatch(PermitDetails[] details,address spender,uint256 sigDeadline)${PERMIT_DETAILS}`],
		[
			'permit2-transfer',
			`PermitTransferFrom(TokenPermissions permitted,address spender,uint256 nonce,uint256 deadline)${TOKEN_PERMISSIONS}`
		],
		[
			'permit2-batch-transfer',
			`PermitBatchTransferFrom(TokenPermissions[] permitted,address spender,uint256 nonce,uint256 deadline)${TOKEN_PERMISSIONS}`
		]
	].map(([schema, type]) => ({
		schema,
		type,
		contract: 'Permit2',
		address: '0x000000000022D473030F116dDEE9F6B43aC78BA3'
	})),
	// Safe 1.1.1 (the version Bybit's cold wallet ran): the same SafeTx, and
	// a domain without chainId.
	{
		schema: 'safe-tx',
		type: 'SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)',
		contract: 'Safe 1.1.1',
		address: '0x34CfAC646f301356fAa8B21e94227e3583Fe3F5F'
	},
	{ schema: 'safe-domain-legacy', type: 'EIP712Domain(address verifyingContract)', contract: 'Safe 1.1.1', address: '0x34CfAC646f301356fAa8B21e94227e3583Fe3F5F' },
	// Safe: the transaction its owners sign, in the 1.3.0 and 1.4.1 singletons.
	...[
		['Safe 1.3.0', '0xd9Db270c1B5E3Bd161E8c8503c55cEABeE709552'],
		['Safe 1.4.1', '0x41675C099F32341bf84BFc5382aF534df5C7461a']
	].flatMap(([contract, address]) => [
		{
			schema: 'safe-tx',
			type: 'SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)',
			contract,
			address
		},
		{ schema: 'safe-domain', type: 'EIP712Domain(uint256 chainId,address verifyingContract)', contract, address }
	]),
	// Seaport 1.5 and 1.6: the order an offerer signs.
	...[
		['Seaport 1.6', '0x0000000000000068F116a894984e2DB1123eB395'],
		['Seaport 1.5', '0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC'],
		['Seaport 1.4', '0x00000000000001ad428e4906aE43D8F9852d0dD6'],
		['Seaport 1.1', '0x00000000006c3852cbEf3e08E8dF289169EdE581']
	].map(([contract, address]) => ({
		schema: 'seaport-order',
		type:
			'OrderComponents(address offerer,address zone,OfferItem[] offer,ConsiderationItem[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 counter)' +
			'ConsiderationItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)' +
			'OfferItem(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)',
		contract,
		address
	})),
	{
		schema: 'cow-order',
		type: 'Order(address sellToken,address buyToken,address receiver,uint256 sellAmount,uint256 buyAmount,uint32 validTo,bytes32 appData,uint256 feeAmount,string kind,bool partiallyFillable,string sellTokenBalance,string buyTokenBalance)',
		contract: 'CoW GPv2Settlement',
		address: '0x9008D19f58AAbD9eD0D60971565AA8510560ab41'
	},
	{
		schema: '1inch-order',
		type: 'Order(uint256 salt,address maker,address receiver,address makerAsset,address takerAsset,uint256 makingAmount,uint256 takingAmount,uint256 makerTraits)',
		contract: '1inch AggregationRouterV6',
		address: '0x111111125421cA6dc452d289314280a0f8842A65'
	}
];

const [outFile] = process.argv.slice(2);
const results = [];
const cache = new Map();
for (const c of checks) {
	if (!cache.has(c.address)) cache.set(c.address, await code(c.address));
	const { code: bytes, impl } = cache.get(c.address);
	const typehash = id(c.type);
	// The hash as a constant, or the type string itself (older compilers
	// hash constant strings at run time).
	const found = bytes.includes(typehash.slice(2)) ? 'typehash' : stringIn(bytes, c.type) ? 'type string' : null;
	results.push({ ...c, typehash, implementation: impl, found });
	console.log(`${found ? 'FOUND  ' : 'MISSING'} ${c.schema.padEnd(24)} ${c.contract.padEnd(26)} ${typehash} ${found ?? ''}`);
}
// Permit2's witness transfers: the type string's fixed start is a constant in its code.
const stub = 'PermitWitnessTransferFrom(TokenPermissions permitted,address spender,uint256 nonce,uint256 deadline,';
const permit2 = cache.get('0x000000000022D473030F116dDEE9F6B43aC78BA3').code;
const stubFound = stringIn(permit2, stub) ? 'type string' : null;
results.push({ schema: 'permit2-witness-stub', type: stub, contract: 'Permit2', found: stubFound });
console.log(`${stubFound ? 'FOUND  ' : 'MISSING'} permit2-witness-stub     Permit2 (as bytes)`);
// Each Seaport's own information(): its version, as the contract reports it.
for (const r of results.filter((x) => x.schema === 'seaport-order')) {
	const answer = await rpc('eth_call', [{ to: r.address, data: id('information()').slice(0, 10) }, 'latest']);
	const offset = Number(BigInt('0x' + answer.slice(2, 66)));
	const len = Number(BigInt('0x' + answer.slice(2 + offset * 2, 66 + offset * 2)));
	r.version = Buffer.from(answer.slice(66 + offset * 2, 66 + offset * 2 + len * 2), 'hex').toString();
	console.log(`VERSION ${r.contract.padEnd(12)} information() says ${r.version}`);
}
const block = await rpc('eth_blockNumber', []);
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ block: Number(block), results }, null, 2));
