<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Logo from './Logo.svelte';
</script>

<header class="site">
	<a href={resolve('/')} class="home" aria-label="sub3 home"><Logo size={24} /></a>
	<nav>
		<a href={resolve('/docs')} aria-current={page.route.id === '/docs' ? 'page' : undefined}>Docs</a
		>
		<a href={resolve('/spec')}>Spec</a>
		<a href={resolve('/llms.txt')}>llms.txt</a>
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
	@media (max-width: 480px) {
		nav {
			gap: 14px;
		}
		nav .button {
			height: 36px;
			padding: 0 12px;
		}
	}
</style>
