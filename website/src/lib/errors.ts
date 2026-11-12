// Errors from wallets, the contract and the API, said in plain words.

import { BaseError, ContractFunctionRevertedError } from 'viem';
import { WalletRequestError } from './dapp/link';
import { ApiError } from './api';

const CONTRACT: Record<string, string> = {
	TermsChanged:
		'The price, period or credits changed since this page loaded. Check the new terms and pay again.',
	ActiveMembership:
		'You already have an active plan. Use the upgrade checkout, or change plans after it expires.',
	MembershipChangedSinceQuote: 'Your subscription changed. Reload and check the upgrade terms.',
	InvalidTier: 'An immediate upgrade must be to a higher tier.',
	NotBeneficiary: 'Only the account receiving the subscription can replace its active plan.',
	WrongPlanType: 'This purchase uses the wrong checkout type.',
	InvalidCredits: 'Credits per pack must be a positive whole number.',
	PaymentOverflow: 'The payment amount is too large.',
	DuplicatePlan: 'Plan keys must differ.',
	PlanInactive: 'This plan is no longer on sale.',
	UnknownPlan: 'This plan does not exist on this network.',
	UnknownProduct: 'This product is not available on this network.',
	AlreadyLifetime: 'You already own this for life.',
	OrderUsed: 'This payment already went through.',
	PriceTooLow: 'The minimum price is $0.10.',
	NotProductOwner: 'Only the wallet that owns this product can change it.',
	ProductExists: 'A product with this id already exists on this network.',
	TooManyPlans: 'A product can have at most 32 plans.',
	NameTooLong: 'Names can be at most 64 characters.',
	ERC20InsufficientBalance: 'Not enough funds on this network.',
	ERC20InsufficientAllowance: 'The approval was not enough. Try again.'
};

const WALLET: Record<number, string> = {
	4001: 'You cancelled in your wallet.',
	4100: 'Your wallet did not allow this account. Reconnect and try again.',
	4200: 'Your wallet does not support this request.',
	4900: 'The connection to your phone ended. Connect again.',
	4901: 'Your wallet is on another network. Switch it and try again.',
	4902: 'Your wallet does not know this network yet.',
	[-32005]: 'Too many requests are waiting in your wallet. Finish or reject them first.'
};

export function friendly(error: unknown): string {
	if (error instanceof WalletRequestError) {
		// 4902 can also mean a known network is outside the wallet's active network space.
		// Preserve the wallet's explanation and recovery steps instead of calling it unknown.
		if (error.code === 4902 && error.message.trim()) return error.message;
		if (error.code === -32602)
			return `The wallet rejected ${error.method ?? 'the request'} because its parameters were not accepted. ${error.message}`;
		return WALLET[error.code] ?? error.message;
	}
	if (error instanceof ApiError) {
		if (error.status === 429) return 'Too many requests. Wait a minute and try again.';
		if (error.status >= 500) return 'A network could not be reached. Try again in a moment.';
		return error.message;
	}
	if (error instanceof BaseError) {
		const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError) as
			ContractFunctionRevertedError | undefined;
		const name = reverted?.data?.errorName;
		if (name && CONTRACT[name]) return CONTRACT[name];
		for (const [key, text] of Object.entries(CONTRACT))
			if (error.message.includes(key)) return text;
		if (/insufficient funds/i.test(error.message)) return 'Not enough funds for the network fee.';
		return error.shortMessage;
	}
	const message = (error as Error)?.message ?? String(error);
	for (const [key, text] of Object.entries(CONTRACT)) if (message.includes(key)) return text;
	if (/Failed to fetch|NetworkError|Load failed/i.test(message))
		return 'Could not reach sub3. Check your connection.';
	return message;
}
