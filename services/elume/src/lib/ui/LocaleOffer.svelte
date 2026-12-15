<!--
	@component
	One quiet line, a row under the site header, offering this page in the visitor's own language, written in that language,
	when their browser prefers a live locale other than the page's (#lib/locale/negotiate.ts
	`offerFor`: by full tag, so a Traditional Chinese browser is never offered Simplified). It
	never redirects, and is only drawn in the browser: a crawler and a first paint see the page
	alone. Gone for good once the visitor chooses (this line, its dismissal, or the menu). It sits in
	the page's flow, so it covers nothing at any width (a floating pill hid content on phones).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { offerFor } from '#lib/locale/negotiate.ts';
	import { REGISTRY, type LiveLocale } from '#lib/locale/registry.ts';
	import { localeOfPath, localePath } from '#lib/locale/url.ts';
	import Icon from './Icon.svelte';
	import { CHOICE_KEY, i18n } from './i18n/index.svelte.ts';
	import { localeOfTag } from './i18n/locales.ts';

	/** The browser's languages, once mounted (null on the server and before). */
	let languages = $state<readonly string[] | null>(null);
	let chosen = $state(false);
	onMount(() => {
		try {
			chosen = localStorage.getItem(CHOICE_KEY) !== null;
		} catch {
			// Storage refused: offer, and do not remember.
		}
		languages = navigator.languages?.length ? navigator.languages : [navigator.language];
	});
	const offer = $derived(languages && !chosen ? offerFor(languages, i18n.tag) : null);
	const words = $derived(offer ? localeOfTag(offer)?.messages.meta : undefined);
	const href = $derived(
		offer
			? (localePath(
					offer,
					`${localeOfPath(page.url.pathname).rest}${page.url.search}`
				) as ResolvedPathname)
			: null
	);

	function keep(code: LiveLocale) {
		chosen = true;
		try {
			localStorage.setItem(CHOICE_KEY, code);
		} catch {
			// Not kept: it is offered again on the next page.
		}
	}
</script>

{#if offer && words && href}
	<p
		class="offer"
		lang={REGISTRY[offer].htmlLang}
		dir={REGISTRY[offer].dir}
		data-testid="locale-offer"
		data-locale={offer}
	>
		<a
			class="go"
			{href}
			hreflang={REGISTRY[offer].hreflang[0]}
			onclick={(e) => {
				keep(offer);
				if (location.hash) e.currentTarget.href = `${href}${location.hash}`;
			}}>{words.offer}</a
		>
		<button
			type="button"
			aria-label={words.offerDismiss}
			title={words.offerDismiss}
			onclick={() => keep(i18n.tag as LiveLocale)}><Icon name="close" size={12} /></button
		>
	</p>
{/if}

<style>
	/* In the flow, under the header, the page's width: it covers nothing at any width. */
	.offer {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0.3rem var(--space-4);
		border-bottom: 1px solid var(--line);
		background: var(--surface-2);
		font-size: var(--text-sm);
		line-height: 1.4;
		text-align: center;
	}
	.go {
		overflow-wrap: anywhere;
	}
	button {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: 1.5rem;
		height: 1.5rem;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--ink-3);
		cursor: pointer;
	}
	button:hover {
		background: var(--surface-3);
		color: var(--ink);
	}
</style>
