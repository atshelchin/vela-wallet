<!--
	@component
	A page's head for search engines, link previews and agents: its title and description (the
	page's own words, in its language), canonical URL, hreflang alternates (each live locale and
	`x-default`), Open Graph and Twitter card tags, and its structured data. A page that may not be
	indexed (#lib/seo/site.ts `indexable`, or `noindex`) gets `noindex` and no canonical or
	alternates. Every page renders exactly one of these.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { isLive, LIVE_LOCALES, REGISTRY } from '#lib/locale/registry.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { ogImage } from './images.ts';
	import { jsonLd } from './jsonld.ts';
	import { absolute, alternates, indexable, pagePath } from './site.ts';

	interface Props {
		title: string;
		description?: string;
		type?: 'website' | 'article';
		/** Structured data nodes (#lib/seo/jsonld.ts), true of what this page shows. */
		jsonld?: Record<string, unknown>[];
		/** Never indexed, whatever the path (an error page). */
		noindex?: boolean;
		/** An article's times (ISO). */
		published?: string;
		modified?: string;
	}
	let {
		title,
		description,
		type = 'website',
		jsonld = [],
		noindex = false,
		published,
		modified
	}: Props = $props();

	const locale = $derived(i18n.tag);
	const path = $derived(pagePath(page.url));
	const index = $derived(!noindex && indexable(page.url));
	const canonical = $derived(absolute(locale, path));
	const alts = $derived(index && isLive(locale) ? alternates(path) : []);
	const others = $derived(LIVE_LOCALES.filter((l) => l !== locale));
	const image = $derived(ogImage(locale));
	const imageAlt = $derived(`Elume · ${i18n.t.landing.title}`);
	/** The structured data as its script element (its end tag split, so this block stays open). */
	const END = '</' + 'script>';
	const ld = $derived(
		jsonld.length ? `<script type="application/ld+json">${jsonLd(jsonld)}${END}` : ''
	);
</script>

<svelte:head>
	<title>{title}</title>
	{#if description}<meta name="description" content={description} />{/if}
	{#if index}
		<link rel="canonical" href={canonical} />
		{#each alts as a (a.hreflang)}<link
				rel="alternate"
				hreflang={a.hreflang}
				href={a.href}
			/>{/each}
	{:else}
		<meta name="robots" content="noindex" />
	{/if}
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content="Elume" />
	<meta property="og:title" content={title} />
	{#if description}<meta property="og:description" content={description} />{/if}
	{#if index}<meta property="og:url" content={canonical} />{/if}
	<meta property="og:locale" content={REGISTRY[locale].ogLocale} />
	{#if index}
		{#each others as l (l)}<meta
				property="og:locale:alternate"
				content={REGISTRY[l].ogLocale}
			/>{/each}
	{/if}
	<meta property="og:image" content={image.url} />
	<meta property="og:image:width" content={String(image.width)} />
	<meta property="og:image:height" content={String(image.height)} />
	<meta property="og:image:alt" content={imageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	{#if description}<meta name="twitter:description" content={description} />{/if}
	<meta name="twitter:image" content={image.url} />
	{#if type === 'article' && published}
		<meta property="article:published_time" content={published} />
		<meta property="article:modified_time" content={modified ?? published} />
	{/if}
	{#if ld}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- JSON built here, with <, > and & escaped (jsonld.ts) -->
		{@html ld}
	{/if}
</svelte:head>
