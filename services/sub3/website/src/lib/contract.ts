// Sub3Checkout v2 (contracts/src/Sub3Checkout.sol), read through the API's read-only RPC proxy.
//
// The ABI is the generated interfaces/abi/Sub3Checkout.v2.json, never hand-written. JSON imports lose viem's type
// inference, so the functions this site uses are listed in USED_FUNCTIONS with their parameter types, and the
// struct shapes it reads are typed below; contract.test.ts checks both against the JSON.

import {
	createPublicClient,
	encodeFunctionData,
	erc20Abi,
	http,
	type Abi,
	type Address,
	type Hex,
	type PublicClient
} from 'viem';
import abiJson from '../../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };
import { rpcUrl, type Network } from './api';

export const sub3Abi = abiJson as Abi;
export { erc20Abi };

/** Every Sub3Checkout function the website calls, with its parameter types (tuples in parentheses). */
export const USED_FUNCTIONS = {
	merchantFee: '',
	getMerchant: 'bytes32',
	getProduct: 'bytes32',
	itemIdsOf: 'bytes32',
	getItem: 'bytes32,bytes32',
	membershipOf: 'bytes32,address',
	orderOf: 'address,bytes32',
	globalStats: '',
	merchantStats: 'bytes32',
	productStats: 'bytes32',
	itemStats: 'bytes32,bytes32',
	merchantsOf: 'address,uint256,uint256',
	productsOf: 'bytes32,uint256,uint256',
	productsBoughtBy: 'address,uint256,uint256',
	payments: 'bytes32,uint256,uint256',
	registerMerchant: 'string,string,address',
	setMerchant: 'bytes32,address,string',
	transferMerchant: 'bytes32,address',
	acceptMerchant: 'bytes32',
	createProduct: 'bytes32,string,string,(uint8,uint16,uint96,uint96,bool,string,string)[]',
	setProduct: 'bytes32,string',
	setItem: 'bytes32,(uint8,uint16,uint96,uint96,bool,string,string)',
	subscribe: 'bytes32,bytes32,uint16,address,uint96,bytes32',
	upgrade: 'bytes32,bytes32,uint16,uint32,uint96,bytes32',
	buyLifetime: 'bytes32,bytes32,address,uint96,bytes32',
	buyPack: 'bytes32,bytes32,uint16,address,uint96,uint96,bytes32'
} as const;

export type FunctionName = keyof typeof USED_FUNCTIONS;

// --- struct shapes as viem decodes them (uint48 and smaller → number, larger → bigint) ---

export interface MerchantRecord {
	owner: Address;
	registeredAt: number;
	pendingOwner: Address;
	payTo: Address;
	handle: string;
	url: string;
}

export interface ProductRecord {
	merchantId: Hex;
	createdAt: number;
	key: string;
	name: string;
}

export interface ItemRecord {
	kind: number;
	active: boolean;
	index: number;
	level: number;
	price: bigint;
	credits: bigint;
	key: string;
	name: string;
}

export interface ItemInput {
	kind: number;
	level: number;
	price: bigint;
	credits: bigint;
	active: boolean;
	key: string;
	name: string;
}

export interface MembershipRecord {
	tierId: Hex;
	start: bigint;
	end: bigint;
	generation: number;
	revision: number;
}

export interface OrderRecord {
	productId: Hex;
	itemId: Hex;
	beneficiary: Address;
	kind: number;
	action: number;
	units: number;
	paidAt: number;
	amount: bigint;
	credits: bigint;
	blockNumber: bigint;
	generation: number;
	revision: number;
}

export interface Receipt {
	payer: Address;
	orderId: Hex;
	order: OrderRecord;
}

export interface StatsRecord {
	revenue: bigint;
	fees: bigint;
	payments: number;
	customers: number;
}

/** Field names of the structs above, for contract.test.ts. */
export const STRUCT_FIELDS = {
	getMerchant: ['owner', 'registeredAt', 'pendingOwner', 'payTo', 'handle', 'url'],
	getProduct: ['merchantId', 'createdAt', 'key', 'name'],
	getItem: ['kind', 'active', 'index', 'level', 'price', 'credits', 'key', 'name'],
	membershipOf: ['tierId', 'start', 'end', 'generation', 'revision'],
	orderOf: [
		'productId',
		'itemId',
		'beneficiary',
		'kind',
		'action',
		'units',
		'paidAt',
		'amount',
		'credits',
		'blockNumber',
		'generation',
		'revision'
	],
	merchantStats: ['revenue', 'fees', 'payments', 'customers'],
	setItem: ['kind', 'level', 'price', 'credits', 'active', 'key', 'name']
} as const satisfies Partial<Record<FunctionName, readonly string[]>>;

