<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { t } from '#lib/i18n/index.ts';
	import { appHref, CONTENT_ROUTES, localHref } from '#lib/i18n/links.ts';
	import Logo from './Logo.svelte';
	import EnvironmentSwitch from './EnvironmentSwitch.svelte';
</script>

<header class="site">
	<div class="left">
		<a href={localHref('/')} class="home" aria-label={t('common.homeLabel')}><Logo size={24} /></a>
		<EnvironmentSwitch />
	</div>
	<nav>
		<a
			href={localHref('/docs')}
			aria-current={page.route.id === CONTENT_ROUTES['/docs'] ? 'page' : undefined}
			>{t('common.navDocs')}</a
		>
		<a class="secondary" href={resolve('/spec')}>{t('common.navSpec')}</a>
		<a class="secondary" href={resolve('/llms.txt')}>llms.txt</a>
		<a
			class="secondary"
			href={localHref('/stats')}
			aria-current={page.route.id === CONTENT_ROUTES['/stats'] ? 'page' : undefined}
			>{t('common.navStats')}</a
		>
		<a class="button primary" href={appHref('/dashboard')}>{t('common.navDashboard')}</a>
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
			height: auto;
			min-height: 36px;
			padding: 4px 12px;
			/* Longer words in some languages ("Tableau de bord") wrap rather than push the page wider. */
			max-width: 34vw;
			white-space: normal;
			text-align: center;
			line-height: 1.15;
		}
	}
	@media (max-width: 420px) {
		/* Narrow phones: the mark alone and a compact switch, so the switch and Dashboard fit in every language
		   (Japanese has the longest labels: メインネット, サンドボックス, ダッシュボード). */
		.home :global(.logo svg + svg) {
			display: none;
		}
		.left :global(.switch) {
			font-size: 0.75rem;
		}
		.left :global(.switch a) {
			padding: 4px 8px;
		}
		nav .button {
			font-size: 0.85rem;
			padding: 4px 10px;
		}
	}
</style>
