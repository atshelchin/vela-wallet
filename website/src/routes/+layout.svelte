<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { asset } from '$app/paths';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import { SANDBOX, LOCAL, LOCAL_ANVIL } from '#lib/config.ts';
	import { PRODUCTION_SITE } from '#lib/docs/sites.ts';

	let { children }: LayoutProps = $props();

	// The hosted sign-in and checkout pages (often in a popup) and the wallet bridge stay as they are: no footer.
	const bare = $derived(['/checkout', '/login', '/connect'].includes(page.route.id ?? ''));
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={asset('brand/sub3-180.png')} />
	<meta name="theme-color" content="#18181b" />
</svelte:head>

{#if LOCAL}
	<aside class="sandbox" aria-label="Local development">
		{LOCAL_ANVIL
			? 'Local development · Anvil chain, mock USDC · No real payments.'
			: 'Local development · Arc Testnet, test USDC · No real payments.'}
	</aside>
{:else if SANDBOX}
	<aside class="sandbox" aria-label="Sandbox environment">
		This is the sandbox: Arc Testnet with test USDC, no real payments. For real payments, use
		<a href={PRODUCTION_SITE} rel="external">sub3.dev</a>.
	</aside>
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
