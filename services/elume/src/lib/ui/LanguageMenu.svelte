<!--
	@component
	The language menu: the same page in each live language, as real links (crawlers follow them,
	and each language's page links every other one). Each language is listed by its own name, in
	its own script and `lang` (#lib/locale/registry.ts); no flags. A disclosure, so it scales
	past two languages. Following a link keeps the page's state where the page is the same route
	(a report stays open) and carries the fragment (a request in `#r=…`) along.
-->
<script lang="ts">
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { LIVE_LOCALES, REGISTRY, type LiveLocale } from '#lib/locale/registry.ts';
	import { localeOfPath, localePath } from '#lib/locale/url.ts';
	import Icon from './Icon.svelte';
	import { colonOf } from './sep.ts';
	import { CHOICE_KEY, i18n } from './i18n/index.svelte.ts';

	let open = $state(false);
	const t = $derived(i18n.t);
	const current = $derived(REGISTRY[i18n.tag]);

	/** This page in `l`: its path under the other prefix, its query kept. */
	const hrefIn = (l: LiveLocale) =>
		localePath(l, `${localeOfPath(page.url.pathname).rest}${page.url.search}`) as ResolvedPathname;

	function follow(e: MouseEvent, l: LiveLocale) {
		try {
			localStorage.setItem(CHOICE_KEY, l);
		} catch {
			// Not kept: the banner may offer a language again.
		}
		// The fragment is the page's own (a pasted request): it goes along, in this browser only.
		const a = e.currentTarget as HTMLAnchorElement;
		if (location.hash) a.href = `${hrefIn(l)}${location.hash}`;
		open = false;
	}
</script>

<details class="lang" bind:open data-testid="language-menu">
	<!-- On a phone the globe stands for the language's name (the label still says it): a name
	     ("繁體中文（台灣）", "Русский") does not fit beside the header's links in every language. -->
	<summary aria-label="{t.meta.language}{colonOf(i18n.code)}{current.name}"
		><span class="globe" aria-hidden="true"><Icon name="globe" size={15} /></span><span
			class="name"
			lang={current.htmlLang}>{current.name}</span
		><Icon name="chevron" size={12} /></summary
	>
	<ul>
		{#each LIVE_LOCALES as l (l)}
			<li>
				<a
					href={hrefIn(l)}
					hreflang={REGISTRY[l].hreflang[0]}
					lang={REGISTRY[l].htmlLang}
					aria-current={l === i18n.tag ? 'true' : undefined}
					data-locale={l}
					onclick={(e) => follow(e, l)}>{REGISTRY[l].name}</a
				>
			</li>
		{/each}
	</ul>
</details>

<style>
	.lang {
		position: relative;
	}
	summary {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.35rem 0.45rem;
		border-radius: var(--radius);
		color: var(--ink-2);
		font-size: var(--text-sm);
		font-weight: 560;
		cursor: pointer;
		list-style: none;
		white-space: nowrap;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover,
	.lang[open] summary {
		background: var(--surface-2);
		color: var(--ink);
	}
	ul {
		position: absolute;
		right: 0;
		top: calc(100% + 0.25rem);
		z-index: 30;
		min-width: 10rem;
		margin: 0;
		padding: var(--space-1);
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: var(--shadow);
	}
	a {
		display: block;
		padding: 0.4rem 0.6rem;
		border-radius: var(--radius-sm);
		color: var(--ink);
		font-size: var(--text-sm);
		text-decoration: none;
		white-space: nowrap;
	}
	a:hover {
		background: var(--surface-2);
	}
	a[aria-current='true'] {
		font-weight: 650;
	}
	.globe {
		display: none;
	}
	@media (max-width: 30rem) {
		summary {
			padding: 0.35rem 0.2rem;
		}
		.globe {
			display: inline-flex;
		}
		.name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
</style>
