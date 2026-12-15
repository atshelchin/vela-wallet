// The DApp side of sub3's hosted pages: one way to talk to the user's wallet, whether it is a phone reached over
// WalletPair (QR code, sub3.dev/connect in the wallet's dApp browser) or a wallet in this browser (EIP-6963).
//
// sub3.dev serves many sites from one WalletPair session, so every request carries the site's origin (core §3.1),
// and a site may use the session only once this browser's user allowed it (core §8, Origins).

import { asset } from '$app/paths';
import { RELAY } from '../config';
import { t } from '../i18n/index';
import { appHref } from '../i18n/links';
import { providerErrorCode, type Eip1193Provider, type ProviderDetail } from '../eip6963';
import { CallError, WalletPairClient } from '../walletpair/client';
import { chainOf } from '../walletpair/networks/evm';
import { namespaceRules } from '../walletpair/networks';
import type { Json, Params } from '../walletpair/protocol';
import { browserState } from './browser-state.svelte';

const ROOM_KEY = 'sub3.dapp.room.v1';
const SITES_KEY = 'sub3.dapp.sites.v1';

export interface WalletLink {
	kind: 'phone' | 'browser' | 'local' | 'vela';
	/** Lowercase addresses, preferred first. */
	accounts: string[];
	/** CAIP-2, e.g. "eip155:8453". */
	chain: string;
	request(method: string, params?: unknown[]): Promise<unknown>;
	/** The phone session behind a phone link: its connection state, for reconnecting. */
	phone?: PhoneSession;
	/**
	 * A wallet in a window of its own (Vela): opens it again, or brings it forward, before a request. Call it
	 * synchronously at the start of the click that leads to one — a window opened later is blocked.
	 */
	prepare?(): void;
	/** Closes the wallet's own window once the flow is done (Vela). */
	close?(): void;
}

export class WalletRequestError extends Error {
	/**
	 * @param forPerson `message` is already written for the person (e.g. "Vela was closed."), not the wallet's own
	 *   words: shown as it is instead of the generic text for `code`.
	 */
	constructor(
		readonly code: number,
		message: string,
		readonly method?: string,
		readonly forPerson = false
	) {
		super(message);
	}
}

function storage(): Storage | null {
	try {
		return localStorage;
	} catch {
		return null;
	}
}

export function allowedSites(): string[] {
	try {
		return JSON.parse(storage()?.getItem(SITES_KEY) ?? '[]');
	} catch {
		return [];
	}
}

export function allowSite(origin: string): void {
	const sites = new Set(allowedSites());
	sites.add(origin);
	storage()?.setItem(SITES_KEY, JSON.stringify([...sites]));
}

// --- a wallet in this browser ---

export async function browserLink(detail: ProviderDetail): Promise<WalletLink> {
	const provider: Eip1193Provider = detail.provider;
	const wrap = async (method: string, params?: unknown[]) => {
		try {
			// RPC params are JSON data, but network metadata from $state can contain nested proxies.
			// Extensions forward requests with postMessage, which cannot clone those proxies.
			const args =
				params === undefined ? { method } : { method, params: JSON.parse(JSON.stringify(params)) };
			return await provider.request(args);
		} catch (error) {
			const message = (error as { message?: unknown })?.message;
			throw new WalletRequestError(
				providerErrorCode(error),
				typeof message === 'string' ? message : t('errors.walletFailed'),
				method
			);
		}
	};
	const accounts = ((await wrap('eth_requestAccounts')) as string[]).map((a) => a.toLowerCase());
	const state = browserState(accounts, chainOf((await wrap('eth_chainId')) as string));
	const link: WalletLink = {
		kind: 'browser',
		get accounts() {
			return state.accounts;
		},
		get chain() {
			return state.chain;
		},
		request: async (method, params) => {
			const result = await wrap(method, params);
			if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') {
				state.chain = chainOf((await wrap('eth_chainId')) as string);
			}
			return result;
		}
	};
	provider.on?.('chainChanged', (id) => (state.chain = chainOf(id as string)));
	provider.on?.(
		'accountsChanged',
		(list) => (state.accounts = (list as string[]).map((a) => a.toLowerCase()))
	);
	return link;
}

