<script lang="ts">
	// Mainnet or Sandbox, for merchants and developers: the same page on the other network. One Worker serves both
	// (https://sub3.dev and https://sub3.dev/sandbox), each with its own build, network and sessions, so switching
	// is a full page load (rel="external"). Not shown on the hosted pages people sign in and pay on.
	import { page } from '$app/state';
	import { ENVIRONMENT } from '#lib/config.ts';
	import { PRODUCTION_SITE, SANDBOX_SITE } from '#lib/docs/sites.ts';

	// The routes it is shown on have no parameters: the route id is the path within the site.
	const href = (site: string) => `${site}${page.route.id || '/'}`;
</script>

{#if ENVIRONMENT !== 'local'}
	<nav class="switch" aria-label="Network">
		<a
			href={href(PRODUCTION_SITE)}
			rel="external"
			aria-current={ENVIRONMENT === 'production' ? 'page' : undefined}
			title="Arc Mainnet, real USDC">Mainnet</a
		>
		<a
			href={href(SANDBOX_SITE)}
			rel="external"
			aria-current={ENVIRONMENT === 'sandbox' ? 'page' : undefined}
			title="Arc Testnet, free test USDC">Sandbox</a
		>
	</nav>
{/if}

<style>
	.switch {
		display: inline-flex;
		flex: none;
		padding: 2px;
		gap: 2px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface-2);
		font-size: 0.82rem;
	}
	.switch a {
		padding: 4px 12px;
		border-radius: 999px;
		color: var(--muted);
		text-decoration: none;
		line-height: 1.4;
	}
	.switch a:hover {
		color: var(--text);
	}
	.switch a[aria-current='page'] {
		background: var(--surface);
		color: var(--text);
		font-weight: 600;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
	}
</style>
