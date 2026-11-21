<script lang="ts">
	import CaseView from '#lib/ui/showcase/CaseView.svelte';
	import { sc, wordsOf } from '#lib/ui/i18n/showcase/index.ts';
	import { countOf, withCount } from '#lib/ui/showcase/reading.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(wordsOf(data.snapshot.id));
	const n = $derived(countOf(data.snapshot));
	const title = $derived(withCount(w.cardTitle ?? w.title, n, 'en'));
</script>

<svelte:head>
	<title>{sc.t.case.metaTitle(title)}</title>
	<meta name="description" content={withCount(w.cardLine ?? w.line, n, 'en')} />
</svelte:head>

<main id="main" class="container page">
	{#key data.snapshot.id}
		<CaseView snapshot={data.snapshot} />
	{/key}
</main>

<style>
	.page {
		padding-top: var(--space-5);
		padding-bottom: var(--space-8);
	}
</style>
