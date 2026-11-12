<script lang="ts">
	// The footer on every page except the hosted sign-in, checkout and wallet-bridge pages (see +layout.svelte).
	import { resolve } from '$app/paths';
	import Logo from './Logo.svelte';
	import { ENVIRONMENT } from '#lib/config.ts';
	import { DEMO_SITE, PRODUCTION_SITE, SANDBOX_SITE } from '#lib/docs/sites.ts';
</script>

<footer class="site-footer">
	<div class="inner">
		<div class="brand">
			<a href={resolve('/')} class="home" aria-label="sub3 home"><Logo size={18} /></a>
			<p>sub3 never holds funds: every payment goes straight to the merchant's wallet.</p>
		</div>
		<nav aria-label="Footer">
			<a href={resolve('/docs')}>Docs</a>
			<a href={resolve('/spec')}>Spec</a>
			<a href={resolve('/llms.txt')}>llms.txt</a>
			<a href={resolve('/examples.txt')}>Examples</a>
			<a href={resolve('/dashboard')}>Dashboard</a>
			<a href={resolve('/stats')}>Stats</a>
			<a href={DEMO_SITE} rel="external">Demo</a>
			{#if ENVIRONMENT === 'production'}
				<a href={SANDBOX_SITE} rel="external">Try it on the sandbox first</a>
			{:else if ENVIRONMENT === 'sandbox'}
				<a href={PRODUCTION_SITE} rel="external">Production</a>
			{/if}
		</nav>
	</div>
</footer>

<style>
	.site-footer {
		border-top: 1px solid var(--line);
		color: var(--muted);
		font-size: 0.86rem;
	}
	.inner {
		max-width: 1040px;
		margin: 0 auto;
		padding: 28px 20px 40px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px 32px;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}
	.brand p {
		margin: 0;
	}
	.home {
		color: var(--text);
		display: inline-flex;
		flex: none;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 20px;
	}
	nav a {
		color: var(--muted);
		text-decoration: none;
	}
	nav a:hover {
		color: var(--text);
	}
	@media (max-width: 640px) {
		.brand {
			flex-direction: column;
			align-items: flex-start;
			gap: 10px;
		}
	}
</style>
