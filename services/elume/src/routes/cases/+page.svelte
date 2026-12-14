<script lang="ts">
	import { sc } from '#lib/ui/i18n/showcase/index.ts';
	import CaseCard from '#lib/ui/showcase/CaseCard.svelte';
	import { CASES } from '#lib/ui/showcase/cases.ts';
	import { dateOf, recordedIds } from '#lib/ui/showcase/snapshots.ts';
	import { withCount } from '#lib/ui/showcase/reading.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { wordsOf } from '#lib/ui/i18n/showcase/index.ts';
	import Seo from '#lib/seo/Seo.svelte';
	import { breadcrumbs, itemList } from '#lib/seo/jsonld.ts';
	import { resolve } from '$app/paths';
	import type { Filter } from './+page.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const FILTERS: Filter[] = ['everyday', 'incident'];
	// The URL's shelf on the first paint; the buttons change it in place.
	// svelte-ignore state_referenced_locally
	let filter = $state<Filter>(data.shelf);
	const s = $derived(sc.t.cases);
	const recorded = new Set(recordedIds());
	const shown = $derived(CASES.filter((c) => recorded.has(c.id) && c.shelf === filter));
	/**
	 * The other shelf, as plain links after the page's content (navigation, not reading): every
	 * case is one plain link away from this page, whichever shelf is shown.
	 */
	const others = $derived(CASES.filter((c) => recorded.has(c.id) && c.shelf !== filter));
	/** A case's title, as its card says it. */
	const titleOf = (id: string) => {
		const w = wordsOf(id);
		return withCount(w.cardTitle ?? w.title, data.counts[id] ?? null, i18n.locale.intl);
	};
	const all = $derived(
		CASES.filter((c) => recorded.has(c.id)).map((c) => ({
			name: titleOf(c.id),
			path: `/cases/${c.id}`
		}))
	);

	function choose(f: Filter) {
		filter = f;
		const url = new URL(location.href);
		if (f === 'everyday') url.searchParams.delete('shelf');
		else url.searchParams.set('shelf', f);
		history.replaceState(history.state, '', url);
	}
</script>

<Seo
	title={s.metaTitle}
	description={s.description}
	jsonld={[
		breadcrumbs(i18n.tag, [{ name: 'Elume', path: '/' }, { name: s.title }]),
		itemList(i18n.tag, all)
	]}
/>

<main id="main" class="container page">
	<header class="head">
		<h1>{s.title}</h1>
		<p class="lede">{s.lede}</p>
	</header>

	<div class="filters" role="tablist" aria-label={s.filters}>
		{#each FILTERS as f (f)}
			<button type="button" role="tab" aria-selected={filter === f} onclick={() => choose(f)}
				>{s.filter[f]}</button
			>
		{/each}
	</div>

	<ul class="grid" data-testid="case-list">
		{#each shown as c (c.id)}
			<li>
				<CaseCard
					id={c.id}
					date={c.shelf === 'incident' ? dateOf(c.id) : null}
					count={data.counts[c.id]}
				/>
			</li>
		{/each}
	</ul>
</main>
{#if others.length}
	<nav class="container also" aria-labelledby="also-title" data-testid="case-also">
		<h2 id="also-title">
			{filter === 'everyday' ? sc.t.landing.shelfIncidents : sc.t.landing.shelfEveryday}
		</h2>
		<ul>
			{#each others as c (c.id)}
				<li><a href={i18n.href(resolve('/cases/[id]', { id: c.id }))}>{titleOf(c.id)}</a></li>
			{/each}
		</ul>
	</nav>
{/if}

<style>
	.page {
		padding-top: var(--space-6);
		padding-bottom: var(--space-8);
	}
	.head {
		display: grid;
		gap: var(--space-3);
		max-width: var(--measure);
		margin-bottom: var(--space-5);
	}
	h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	.lede {
		color: var(--ink-2);
		font-size: var(--text-md);
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-4);
	}
	.filters button {
		min-height: 2.1rem;
		padding: 0 0.9rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink-2);
		font-size: var(--text-sm);
		font-weight: 560;
		cursor: pointer;
	}
	.filters button[aria-selected='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--ink-inverse);
	}
	.also {
		margin-top: calc(-1 * var(--space-6));
		padding-bottom: var(--space-7);
	}
	.also h2 {
		margin-bottom: var(--space-2);
		font-size: var(--text-base);
		font-weight: 650;
		color: var(--ink-2);
	}
	.also ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--text-sm);
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16.5rem, 1fr));
		gap: var(--space-3);
	}
</style>
