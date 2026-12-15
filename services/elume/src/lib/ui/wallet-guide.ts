/**
 * The wallets the copy guide describes, in the picker's order (their words are the locale
 * files' `form.guide.wallets`). Only wallets whose labels were checked in their own source;
 * any other wallet gets the console fallback (`form.guide.other`).
 */
export const WALLET_IDS = [
	'metamask',
	'metamaskMobile',
	'rabby',
	'rabbyMobile',
	'safe',
	'rainbow'
] as const;
export type WalletId = (typeof WALLET_IDS)[number];

/** At most this many numbered steps per wallet, per kind of request. */
export const MAX_STEPS = 4;
