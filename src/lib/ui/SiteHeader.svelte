<!--
	@component
	Signed out: the logo, Inspect, Cases, the language, the theme, and the
	account (a link to /account). Signed in, the account link is the address's
	identicon. The rest (data, developers) is in the footer.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Wordmark from './Wordmark.svelte';
	import Icon from './Icon.svelte';
	import { theme } from './theme.svelte.ts';
	import Identicon from './identity/Identicon.svelte';
	import { account } from '#lib/account/session.svelte.ts';
	import { i18n } from './i18n/index.svelte.ts';
	import LanguageMenu from './LanguageMenu.svelte';
	import { localeOfPath } from '#lib/locale/url.ts';
	import { sc } from './i18n/showcase/index.ts';
	import { short4 } from '#lib/format/address.ts';

	onMount(() => {
		account.start();
		theme.start();
	});
	const t = $derived(i18n.t);

	/** Whether the page is `path` or under it, in whichever language. */
	const current = (path: string) => {
		const here = localeOfPath(page.url.pathname).rest;
		return here === path || here.startsWith(`${path}/`);
	};
	/** The verified address, once signed in (never before). */
	const me = $derived(account.signedIn ? account.address : null);
	const short = $derived(me ? short4(me) : '');
</script>

<a class="skip" href="#main">{t.nav.skip}</a>
<header class="site-header">
	<div class="container bar">
		<a class="brand" href={i18n.href(resolve('/'))} aria-label={t.nav.home}><Wordmark /></a>
		<nav aria-label={t.nav.main}>
			<a
				href={i18n.href(resolve('/inspect'))}
				aria-current={current('/inspect') ? 'page' : undefined}>{t.nav.inspect}</a
			>
			<a href={i18n.href(resolve('/cases'))} aria-current={current('/cases') ? 'page' : undefined}
				>{sc.t.nav.cases}</a
			>
		</nav>
		<div class="tools">
			<LanguageMenu />
			<!-- The theme: one tap cycles system · light · dark. -->
			<button
				type="button"
				class="theme"
				onclick={() => theme.next()}
				title={t.nav.theme(theme.value)}
				aria-label={t.nav.theme(theme.value)}
				data-testid="header-theme"
				><Icon
					name={theme.value === 'system' ? 'system' : theme.value === 'light' ? 'sun' : 'moon'}
					size={16}
				/></button
			>
			{#if me}
				<a
					class="account"
					href={i18n.href(resolve('/account'))}
					aria-current={current('/account') ? 'page' : undefined}
					aria-label="{t.nav.accountOf} {short}"
					title="{t.nav.accountOf} {short}"
					data-testid="header-account"
				>
					<Identicon address={me} size={24} enlarge={false} />
				</a>
			{:else}
				<!-- Signed out: the same place, by name; on a phone the icon alone. -->
				<a
					class="account-link"
					href={i18n.href(resolve('/account'))}
					aria-current={current('/account') ? 'page' : undefined}
					aria-label={t.nav.account}
					data-testid="header-account-link"
					><Icon name="user" size={16} /><span class="word">{t.nav.account}</span></a
				>
			{/if}
		</div>
	</div>
</header>

<style>
	.theme {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: var(--ink-2);
		cursor: pointer;
	}
	.theme:hover {
		background: var(--surface-2);
		color: var(--ink);
	}
	.skip {
		position: absolute;
		left: 1rem;
		top: -3rem;
		z-index: 100;
		padding: 0.5rem 0.9rem;
		border-radius: var(--radius);
		background: var(--ink);
		color: var(--ink-inverse);
		text-decoration: none;
	}
	.skip:focus {
		top: 0.75rem;
	}
	.site-header {
		position: sticky;
		top: 0;
		z-index: 20;
		border-bottom: 1px solid var(--line);
		/* Opaque: what scrolls under it must not show through. */
		background: var(--bg);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: var(--space-5);
		height: 3.75rem;
	}
	.brand {
		text-decoration: none;
		border-radius: var(--radius);
	}
	nav {
		display: flex;
		gap: var(--space-1);
	}
	nav a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.4rem 0.7rem;
		border-radius: var(--radius);
		color: var(--ink-2);
		font-weight: 560;
		font-size: var(--text-base);
		text-decoration: none;
	}
	nav a:hover {
		color: var(--ink);
		background: var(--surface-2);
	}
	nav a[aria-current='page'] {
		color: var(--ink);
		background: var(--surface-2);
	}
	.tools {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-left: auto;
	}
	.account {
		display: inline-grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		text-decoration: none;
	}
	.account:hover,
	.account[aria-current='page'] {
		background: var(--surface-2);
	}
	.account-link {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 2rem;
		padding: 0.35rem 0.6rem;
		border-radius: var(--radius);
		color: var(--ink-2);
		font-size: var(--text-sm);
		font-weight: 560;
		text-decoration: none;
		white-space: nowrap;
	}
	.account-link:hover,
	.account-link[aria-current='page'] {
		background: var(--surface-2);
		color: var(--ink);
	}
	@media (max-width: 30rem) {
		/* A 390 px phone holds the whole bar: nothing slides sideways. */
		.bar {
			gap: var(--space-1);
			min-width: 0;
		}
		nav {
			min-width: 0;
		}
		nav a {
			font-size: var(--text-sm);
		}
		.tools {
			gap: 0;
		}
		.account-link {
			justify-content: center;
			width: 2rem;
			padding: 0;
		}
		.account-link .word {
			display: none;
		}
		nav {
			gap: 0;
		}
		nav a {
			padding: 0.4rem 0.35rem;
			white-space: nowrap;
		}
	}
</style>