const clients = new Map<number, PublicClient>();

/** A read-only client for the network, through the API's RPC proxy. */
export function reader(network: Pick<Network, 'chainId'>): PublicClient {
	let client = clients.get(network.chainId);
	if (!client) {
		client = createPublicClient({
			transport: http(rpcUrl(network.chainId), { batch: true })
		}) as PublicClient;
		clients.set(network.chainId, client);
	}
	return client;
}

export function read<T>(
	network: Pick<Network, 'chainId' | 'contract'>,
	functionName: FunctionName,
	args: readonly unknown[] = []
): Promise<T> {
	return reader(network).readContract({
		address: network.contract,
		abi: sub3Abi,
		functionName,
		args
	}) as Promise<T>;
}

export function encode(functionName: FunctionName, args: readonly unknown[]): Hex {
	return encodeFunctionData({ abi: sub3Abi, functionName, args });
}

type Net = Pick<Network, 'chainId' | 'contract'>;

/** $20 in token units: the one-time price of a merchant handle. */
export const merchantFee = (n: Net) => read<bigint>(n, 'merchantFee');
export const getMerchant = (n: Net, merchantId: Hex) =>
	read<MerchantRecord>(n, 'getMerchant', [merchantId]);
export const getProduct = (n: Net, productId: Hex) =>
	read<ProductRecord>(n, 'getProduct', [productId]);
export const itemIdsOf = (n: Net, productId: Hex) =>
	read<readonly Hex[]>(n, 'itemIdsOf', [productId]);
export const getItem = (n: Net, productId: Hex, itemId: Hex) =>
	read<ItemRecord>(n, 'getItem', [productId, itemId]);
export const membershipOf = (n: Net, productId: Hex, user: Address) =>
	read<readonly [MembershipRecord, boolean]>(n, 'membershipOf', [productId, user]);
export const orderOf = (n: Net, payer: Address, orderId: Hex) =>
	read<OrderRecord>(n, 'orderOf', [payer, orderId]);
export const globalStats = (n: Net) =>
	read<readonly [bigint, bigint, StatsRecord]>(n, 'globalStats');
export const merchantStats = (n: Net, merchantId: Hex) =>
	read<StatsRecord>(n, 'merchantStats', [merchantId]);
export const productStats = (n: Net, productId: Hex) =>
	read<StatsRecord>(n, 'productStats', [productId]);
export const itemStats = (n: Net, productId: Hex, itemId: Hex) =>
	read<StatsRecord>(n, 'itemStats', [productId, itemId]);
export const merchantsOf = (n: Net, owner: Address, offset = 0n, limit = 100n) =>
	read<readonly [readonly Hex[], bigint]>(n, 'merchantsOf', [owner, offset, limit]);
export const productsOf = (n: Net, merchantId: Hex, offset = 0n, limit = 100n) =>
	read<readonly [readonly Hex[], bigint]>(n, 'productsOf', [merchantId, offset, limit]);
/** Products `user` has been the beneficiary of, oldest first (whoever paid). */
export const productsBoughtBy = (n: Net, user: Address, offset = 0n, limit = 100n) =>
	read<readonly [readonly Hex[], bigint]>(n, 'productsBoughtBy', [user, offset, limit]);
export const payments = (n: Net, productId: Hex, offset: bigint, limit: bigint) =>
	read<readonly [readonly Receipt[], bigint]>(n, 'payments', [productId, offset, limit]);

export async function balanceOf(n: Pick<Network, 'chainId' | 'token'>, owner: Address) {
	return reader(n).readContract({
		address: n.token,
		abi: erc20Abi,
		functionName: 'balanceOf',
		args: [owner]
	});
}

export async function allowance(
	n: Pick<Network, 'chainId' | 'token' | 'contract'>,
	owner: Address
) {
	return reader(n).readContract({
		address: n.token,
		abi: erc20Abi,
		functionName: 'allowance',
		args: [owner, n.contract]
	});
}

export const approveData = (spender: Address, amount: bigint) =>
	encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, amount] });

export type { Address, Hex };
