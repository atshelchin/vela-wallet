<!--
	@component
	The principle, and what the header leaves out: where the data goes, the
	developer docs (with llms.txt), the account, and the theme, by name.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import Wordmark from './Wordmark.svelte';
	import { theme } from './theme.svelte.ts';
	import { i18n } from './i18n/index.svelte.ts';

	onMount(() => theme.start());
	const t = $derived(i18n.t);
</script>

<footer class="site-footer">
	<div class="container foot">
		<div class="principle">
			<Wordmark size={18} />
			<p>{t.nav.principle}</p>
		</div>
		<nav aria-label={t.nav.footer}>
			<a href={resolve('/privacy')}>{t.privacy.title}</a>
			<a href={resolve('/docs')}>{t.nav.docs}</a>
			<a href={resolve('/account')}>{t.nav.account}</a>
			<button
				type="button"
				class="theme"
				onclick={() => theme.next()}
				title={t.nav.theme(theme.value)}
				data-testid="theme"
			>
				<Icon
					name={theme.value === 'system' ? 'system' : theme.value === 'light' ? 'sun' : 'moon'}
					size={14}
				/>{t.nav.themeLabel(theme.value)}
			</button>
		</nav>
	</div>
</footer>

<style>
	.site-footer {
		margin-top: var(--space-7);
		border-top: 1px solid var(--line);
		background: var(--surface);
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3) var(--space-6);
		padding-top: var(--space-5);
		padding-bottom: var(--space-5);
	}
	.principle {
		display: grid;
		gap: var(--space-2);
	}
	.principle p {
		font-size: var(--text-md);
		font-weight: 560;
		color: var(--ink-2);
		letter-spacing: -0.01em;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-4);
	}
	nav a,
	.theme {
		color: var(--ink-3);
		font-size: var(--text-sm);
		text-decoration: none;
	}
	nav a:hover,
	.theme:hover {
		color: var(--ink);
		text-decoration: underline;
	}
	.theme {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	@media (max-width: 40rem) {
		.site-footer {
			margin-top: var(--space-5);
		}
		.foot {
			padding-top: var(--space-4);
			padding-bottom: var(--space-4);
		}
		.principle {
			gap: var(--space-1);
		}
		.principle p {
			font-size: var(--text-sm);
		}
	}
</style>
