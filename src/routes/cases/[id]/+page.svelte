<script lang="ts">
	import CaseView from '#lib/ui/showcase/CaseView.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { sc, wordsOf } from '#lib/ui/i18n/showcase/index.ts';
	import { countOf, withCount } from '#lib/ui/showcase/reading.ts';
	import Seo from '#lib/seo/Seo.svelte';
	import { ogImage } from '#lib/seo/images.ts';
	import { article, breadcrumbs } from '#lib/seo/jsonld.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(wordsOf(data.snapshot.id));
	const n = $derived(countOf(data.snapshot));
	const title = $derived(withCount(w.cardTitle ?? w.title, n, i18n.locale.intl));
	const line = $derived(withCount(w.cardLine ?? w.line, n, i18n.locale.intl));
	/** The sources an incident's page cites and links (its fixture's), for its structured data. */
	const sources = $derived(
		Array.isArray(data.snapshot.meta.sources)
			? (data.snapshot.meta.sources as unknown[]).filter(
					(u): u is string => typeof u === 'string' && /^https:\/\//.test(u)
				)
			: []
	);
	const recorded = $derived(data.snapshot.recordedAt);
	const path = $derived(`/cases/${data.snapshot.id}`);
</script>

<Seo
	title={sc.t.case.metaTitle(title)}
	description={line}
	type="article"
	published={recorded}
	modified={recorded}
	jsonld={[
		article(i18n.tag, {
			path,
			headline: title,
			description: line,
			published: recorded,
			modified: recorded,
			citations: sources,
			image: ogImage(i18n.tag).url
		}),
		breadcrumbs(i18n.tag, [
			{ name: 'Elume', path: '/' },
			{ name: sc.t.cases.title, path: '/cases' },
			{ name: title }
		])
	]}
/>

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
