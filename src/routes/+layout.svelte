<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import Announcer from '#lib/ui/Announcer.svelte';
	import SiteFooter from '#lib/ui/SiteFooter.svelte';
	import SiteHeader from '#lib/ui/SiteHeader.svelte';
	import { onMount } from 'svelte';
	import { i18n, type LocaleCode } from '#lib/ui/i18n/index.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	// The language the server rendered in (its cookie or `?lang=`), applied before anything renders,
	// on the server and again for hydration, so both agree.
	// svelte-ignore state_referenced_locally
	if (data.lang) i18n.apply(data.lang as LocaleCode);
	onMount(() => i18n.start());
	// /embed is the report alone, for iframes: no site chrome.
	const bare = $derived(page.route.id === '/embed');
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if bare}
	<div data-ssr-lang={i18n.code} style:display="contents">{@render children()}</div>
{:else}
	<div class="site" data-ssr-lang={i18n.code}>
		<SiteHeader />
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
