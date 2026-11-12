<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { SANDBOX, LOCAL } from '#lib/config.ts';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/brand/sub3-180.png" />
	<meta name="theme-color" content="#18181b" />
</svelte:head>

{#if LOCAL}
	<aside class="sandbox" aria-label="Local development">
		Local development · Local API and test chain · No real payments.
	</aside>
{:else if SANDBOX}
	<aside class="sandbox" aria-label="Sandbox environment">
		Sandbox · Arc Testnet · Test payments only. No production access or credits.
	</aside>
{/if}

{@render children()}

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
