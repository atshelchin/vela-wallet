// Discovering injected wallets (EIP-6963), with window.ethereum (EIP-1193) as the fallback.

export interface Eip1193Provider {
	request(args: { method: string; params?: unknown }): Promise<unknown>;
	on?(event: string, listener: (...args: unknown[]) => void): void;
	removeListener?(event: string, listener: (...args: unknown[]) => void): void;
}

const UNKNOWN_CHAIN =
	/unrecognized chain|unknown chain|chain (id )?(is )?not (been )?(added|configured|supported)|try adding the chain|wallet_addEthereumChain/i;

/** The EIP-1193 code of a provider's error. "This wallet does not know the network" is always 4902, also from the
 *  wallets that report it otherwise: MetaMask Mobile answers -32603 with the 4902 in data.originalError, others
 *  send the text alone. Only on 4902 does a payment add the network (EIP-3085) before switching to it. */
export function providerErrorCode(error: unknown): number {
	const e = error as { code?: unknown; message?: unknown; data?: unknown } | undefined;
	const data = e?.data as { code?: unknown; originalError?: { code?: unknown } } | undefined;
	if (e?.code === 4902 || data?.code === 4902 || data?.originalError?.code === 4902) return 4902;
	if (typeof e?.message === 'string' && UNKNOWN_CHAIN.test(e.message)) return 4902;
	return typeof e?.code === 'number' && Number.isInteger(e.code) ? e.code : -32603;
}

export interface ProviderDetail {
	info: { uuid: string; name: string; icon: string; rdns: string };
	provider: Eip1193Provider;
}

/** Wallets that announce themselves within `wait` ms; window.ethereum alone if none does. */
export function discoverProviders(wait = 400): Promise<ProviderDetail[]> {
	return new Promise((resolve) => {
		const found = new Map<string, ProviderDetail>();
		const onAnnounce = (event: Event) => {
			const detail = (event as CustomEvent<ProviderDetail>).detail;
			if (detail?.info?.uuid && detail.provider) found.set(detail.info.uuid, detail);
		};
		window.addEventListener('eip6963:announceProvider', onAnnounce);
		window.dispatchEvent(new Event('eip6963:requestProvider'));
		setTimeout(() => {
			window.removeEventListener('eip6963:announceProvider', onAnnounce);
			const list = [...found.values()];
			const legacy = (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
			if (list.length === 0 && legacy) {
				list.push({
					info: { uuid: 'window.ethereum', name: 'Browser wallet', icon: '', rdns: '' },
					provider: legacy
				});
			}
			resolve(list);
		}, wait);
	});
}
