<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Logo from './Logo.svelte';
	import EnvironmentSwitch from './EnvironmentSwitch.svelte';
</script>

<header class="site">
	<div class="left">
		<a href={resolve('/')} class="home" aria-label="sub3 home"><Logo size={24} /></a>
		<EnvironmentSwitch />
	</div>
	<nav>
		<a href={resolve('/docs')} aria-current={page.route.id === '/docs' ? 'page' : undefined}>Docs</a
		>
		<a class="secondary" href={resolve('/spec')}>Spec</a>
		<a class="secondary" href={resolve('/llms.txt')}>llms.txt</a>
		<a
			class="secondary"
			href={resolve('/stats')}
			aria-current={page.route.id === '/stats' ? 'page' : undefined}>Stats</a
		>
		<a class="button primary" href={resolve('/dashboard')}>Dashboard</a>
	</nav>
</header>

<style>
	.site {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		height: 72px;
	}
	.left {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.home {
		color: var(--text);
		display: inline-flex;
		flex: none;
	}
	nav {
		display: flex;
		align-items: center;
		gap: 20px;
		font-size: 0.93rem;
	}
	nav a:not(.button) {
		color: var(--muted);
		text-decoration: none;
	}
	nav a:not(.button):hover,
	nav a[aria-current='page'] {
		color: var(--text);
	}
	@media (max-width: 600px) {
		/* Spec and llms.txt stay in the footer; the network switch matters more here. */
		nav .secondary {
			display: none;
		}
	}
	@media (max-width: 480px) {
		/* Phones: the logo, the network switch and Dashboard; Docs is in the footer. */
		.left {
			gap: 10px;
		}
		nav a:not(.button) {
			display: none;
		}
		.left :global(.switch a) {
			padding: 4px 10px;
		}
		nav {
			gap: 14px;
		}
		nav .button {
			height: 36px;
			padding: 0 12px;
		}
	}
</style>
