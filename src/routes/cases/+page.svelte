<script lang="ts">
	import { sc } from '#lib/ui/i18n/showcase/index.ts';
	import CaseCard from '#lib/ui/showcase/CaseCard.svelte';
	import { CASES } from '#lib/ui/showcase/cases.ts';
	import { dateOf, recordedIds } from '#lib/ui/showcase/snapshots.ts';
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

	function choose(f: Filter) {
		filter = f;
		const url = new URL(location.href);
		if (f === 'everyday') url.searchParams.delete('shelf');
		else url.searchParams.set('shelf', f);
		history.replaceState(history.state, '', url);
	}
</script>

<svelte:head>
	<title>{s.metaTitle}</title>
	<meta name="description" content={s.description} />
</svelte:head>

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
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16.5rem, 1fr));
		gap: var(--space-3);
	}
</style>
