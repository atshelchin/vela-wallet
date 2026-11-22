<script lang="ts">
	import { resolve } from '$app/paths';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { SITE } from '#lib/config.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo
	title="Specification · sub3"
	description="The sub3 Specification v1: the on-chain contract, HTTP API, hosted pages, website verification and every other interface sub3 promises to keep."
	canonical={`${SITE.replace(/\/$/, '')}/spec`}
/>
<svelte:head>
	<link rel="alternate" type="text/markdown" href={resolve('/spec.md')} />
</svelte:head>

<main class="page spec-page">
	<SiteHeader />

	<div class="layout">
		<aside class="toc" aria-label="Contents">
			<details open>
				<summary>Contents</summary>
				<nav>
					<ol>
						{#each data.toc as entry (entry.id)}
							<li class:sub={entry.depth === 3}><a href="#{entry.id}">{entry.text}</a></li>
						{/each}
					</ol>
				</nav>
			</details>
			<p class="formats small">
				<a href={resolve('/spec.md')}>spec.md</a>
				<a href={resolve('/abi.json')}>abi.json</a>
			</p>
		</aside>

		<article class="doc">
			<h1>{data.title}</h1>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- the repository's own docs/INTERFACES.md, rendered at build time -->
			{@html data.html}
		</article>
	</div>
</main>

<style>
	.spec-page {
		max-width: 1200px;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 24px;
		padding-top: 16px;
	}

	@media (min-width: 1000px) {
		.layout {
			grid-template-columns: 250px minmax(0, 1fr);
			gap: 56px;
		}
		.toc {
			position: sticky;
			top: 24px;
			align-self: start;
			max-height: calc(100vh - 48px);
			overflow-y: auto;
		}
		.toc summary {
			pointer-events: none;
			list-style: none;
		}
		.toc summary::-webkit-details-marker {
			display: none;
		}
	}

	.toc summary {
		cursor: pointer;
		font-size: 0.78rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		padding: 4px 0 8px;
	}
	.toc ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.toc li {
		margin: 0;
	}
	.toc li a {
		display: block;
		padding: 3px 0;
		font-size: 0.86rem;
		line-height: 1.4;
		color: var(--muted);
		text-decoration: none;
	}
	.toc li.sub a {
		padding-left: 14px;
		font-size: 0.82rem;
	}
	.toc li a:hover {
		color: var(--text);
	}
	.formats {
		display: flex;
		gap: 14px;
		margin-top: 16px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}
	.formats a {
		color: var(--muted);
		font-family: var(--mono);
	}

	.doc {
		max-width: 820px;
		min-width: 0;
	}
	.doc h1 {
		font-size: clamp(1.9rem, 4.5vw, 2.6rem);
		margin-bottom: 0.6em;
	}
	.doc :global(h2) {
		font-size: 1.45rem;
		margin: 2.4em 0 0.7em;
		padding-top: 0.2em;
		scroll-margin-top: 20px;
	}
	.doc :global(h3) {
		font-size: 1.08rem;
		margin: 2em 0 0.6em;
		scroll-margin-top: 20px;
	}
	.doc :global(h2),
	.doc :global(h3) {
		position: relative;
	}
	.doc :global(.anchor) {
		position: absolute;
		left: -1.1em;
		width: 1em;
		color: var(--faint);
		text-decoration: none;
		opacity: 0;
		transition: opacity 0.15s;
	}
	.doc :global(h2:hover .anchor),
	.doc :global(h3:hover .anchor),
	.doc :global(.anchor:focus-visible) {
		opacity: 1;
	}
	.doc :global(h2 code),
	.doc :global(h3 code) {
		font-size: 0.9em;
	}
	.doc :global(p),
	.doc :global(li) {
		line-height: 1.65;
	}
	.doc :global(ul),
	.doc :global(ol) {
		padding-left: 1.4em;
		margin: 0 0 1em;
	}
	.doc :global(li + li) {
		margin-top: 0.3em;
	}
	.doc :global(hr) {
		border: none;
		border-top: 1px solid var(--line);
		margin: 3em 0 0;
	}
	.doc :global(a) {
		color: var(--accent);
	}
	.doc :global(.anchor) {
		color: var(--faint);
	}
	.doc :global(:not(pre) > code) {
		padding: 0.12em 0.36em;
		border-radius: 6px;
		background: var(--surface-2);
		border: 1px solid var(--line);
		overflow-wrap: anywhere;
	}
	.doc :global(pre) {
		margin: 0 0 1.2em;
		padding: 14px 16px;
		overflow-x: auto;
		background: var(--surface-2);
		border: 1px solid var(--line);
		border-radius: 10px;
		line-height: 1.55;
		font-size: 0.82rem;
	}
	.doc :global(pre code) {
		font-size: inherit;
	}
	.doc :global(.table-wrap) {
		margin: 0 0 1.4em;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--surface);
	}
	.doc :global(table) {
		font-size: 0.88rem;
	}
	.doc :global(th),
	.doc :global(td) {
		padding: 9px 12px;
		vertical-align: top;
		line-height: 1.5;
	}
	.doc :global(th) {
		background: var(--surface-2);
		color: var(--muted);
		font-weight: 600;
		white-space: nowrap;
	}
	.doc :global(td code) {
		font-size: 0.84em;
	}
	.doc :global(strong) {
		font-weight: 600;
	}
</style>
