<script lang="ts">
	import { resolve } from '$app/paths';
	import Logo from './Logo.svelte';
</script>

<header class="site">
	<a href={resolve('/')} class="home" aria-label="sub3 home"><Logo size={24} /></a>
	<nav>
		<a href={resolve('/llms.txt')}>llms.txt</a>
		<a class="button primary" href={resolve('/dashboard')}>Dashboard</a>
	</nav>
</header>

<style>
	.site {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 72px;
	}
	.home {
		color: var(--text);
		display: inline-flex;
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
	nav a:not(.button):hover {
		color: var(--text);
	}
</style>
