<!--
	The error page, in the reader's language: an address with no page (404, an unknown case)
	or a page that failed. The ways back are the two places to start from: /inspect and /cases.
	The error's own message (English, for developers) is not shown.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';

	const t = $derived(i18n.t);
	const missing = $derived(page.status === 404);
	const title = $derived(missing ? t.error.notFoundTitle : t.error.failedTitle);
	const text = $derived(
		!missing ? t.error.failed : page.route.id === '/cases/[id]' ? t.error.noCase : t.error.notFound
	);
</script>

<svelte:head>
	<title>{t.error.metaTitle(title)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main" class="container error" data-testid="error-page" data-status={page.status}>
	<p class="status">{t.error.status(page.status)}</p>
	<h1>{title}</h1>
	<p>{text}</p>
	<ul class="ways">
		<li><a href={i18n.href(resolve('/inspect'))}>{t.error.inspect}</a></li>
		<li><a href={i18n.href(resolve('/cases'))}>{t.error.cases}</a></li>
	</ul>
</main>

<style>
	.error {
		display: grid;
		gap: var(--space-3);
		padding-top: var(--space-7);
		padding-bottom: var(--space-8);
		max-width: var(--measure);
	}
	h1 {
		margin: 0;
	}
	p {
		margin: 0;
	}
	.status {
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
		margin: var(--space-2) 0 0;
		padding: 0;
		list-style: none;
	}
</style>
