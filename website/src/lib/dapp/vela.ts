// The Vela web wallet as a WalletLink: Vela Connect v1, popup mode (https://wallet.getvela.app, protocol in the Vela
// repository at docs/vela-connect/PROTOCOL.md). Nothing to install: the person's passkey wallet opens in a window of
// its own, they approve there, and the answer comes back here by postMessage.
//
// The rules this keeps (PROTOCOL.md §3): the window is opened synchronously in a click; nothing is sent before Vela
// says `ready`, and everything unanswered is sent again on every `ready` (Vela creates a wallet in the same window and
// comes back); messages are accepted only from that window and Vela's origin, and sent to Vela's origin only; a window
// closed with a payment unanswered is "may have happened" (OUTCOME_UNKNOWN), so the order id is checked on chain
// before anything is retried (pay.ts).

import { caip2, network } from '../api';
import { VELA_WALLET } from '../config';
import { chainIdOf, chainOf } from '../walletpair/networks/evm';
import { OUTCOME_UNKNOWN } from '../walletpair/wallet';
import { browserState } from './browser-state.svelte';
import { WalletRequestError, type WalletLink } from './link';

const SENDING = new Set(['eth_sendTransaction', 'wallet_sendCalls']);
const READY_TIMEOUT_MS = 30_000;

interface Waiting {
	method: string;
	params: unknown[];
	resolve(value: unknown): void;
	reject(error: unknown): void;
}

/** One Vela window and the requests in it. */
class VelaWindow {
	readonly origin = new URL(VELA_WALLET).origin;
	private window: Window | null = null;
	private ready = false;
	private sawReady = false;
	private readonly waiting = new Map<string, Waiting>();
	private next = 1;
	private readyTimer: ReturnType<typeof setTimeout> | undefined;
	private closedTimer: ReturnType<typeof setInterval> | undefined;

	constructor() {
		this.onMessage = this.onMessage.bind(this);
		// Leaving this page closes Vela: nothing is asked of the person for a page that is gone.
		window.addEventListener('pagehide', () => this.window?.close());
	}

	/** Open Vela, or bring it forward. Call synchronously in a click. `false`: the browser blocked it. */
	open(): boolean {
		if (this.window && !this.window.closed) {
			this.window.focus();
			return true;
		}
		// A name of its own: no other page can re-point this window by name.
		const opened = window.open(
			`${this.origin}/dapp`,
			`vela-${crypto.randomUUID()}`,
			'popup,width=420,height=720'
		);
		if (!opened) return false;
		this.window = opened;
		this.ready = false;
		this.sawReady = false;
		window.addEventListener('message', this.onMessage);
		this.readyTimer = setTimeout(() => {
			if (!this.ready)
				this.end(new WalletRequestError(4900, 'Vela did not open. Try again.', undefined, true));
		}, READY_TIMEOUT_MS);
		this.closedTimer = setInterval(() => {
			if (this.window?.closed) this.end();
		}, 500);
		return true;
	}

	get isOpen(): boolean {
		return !!this.window && !this.window.closed;
	}

	request(method: string, params: unknown[] = []): Promise<unknown> {
		if (!this.isOpen)
			return Promise.reject(
				new WalletRequestError(
					4900,
					'The Vela window was closed. Try again: it opens again.',
					method,
					true
				)
			);
		const id = `s${this.next++}`;
		return new Promise((resolve, reject) => {
			this.waiting.set(id, { method, params, resolve, reject });
			if (this.ready) this.post(id);
		});
	}

	close(): void {
		this.window?.close();
		this.end();
	}

	private post(id: string): void {
		const waiting = this.waiting.get(id);
		if (!waiting || !this.window) return;
		// RPC params are JSON; state from $state may hold proxies postMessage cannot clone.
		const params = JSON.parse(JSON.stringify(waiting.params));
		this.window.postMessage(
			{ vela: 1, type: 'request', id, method: waiting.method, params },
			this.origin
		);
	}

	private onMessage(event: MessageEvent): void {
		if (event.source !== this.window || event.origin !== this.origin) return;
		const message = event.data as {
			vela?: number;
			type?: string;
			id?: string;
			result?: unknown;
			error?: { code: number; message: string };
		};
		if (!message || message.vela !== 1) return;
		if (message.type === 'ready') {
			// Ready again after a reload (the person created a wallet): what is unanswered is sent again — but never a
			// payment, which may have gone out before the reload: it is unknown, and the order id is checked on chain.
			const again = this.sawReady;
			this.ready = true;
			this.sawReady = true;
			clearTimeout(this.readyTimer);
			for (const [id, waiting] of this.waiting) {
				if (again && SENDING.has(waiting.method)) {
					this.waiting.delete(id);
					waiting.reject(new WalletRequestError(-32603, OUTCOME_UNKNOWN, waiting.method));
				} else this.post(id);
			}
			return;
		}
		if (message.type !== 'response' || !message.id) return;
		const waiting = this.waiting.get(message.id);
		if (!waiting) return;
		this.waiting.delete(message.id);
		if (message.error) {
			waiting.reject(
				new WalletRequestError(message.error.code, message.error.message, waiting.method)
			);
		} else waiting.resolve(message.result);
	}

	/** The window is gone: a payment it did not answer may still have happened; anything else was not done. */
	private end(reason?: WalletRequestError): void {
		clearTimeout(this.readyTimer);
		clearInterval(this.closedTimer);
		window.removeEventListener('message', this.onMessage);
		for (const { method, reject } of this.waiting.values()) {
			reject(
				reason ??
					(SENDING.has(method)
						? new WalletRequestError(-32603, OUTCOME_UNKNOWN, method)
						: new WalletRequestError(4001, 'You closed Vela before confirming.', method, true))
			);
		}
		this.waiting.clear();
		this.window = null;
		this.ready = false;
	}
}

/** Opens Vela — synchronously, in the click. `undefined`: the browser blocked the window. */
export function openVela(): VelaWindow | undefined {
	const vela = new VelaWindow();
	return vela.open() ? vela : undefined;
}

/** Connects the Vela window `vela` (opened in the click) and returns its WalletLink. */
export async function velaLink(vela: VelaWindow): Promise<WalletLink> {
	// sub3's network first, so the person connects ON it: Vela's connect card names the network the site is on, and
	// a network in Vela's other space (a testnet while Vela shows mainnets) is offered as a switch before the card,
	// not after it. Declined or unreadable: connect anyway; a payment asks again (ensureChain).
	const net = await network().catch(() => undefined);
	if (net) {
		await vela
			.request('wallet_switchEthereumChain', [{ chainId: chainIdOf(caip2(net)) }])
			.catch(() => {});
	}
	const accounts = ((await vela.request('eth_requestAccounts')) as string[]).map((a) =>
		a.toLowerCase()
	);
	const state = browserState(accounts, chainOf((await vela.request('eth_chainId')) as string));
	return {
		kind: 'vela',
		get accounts() {
			return state.accounts;
		},
		get chain() {
			return state.chain;
		},
		request: async (method, params) => {
			const result = await vela.request(method, params ?? []);
			if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') {
				state.chain = chainOf((await vela.request('eth_chainId')) as string);
			}
			return result;
		},
		prepare: () => vela.open(),
		close: () => vela.close()
	};
}
