// Wallet callbacks and page consumers must read and update the same reactive state.
export function browserState(accounts: string[], chain: string) {
	const state = $state({ accounts, chain });
	return state;
}
