/**
 * Formatting shared by both modes: an asset's symbol, an amount for
 * reading, who signs, the contract a request talks to. Nothing here picks
 * or derives what a request means: Simple renders the core's brief, Pro
 * its report.
 */
import type { Identity, Report } from '#lib/core/inspect.ts';
import { readable, showAmount } from '../format/amount.ts';
import { shortAddress } from '../gist/render.ts';
import { kindOf, type GistAmount, type GistAsset, type GistItem } from '../gist/types.ts';

/**
 * A Safe transaction signed now, executed later: what execution does, by
 * the item (a revoke is taken back, an allowance granted, control handed
 * over; anything else moves assets), when the core's `Gist.when` says it.
 */
export function safeLater(
	item: GistItem | null,
	m: { safeLater: Record<'revoke' | 'grant' | 'control' | 'moves', string> }
): string {
	const k = item ? kindOf(item) : null;
	return k === 'Revoke'
		? m.safeLater.revoke
		: k === 'Allow' || k === 'AllowOnce' || k === 'AllowAll'
			? m.safeLater.grant
			: k === 'Control' || k === 'Delegate'
				? m.safeLater.control
				: m.safeLater.moves;
}

/** The address that signs or sends: the request's own `From`, `Signer` or smart account. */
export function signerOf(report: Report): string | null {
	const labels = ['From', 'Signer', 'Sender (smart account)'];
	for (const label of labels) {
		const v = report.facts.find((f) => f.label === label)?.value;
		if (v && /^0x[0-9a-fA-F]{40}$/.test(v)) return v;
	}
	return null;
}

export interface Through {
	address: string;
	/** Its name, from its contract check. */
	identity: Identity | null;
	/** Sent through it (a transaction's `To`), rather than checked at it (typed data's verifying contract). */
	through: boolean;
}

/**
 * The contract the request talks to (a transaction's `To`, typed data's
 * verifying contract), named from its contract check, when the item does
 * not already show it: "via Permit2", "at CoW Protocol's settlement".
 */
export function throughOf(report: Report, first: GistItem | undefined): Through | null {
	if (!first) return null;
	const fact = (label: string) =>
		report.facts.find((f) => f.label === label && /^0x[0-9a-fA-F]{40}$/i.test(f.value))?.value;
	const to = fact('To');
	const verifying = fact('Verifying contract');
	const address = to ?? verifying;
	if (!address) return null;
	const key = address.toLowerCase();
	const shown = [
		first.party?.address,
		first.asset?.address,
		first.counter?.asset?.address,
		first.account,
		fact('From')
	].filter((a): a is string => !!a);
	if (shown.some((a) => a.toLowerCase() === key)) return null;
	// Typed data with its own other side (a spender, a reactor): the verifying contract is not the point.
	if (!to && first.party) return null;
	const card = report.contracts.find((c) => c.card?.address.toLowerCase() === key)?.card;
	return {
		address: card?.address ?? address,
		identity: card?.name ?? null,
		through: !!to && !!first.party
	};
}

/** A number for reading: at most four significant digits, cut (never rounded up). */
export const shortNumber = (a: GistAmount, intl: string) => readable(a.value ?? a.text, intl).text;
export const exactNumber = (a: GistAmount, intl: string) =>
	showAmount(a.value ?? a.text, intl).full;

/**
 * The asset's symbol, else its name, else its short address: never
 * nothing. `pending`: the token's own answer is still coming, so a
 * placeholder holds its place instead of an address that turns into a name.
 */
export const symbolOf = (a: GistAsset | null, native: string, pending: string | null = null) =>
	a
		? `${a.symbol ?? (a.native ? native : (a.identity?.name ?? (a.address ? (pending ?? shortAddress(a.address)) : '')))}${a.token_id ? ` #${a.token_id.length > 8 ? `${a.token_id.slice(0, 6)}…` : a.token_id}` : ''}`
		: '';

/** The native coin's symbol on the chains Elume names (the chain's own coin). */
export const NATIVE_SYMBOL: Record<string, string> = {
	'1': 'ETH',
	'10': 'ETH',
	'56': 'BNB',
	'100': 'xDAI',
	'130': 'ETH',
	'137': 'POL',
	'143': 'MON',
	'196': 'OKB',
	'1868': 'ETH',
	'4663': 'ETH',
	'5042': 'USDC',
	'8217': 'KAIA',
	'57073': 'ETH',
	'5042002': 'USDC',
	'324': 'ETH',
	'480': 'ETH',
	'5000': 'MNT',
	'8453': 'ETH',
	'42161': 'ETH',
	'42220': 'CELO',
	'43114': 'AVAX',
	'59144': 'ETH',
	'534352': 'ETH',
	'7777777': 'ETH',
	'11155111': 'ETH',
	'84532': 'ETH',
	'421614': 'ETH',
	'11155420': 'ETH'
};

/**
 * An amount and its asset as Simple writes it. An amount in raw units
 * (decimals not applied) is never put next to a symbol: it would read
 * 10^decimals too large.
 */
export function legText(
	amount: GistAmount,
	asset: GistAsset | null,
	intl: string,
	rawLeg: (digits: string, symbol: string | null) => string,
	symbol: (a: GistAsset | null) => string
): string {
	if (amount.raw) return rawLeg(amount.value ?? amount.text, asset ? symbol(asset) : null);
	return `${shortNumber(amount, intl)} ${symbol(asset)}`.trim();
}
