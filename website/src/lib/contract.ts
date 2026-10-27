// Sub3Checkout (contracts/src/Sub3Checkout.sol) and the stablecoins, read through the API's read-only RPC proxy.

import { createPublicClient, http, parseAbi, type Address, type Hex, type PublicClient } from 'viem';
import { rpcUrl, type ChainInfo } from './api';

export const sub3Abi = parseAbi([
	'struct PlanInput { bytes32 planId; uint96 price; uint32 period; string name; }',
	'struct Stats { uint96 revenue; uint96 fees; uint32 payments; uint32 subscribers; }',
	'struct Payment { bytes32 planId; address payer; address beneficiary; uint256 amount; uint256 fee; uint16 periods; uint48 paidAt; }',
	'function productIdOf(address creator, bytes32 salt) pure returns (bytes32)',
	'function createProduct(bytes32 salt, address payTo, string name, PlanInput[] plans) returns (bytes32)',
	'function setProduct(bytes32 productId, address payTo, string name)',
	'function setPlan(bytes32 productId, bytes32 planId, uint96 price, uint32 period, bool active, string name)',
	'function transferProductOwnership(bytes32 productId, address newOwner)',
	'function acceptProductOwnership(bytes32 productId)',
	'function subscribe(bytes32 productId, bytes32 planId, uint16 periods, address beneficiary, uint96 expectedPrice, uint32 expectedPeriod, uint64 notBefore, bytes32 orderId) returns (uint64 startsAt, uint64 expiresAt)',
	'function getProduct(bytes32 productId) view returns (address owner, address pendingOwner, address payTo, string name, address creator, bytes32 salt)',
	'function planIdsOf(bytes32 productId) view returns (bytes32[])',
	'function getPlan(bytes32 productId, bytes32 planId) view returns (uint96 price, uint32 period, bool active, string name)',
	'function subscriptionOf(bytes32 productId, bytes32 planId, address user) view returns (uint64 start, uint64 end)',
	'function quote(uint96 price, uint16 periods) pure returns (uint256 total, uint256 fee, uint256 net)',
	'function orderUsed(address payer, bytes32 orderId) view returns (bool)',
	'function productStats(bytes32 productId) view returns (Stats)',
	'function planStats(bytes32 productId, bytes32 planId) view returns (Stats)',
	'function productsOf(address owner, uint256 offset, uint256 limit) view returns (bytes32[] page, uint256 total)',
	'function subscribers(bytes32 productId, uint256 offset, uint256 limit) view returns (address[] page, uint256 total)',
	'function payments(bytes32 productId, uint256 offset, uint256 limit) view returns (Payment[] page, uint256 total)',
	'error ZeroAddress()',
	'error PriceTooLow()',
	'error InvalidPeriods()',
	'error ZeroOrderId()',
	'error OrderUsed()',
	'error AlreadyLifetime()',
	'error ExpiryOverflow()',
	'error ProductExists()',
	'error UnknownProduct()',
	'error NotProductOwner()',
	'error NotPendingProductOwner()',
	'error UnknownPlan()',
	'error PlanInactive()',
	'error TermsChanged()',
	'error TooManyPlans()',
	'error NameTooLong()'
]);

export const erc20Abi = parseAbi([
	'function balanceOf(address owner) view returns (uint256)',
	'function allowance(address owner, address spender) view returns (uint256)',
	'function approve(address spender, uint256 amount) returns (bool)'
]);

const clients = new Map<string, PublicClient>();

/** A read-only client for one chain, through the API's RPC proxy. */
export function reader(chain: ChainInfo): PublicClient {
	let client = clients.get(chain.chainId);
	if (!client) {
		client = createPublicClient({ transport: http(rpcUrl(chain.chainId), { batch: true }) }) as PublicClient;
		clients.set(chain.chainId, client);
	}
	return client;
}

export * from './format';
export type { Address, Hex };
