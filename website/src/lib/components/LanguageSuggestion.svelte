<script lang="ts">
	// A visitor whose browser asks for another language sub3 speaks is offered the page in it, in that language, once:
	// never redirected (search engines and agents must see each URL as it is), and "No thanks" is remembered. Only on
	// the content pages; the hosted pages follow the integrator's ?lang=.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { loadMessages, locale, preferredLocale, type Locale } from '#lib/i18n/index.ts';
	import { contentPathOf, localHref } from '#lib/i18n/links.ts';
	import type { ResolvedPathname } from '$app/types';

	const KEY = 'sub3:language-suggestion';
	let offer = $state<{
		lang: Locale;
		text: string;
		action: string;
		dismiss: string;
		href: ResolvedPathname;
	}>();

	onMount(async () => {
		const path = contentPathOf(page.route.id);
		const wanted = preferredLocale(navigator.languages);
		if (!path || !wanted || wanted === locale()) return;
		try {
			if (localStorage.getItem(KEY)) return;
		} catch {
			// no storage: offer anyway
		}
		const messages = await loadMessages(wanted);
		offer = {
			lang: wanted,
			text: messages['common.languageSuggestion'] as string,
			action: messages['common.languageSuggestionAction'] as string,
			dismiss: messages['common.languageSuggestionDismiss'] as string,
			href: localHref(path, wanted)
		};
	});

	function dismiss() {
		offer = undefined;
		try {
			localStorage.setItem(KEY, 'dismissed');
		} catch {
			// not remembered
		}
	}
</script>

{#if offer}
	<aside class="suggestion" lang={offer.lang}>
		<span>{offer.text}</span>
		<a href={offer.href} hreflang={offer.lang} data-sveltekit-reload>{offer.action}</a>
		<button type="button" onclick={dismiss}>{offer.dismiss}</button>
	</aside>
{/if}

<style>
	.suggestion {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 6px 14px;
		padding: 8px 16px;
		font-size: 0.88rem;
		background: var(--surface-2);
		border-bottom: 1px solid var(--line);
		color: var(--text);
	}
	a {
		font-weight: 600;
	}
	button {
		border: 0;
		background: none;
		padding: 0;
		color: var(--muted);
		font: inherit;
		cursor: pointer;
		text-decoration: underline;
	}
</style>