// --- a phone over WalletPair ---

export interface PhoneSession {
	/** The URL to show as a QR code, while the room is not paired yet. */
	pairingUrl: string | undefined;
	/** Whether a phone has been paired with this browser before. */
	paired: boolean;
	/** "offline" | "waiting" | "connected" | "closed" (PeerConnect). "connected": the phone is there. */
	readonly transport: string;
	/** Requests sent to the phone and not answered yet. */
	readonly waiting: number;
	/** Opening this on the phone (in the wallet's browser) resumes the session: no new pairing needed. */
	readonly resumeUrl: string;
	/** Resolves when the wallet approved the session for `origin`. */
	open(origin: string): Promise<WalletLink>;
	/** Forgets the paired phone and starts over with a new QR code. */
	reset(): PhoneSession;
	addEventListener(type: 'change', listener: () => void): void;
}

let current: Promise<PhoneSession> | undefined;

/** The phone session of this browser. The transport (WebAssembly) loads only when a phone wallet is chosen. */
export function phoneSession(): Promise<PhoneSession> {
	current ??= import('../pair/index.js').then(createPhoneSession);
	return current;
}

type Transport = Pick<typeof import('../pair/index.js'), 'connect' | 'Room'>;

function createPhoneSession({ connect, Room }: Transport): PhoneSession {
	const saved = storage()?.getItem(ROOM_KEY);
	const room = saved ? Room.parse(saved) : Room.create(RELAY);
	const connection = connect(room);
	const client = new WalletPairClient(connection, namespaceRules);
	const events = new EventTarget();
	const save = () => storage()?.setItem(ROOM_KEY, connection.room.toString());
	save();

	connection.addEventListener('paired', () => {
		save();
		events.dispatchEvent(new Event('change'));
	});
	connection.addEventListener('state', () => {
		if (connection.state === 'closed') storage()?.removeItem(ROOM_KEY);
		events.dispatchEvent(new Event('change'));
	});
	client.addEventListener('state', () => events.dispatchEvent(new Event('change')));
	client.addEventListener('pending', () => events.dispatchEvent(new Event('change')));

	// This environment's bridge page: https://sub3.dev/connect, https://sub3.dev/sandbox/connect; in the current
	// language, so that the phone shows it in the language of this page (?lang=ja; English: no query at all). The
	// invite stays in the fragment, after the query.
	const bridge = () => `${location.origin}${appHref('/connect')}`;
	const pairingUrl = () => {
		const invite = connection.room.paired ? undefined : connection.room.invite;
		return invite ? `${bridge()}#${encodeURIComponent(invite)}` : undefined;
	};

	const session: PhoneSession = {
		get pairingUrl() {
			return pairingUrl();
		},
		get paired() {
			return connection.room.paired;
		},
		get transport() {
			return connection.state;
		},
		get waiting() {
			return client.pendingIds.length;
		},
		get resumeUrl() {
			return bridge();
		},
		async open(origin) {
			// WalletPair takes only https: (or data:) icons (core §4.1); local development serves http.
			const icon =
				location.protocol === 'https:' ? `${location.origin}${asset('favicon.svg')}` : undefined;
			await client.connect(
				{ name: 'sub3', url: 'https://sub3.dev', ...(icon ? { icon } : {}) },
				['eip155'],
				origin
			);
			const state = () => client.state.eip155;
			if (!state()) throw new WalletRequestError(4001, 'The wallet declined');
			const link: WalletLink = {
				kind: 'phone',
				phone: session,
				get accounts() {
					return state()?.accounts ?? [];
				},
				get chain() {
					return state()?.chain ?? 'eip155:1';
				},
				request: async (method, params) => {
					try {
						return await client.call(method, params as Params | undefined, origin);
					} catch (error) {
						if (error instanceof CallError)
							throw new WalletRequestError(error.code, error.message, method);
						throw error;
					}
				}
			};
			return link;
		},
		reset() {
			connection.close();
			storage()?.removeItem(ROOM_KEY);
			const next = createPhoneSession({ connect, Room });
			current = Promise.resolve(next);
			return next;
		},
		addEventListener(type, listener) {
			events.addEventListener(type, listener);
		}
	};
	return session;
}

export type { Json };
