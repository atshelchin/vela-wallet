<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import LanguageSuggestion from '#lib/components/LanguageSuggestion.svelte';
	import { SANDBOX, LOCAL, LOCAL_ANVIL } from '#lib/config.ts';
	import { PRODUCTION_SITE } from '#lib/docs/sites.ts';
	import { locale, rich, t } from '#lib/i18n/index.ts';

	let { children }: LayoutProps = $props();

	// Prerendered app pages say lang="en"; in the browser they take their ?lang= (src/routes/+layout.ts).
	$effect(() => {
		document.documentElement.lang = locale();
	});

	// The hosted sign-in and checkout pages (often in a popup) and the wallet bridge stay as they are: no footer.
	const bare = $derived(
		['/checkout', '/login', '/connect', '/account'].includes(page.route.id ?? '')
	);
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={asset('brand/sub3-180.png')} />
	<meta name="theme-color" content="#18181b" />
</svelte:head>

{#if LOCAL}
	<aside class="sandbox" aria-label={t('common.bannerLocalLabel')}>
		{LOCAL_ANVIL ? t('common.bannerLocalAnvil') : t('common.bannerLocalArc')}
	</aside>
{:else if SANDBOX}
	<aside class="sandbox" aria-label={t('common.bannerSandboxLabel')}>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
		{@html rich('common.bannerSandbox', { url: PRODUCTION_SITE })}
	</aside>
{/if}

{#if !bare}
	<LanguageSuggestion />
{/if}

{@render children()}

{#if !bare}
	<SiteFooter />
{/if}

<style>
	.sandbox {
		padding: 10px 16px;
		text-align: center;
		font-size: 0.85rem;
		background: var(--surface-2);
		border-bottom: 1px solid var(--line);
		color: var(--text);
	}
</style>
