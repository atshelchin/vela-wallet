<script lang="ts">
	// The footer on every page except the hosted sign-in, checkout and wallet-bridge pages (see +layout.svelte).
	import { resolve } from '$app/paths';
	import Logo from './Logo.svelte';
	import LanguageMenu from './LanguageMenu.svelte';
	import { ENVIRONMENT } from '#lib/config.ts';
	import { PRODUCTION_SITE, SANDBOX_SITE } from '#lib/docs/sites.ts';
	import { t } from '#lib/i18n/index.ts';
	import { appHref, demoHref, localHref } from '#lib/i18n/links.ts';
</script>

<footer class="site-footer">
	<div class="inner">
		<div class="brand">
			<a href={localHref('/')} class="home" aria-label={t('common.homeLabel')}><Logo size={18} /></a
			>
			<p>{t('common.footerTagline')}</p>
		</div>
		<nav aria-label={t('common.footerLabel')}>
			<a href={localHref('/docs')}>{t('common.navDocs')}</a>
			<a href={resolve('/spec')}>{t('common.navSpec')}</a>
			<a href={resolve('/llms.txt')}>llms.txt</a>
			<a href={resolve('/examples.txt')}>{t('common.navExamples')}</a>
			<a href={appHref('/dashboard')}>{t('common.navDashboard')}</a>
			<a href={appHref('/account')}>{t('common.navAccount')}</a>
			<a href={localHref('/stats')}>{t('common.navStats')}</a>
			<a href={demoHref()} rel="external">{t('common.navDemo')}</a>
			{#if ENVIRONMENT === 'production'}
				<a href={SANDBOX_SITE} rel="external">{t('common.footerTrySandbox')}</a>
			{:else if ENVIRONMENT === 'sandbox'}
				<a href={PRODUCTION_SITE} rel="external">{t('common.footerProduction')}</a>
			{/if}
			<LanguageMenu />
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
