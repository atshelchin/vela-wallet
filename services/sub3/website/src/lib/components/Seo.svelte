<script lang="ts">
	// The <head> of a page for search engines, link previews and agents: title, description, canonical URL, the same
	// page in every language (hreflang), Open Graph and, given `jsonLd`, structured data. Content pages pass `path`;
	// a page without translations (the specification) passes `path` undefined and `canonical` itself.
	import { asset } from '$app/paths';
	import { SITE } from '#lib/config.ts';
	import { locale, LOCALES, OG_LOCALE } from '#lib/i18n/index.ts';
	import type { ContentPath } from '#lib/i18n/links.ts';
	import { alternates, INDEXED, pageUrl } from '#lib/i18n/seo.ts';

	let {
		title,
		description,
		path,
		canonical,
		index = true,
		jsonLd
	}: {
		title: string;
		description?: string;
		path?: ContentPath;
		canonical?: string;
		index?: boolean;
		jsonLd?: Record<string, unknown> | Record<string, unknown>[];
	} = $props();

	const lang = $derived(locale());
	const url = $derived(path ? pageUrl(path, lang) : canonical);
	const image = $derived(new URL(asset('brand/sub3-og.png'), SITE).href);
	// A "<" in the data can never close the script element early.
	const ld = $derived(jsonLd ? JSON.stringify(jsonLd).replaceAll('<', '\\u003c') : undefined);
	// Written as a string: a closing script tag cannot appear in this component's own script.
	const ldElement = $derived(
		ld ? `<script type="application/ld+json">${ld}<${'/'}script>` : undefined
	);
</script>

<svelte:head>
	<title>{title}</title>
	{#if description}<meta name="description" content={description} />{/if}
	{#if !INDEXED || !index}<meta name="robots" content="noindex" />{/if}
	{#if url}<link rel="canonical" href={url} />{/if}
	{#if path}
		{#each alternates(path) as alt (alt.hreflang)}
			<link rel="alternate" hreflang={alt.hreflang} href={alt.href} />
		{/each}
	{/if}
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="sub3" />
	<meta property="og:title" content={title} />
	{#if description}<meta property="og:description" content={description} />{/if}
	{#if url}<meta property="og:url" content={url} />{/if}
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:locale" content={OG_LOCALE[lang]} />
	{#if path}
		{#each LOCALES.filter((l) => l !== lang) as other (other)}
			<meta property="og:locale:alternate" content={OG_LOCALE[other]} />
		{/each}
	{/if}
	<meta name="twitter:card" content="summary_large_image" />
	{#if ldElement}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- structured data, not markup -->
		{@html ldElement}
	{/if}
</svelte:head>
