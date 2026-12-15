<!--
	@component
	The principle, and what the header leaves out: where the data goes and the
	developer docs (with llms.txt). The account and the theme are in the header.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import Wordmark from './Wordmark.svelte';
	import { i18n } from './i18n/index.svelte.ts';

	const t = $derived(i18n.t);
</script>

<footer class="site-footer">
	<div class="container foot">
		<div class="principle">
			<Wordmark size={18} />
			<p>{t.nav.principle}</p>
		</div>
		<nav aria-label={t.nav.footer}>
			<a href={i18n.href(resolve('/privacy'))}>{t.privacy.title}</a>
			<a href={i18n.href(resolve('/docs'))}>{t.nav.docs}</a>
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
	nav a {
		color: var(--ink-3);
		font-size: var(--text-sm);
		text-decoration: none;
	}
	nav a:hover {
		color: var(--ink);
		text-decoration: underline;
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
