<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import { startAnalytics } from '#lib/analytics/analytics.ts';
	import Announcer from '#lib/ui/Announcer.svelte';
	import SiteFooter from '#lib/ui/SiteFooter.svelte';
	import SiteHeader from '#lib/ui/SiteHeader.svelte';
	import LocaleOffer from '#lib/ui/LocaleOffer.svelte';
	import { onMount, untrack } from 'svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { isServed, keyOf } from '#lib/locale/registry.ts';
	import { localeOfPath } from '#lib/locale/url.ts';
	import '#lib/locale/zone-store.svelte.ts';
	import { adoptBrowserZone, setReaderZone } from '#lib/locale/zone.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	// /embed is the report alone, for iframes: no site chrome, and its embedder's language.
	const bare = $derived(page.route.id === '/embed');
	// The page's language is its URL's (#lib/locale/url.ts): applied before anything renders, on
	// the server and for hydration alike (so both agree), then again on every navigation.
	const key = $derived.by(() => {
		const { locale } = localeOfPath(page.url.pathname);
		return keyOf(isServed(locale) ? locale : 'en');
	});
	if (!untrack(() => bare)) i18n.apply(untrack(() => key));
	$effect.pre(() => {
		if (!bare) i18n.apply(key);
	});
	// Times: in the zone the server rendered them in (its cookie, else UTC), so hydration matches;
	// the browser's own zone after mount (#lib/locale/zone.ts).
	// svelte-ignore state_referenced_locally
	setReaderZone(data.tz);
	// Page-view statistics: only on the configured production origin, never in /embed, and only
	// under the conditions in #lib/analytics/analytics.ts. Decided in the browser, since the
	// prerendered pages are served without the Worker; tried again after each navigation. Also
	// from onMount: a page that awaits while hydrating (/inspect) mounts this layout after the
	// first afterNavigate has fired.
	onMount(() => {
		i18n.start();
		// /embed keeps nothing in the embedding page's browser for Elume (no cookie).
		adoptBrowserZone(!bare);
		startAnalytics(__ELUME_ANALYTICS__);
	});
	afterNavigate(() => startAnalytics(__ELUME_ANALYTICS__));
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if bare}
	<div style:display="contents">{@render children()}</div>
{:else}
	<div class="site">
		<SiteHeader />
		<LocaleOffer />
		<div class="content">{@render children()}</div>
		<SiteFooter />
	</div>
{/if}
<Announcer />

<style>
	.site {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}
	.content {
		flex: 1;
	}
</style>
