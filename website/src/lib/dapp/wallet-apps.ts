// Opening a page inside a phone wallet's own browser. A wallet app's QR scanner does not open web pages, so a person
// scans sub3's code with the phone's camera: the page opens in the phone's browser, where no wallet is injected, and
// these links carry it into the wallet app's browser — the whole URL, fragment included (sub3's connect invite lives
// in the fragment, never sent to a server).

export interface WalletApp {
	name: string;
	/** A universal link that opens `url` in the app's dApp browser (the app store when it is not installed). */
	link(url: string): string;
}

export const WALLET_APPS: WalletApp[] = [
	{
		name: 'MetaMask',
		// https://metamask.app.link/dapp/<host/path…>: MetaMask opens it as https.
		link: (url) => {
			const u = new URL(url);
			return `https://metamask.app.link/dapp/${u.host}${u.pathname}${u.search}${u.hash}`;
		}
	},
	{
		name: 'Coinbase Wallet',
		link: (url) => `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(url)}`
	}
];
