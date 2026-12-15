/**
 * Network and token logos from the owner's data service (ethereum-data), by
 * the URLs `#lib/hosts.ts` builds. Logos only — no names or decimals.
 *
 * A logo is a claim, filed under the token's exact (chain id, address) —
 * never under its symbol; the coloured disc is shown before, instead and
 * whenever the image does not load. Nothing is asked
 * of the service until an inspection has been run on this page (rule d), and
 * every image is lazy, sends no referrer, and fails silently.
 *
 * This is the one place that decides where a logo comes from:
 * - a recorded case (`provideChain(…, recorded)`): only this site's copies
 *   (static/showcase/logos, listed in static-logos.json by
 *   scripts/showcase-logos.mjs), never the service;
 * - a built-in network (the picker's list): this site's copy, always;
 * - anything else: the service, once an inspection has run;
 * - else, or when the image fails: the letter disc (a network: nothing).
 */
import { getContext, setContext, untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import { chainLogoUrl, tokenLogoUrl } from '#lib/hosts.ts';
import { checksum } from '#lib/format/keccak.ts';
import copies from './static-logos.json';

/** This site's copies of the logos recorded cases and the built-in networks show. */
const STATIC: { chains: Record<string, string>; tokens: Record<string, string> } = copies;

let allowed = $state(false);

/** Called when Inspect is pressed (or a link runs an inspection): logos may load from now on. */
export function allowLogos() {
	allowed = true;
}
export const logosAllowed = () => allowed;

export interface TokenListing {
	logo: string;
}

/** Logos actually drawn (by key): the declarations layer says where they come from. */
export const shownLogos = new SvelteSet<string>();

const keyOf = (chainId: string, address: string) => `${chainId}:${address.toLowerCase()}`;

/**
 * The token's logo on this chain, by its exact (chain, address) — the image
 * itself is the check: the service answers an address it does not list with
 * a page, not an image, and the disc stays. On a recorded case only this
 * site's copy (or none); live, the service's, and none before an inspection ran.
 */
export function tokenListing(
	chainId: string,
	address: string | null,
	recorded = false
): TokenListing | null {
	if (!address || !/^\d+$/.test(chainId)) return null;
	const copy = STATIC.tokens[keyOf(chainId, address)];
	if (recorded || !allowed) return copy ? { logo: copy } : null;
	const sum = checksum(address);
	return sum ? { logo: tokenLogoUrl(chainId, sum) } : null;
}

export const markShown = (chainId: string, address: string) =>
	shownLogos.add(keyOf(chainId, address));

/**
 * A network's logo URL: this site's copy for a built-in network or a recorded
 * case's; any other from the service, once logos may load and not on a
 * recorded case. The image itself may still fail (then nothing).
 */
export function chainLogo(chainId: string, recorded = false): string | null {
	if (!/^\d+$/.test(chainId)) return null;
	return STATIC.chains[chainId] ?? (allowed && !recorded ? chainLogoUrl(chainId) : null);
}

const CHAIN = Symbol('elume.chain');
const RECORDED = Symbol('elume.recorded');
/**
 * The chain the rendered report is on (its tokens' logos are looked up there),
 * and whether it is a recording (a showcase case: its logos are this site's copies).
 */
export function provideChain(get: () => string, recorded: () => boolean = () => false) {
	setContext(RECORDED, recorded);
	return setContext(CHAIN, get);
}
export const useChain = (): (() => string) =>
	getContext<(() => string) | undefined>(CHAIN) ?? (() => '');
/** Whether the report around is a recording: no logo from the service, only this site's copies. */
export const useRecorded = (): (() => boolean) =>
	getContext<(() => boolean) | undefined>(RECORDED) ?? (() => false);

/** The report's chain id, from its facts. */
export const chainIdOfFacts = (facts: readonly { label: string; value: string }[]) =>
	facts.find(
		(f) => (f.label === 'Chain ID' || f.label === 'Domain chain ID') && /^\d+$/.test(f.value)
	)?.value ?? '';

/**
 * For a logo's `<img>` (`{@attach settled(src, done)}`): `done(true)` once
 * `src` has loaded, `done(false)` if it failed — also when that happened
 * before the page hydrated. Not `onload`/`onerror` props: on a
 * server-rendered image Svelte captures those with an inline handler
 * attribute, which the CSP refuses, so an image that loaded first would never
 * be shown.
 */
export const settled =
	(src: string, done: (ok: boolean) => void) =>
	(img: HTMLImageElement): (() => void) => {
		const load = () => done(true);
		const error = () => done(false);
		img.addEventListener('load', load);
		img.addEventListener('error', error);
		// Already settled (before hydration): said once, outside the attachment's tracking.
		if (img.complete && img.getAttribute('src') === src) untrack(() => done(img.naturalWidth > 0));
		return () => {
			img.removeEventListener('load', load);
			img.removeEventListener('error', error);
		};
	};
