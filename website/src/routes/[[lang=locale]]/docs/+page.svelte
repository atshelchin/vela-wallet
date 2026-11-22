<script lang="ts">
	// sub3.dev/docs: the step-by-step integration guide for developers (src/lib/docs/human.md, or its translation).
	// Coding agents get the same integration in one file at /llms.txt (English only, like /spec and /examples.txt).
	import Seo from '#lib/components/Seo.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let article: HTMLElement;

	// The code blocks come from the rendered Markdown, so their Copy buttons are handled here.
	onMount(() => {
		const timers = new WeakMap<HTMLButtonElement, ReturnType<typeof setTimeout>>();
		async function click(event: MouseEvent) {
			const button = (event.target as Element | null)?.closest('button.copy');
			if (!(button instanceof HTMLButtonElement)) return;
			const code = button.closest('figure')?.querySelector('code');
			if (!code) return;
			try {
				await navigator.clipboard.writeText(code.textContent ?? '');
				button.textContent = t('docs.copied');
			} catch {
				// No clipboard access (an insecure origin, a denied permission): select it for a manual copy.
				getSelection()?.selectAllChildren(code);
				button.textContent = t('docs.selected');
			}
			clearTimeout(timers.get(button));
			timers.set(
				button,
				setTimeout(() => (button.textContent = t('docs.copy')), 1600)
			);
		}
		article.addEventListener('click', click);
		return () => article.removeEventListener('click', click);
	});
</script>

<Seo title={t('docs.metaTitle')} description={t('docs.metaDescription')} path="/docs" />

<main class="page">
	<SiteHeader />

	<div class="docs">
		<aside class="toc">
			<nav aria-label={t('docs.tocLabel')}>
				<p class="eyebrow">{t('docs.tocHeading')}</p>
				<ol>
					{#each data.toc as heading (heading.id)}
						<li><a href="#{heading.id}">{heading.text}</a></li>
					{/each}
				</ol>
				<p class="eyebrow more">{t('docs.alsoHeading')}</p>
				<ul>
					<li><a href={resolve('/spec')}>{t('docs.linkSpec')}</a></li>
					<li><a href={resolve('/llms.txt')}>{t('docs.linkLlms')}</a></li>
					<li><a href={resolve('/examples.txt')}>{t('docs.linkExamples')}</a></li>
				</ul>
			</nav>
		</aside>

		<!-- The guide is our own Markdown, rendered at build time (src/lib/docs/human.ts). -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<article class="prose" bind:this={article}>{@html data.html}</article>
	</div>
</main>

<style>
	.docs {
		display: grid;
		grid-template-columns: 200px minmax(0, 1fr);
		gap: 56px;
		align-items: start;
		padding-top: 32px;
	}

	/* Table of contents */
	.toc {
		position: sticky;
		top: 24px;
		max-height: calc(100vh - 48px);
		overflow-y: auto;
		font-size: 0.88rem;
	}
	.toc .eyebrow {
		margin: 0 0 10px;
	}
	.toc .more {
		margin-top: 24px;
	}
	.toc ol,
	.toc ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.toc li + li {
		margin-top: 2px;
	}
	.toc a {
		display: block;
		padding: 4px 0;
		color: var(--muted);
		text-decoration: none;
		line-height: 1.35;
	}
	.toc a:hover {
		color: var(--text);
	}

	@media (max-width: 860px) {
		.docs {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
			padding-top: 8px;
		}
		.toc {
			position: static;
			max-height: none;
			border: 1px solid var(--line);
			border-radius: var(--radius);
			background: var(--surface);
			padding: 16px 18px;
		}
		.toc ol {
			columns: 2 180px;
			column-gap: 24px;
		}
		.toc .more,
		.toc ul {
			display: none;
		}
	}

	/* The rendered guide */
	.prose {
		max-width: 720px;
		font-size: 1rem;
		line-height: 1.7;
		min-width: 0;
	}
	.prose :global(h1) {
		font-size: clamp(2rem, 5vw, 2.6rem);
		margin-bottom: 0.4em;
	}
	.prose :global(h1 + p) {
		font-size: 1.1rem;
		color: var(--muted);
	}
	.prose :global(h2) {
		font-size: 1.45rem;
		margin: 2.4em 0 0.7em;
		padding-top: 1.4em;
		border-top: 1px solid var(--line);
		scroll-margin-top: 24px;
	}
	.prose :global(h3) {
		font-size: 1.1rem;
		margin: 1.8em 0 0.6em;
		scroll-margin-top: 24px;
	}
	.prose :global(.anchor) {
		color: inherit;
		text-decoration: none;
	}
	.prose :global(.anchor::after) {
		content: '#';
		margin-left: 0.35em;
		color: var(--faint);
		opacity: 0;
		transition: opacity 0.15s;
	}
	.prose :global(.anchor:hover::after),
	.prose :global(.anchor:focus-visible::after) {
		opacity: 1;
	}
	.prose :global(p),
	.prose :global(ul),
	.prose :global(ol) {
		margin: 0 0 1em;
	}
	.prose :global(ul),
	.prose :global(ol) {
		padding-left: 1.3em;
	}
	.prose :global(li + li) {
		margin-top: 0.35em;
	}
	.prose :global(li::marker) {
		color: var(--faint);
	}
	.prose :global(a:not(.anchor)) {
		color: var(--text);
		text-decoration-color: var(--line-strong);
	}
	.prose :global(a:not(.anchor):hover) {
		text-decoration-color: currentColor;
	}
	.prose :global(strong) {
		font-weight: 600;
	}
	.prose :global(:not(pre) > code) {
		font-size: 0.86em;
		padding: 0.12em 0.36em;
		border-radius: 6px;
		background: var(--surface-2);
		border: 1px solid var(--line);
		overflow-wrap: anywhere;
		font-variant-ligatures: none;
	}

	/* Code blocks: a caption bar with the language and a Copy button. */
	.prose :global(figure.code) {
		margin: 0 0 1.2em;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--surface);
		overflow: hidden;
	}
	.prose :global(figure.code figcaption) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 38px;
		padding: 0 6px 0 14px;
		border-bottom: 1px solid var(--line);
		background: var(--surface-2);
		font-family: var(--mono);
		font-size: 0.75rem;
		color: var(--muted);
	}
	.prose :global(button.copy) {
		height: 28px;
		padding: 0 10px;
		font-size: 0.78rem;
		border-radius: 7px;
		border-color: transparent;
		background: transparent;
		color: var(--muted);
	}
	.prose :global(button.copy:hover) {
		background: var(--surface);
		border-color: var(--line);
		color: var(--text);
	}
	.prose :global(figure.code pre) {
		margin: 0;
		padding: 14px 16px;
		overflow-x: auto;
		font-size: 0.82rem;
		line-height: 1.6;
		tab-size: 2;
		font-variant-ligatures: none;
	}
	.prose :global(figure.code code) {
		font-size: inherit;
	}

	/* Collapsed notes, such as the optional command-line setup */
	.prose :global(details) {
		margin: 0 0 1.2em;
		padding: 0 16px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--surface);
	}
	.prose :global(summary) {
		padding: 12px 0;
		cursor: pointer;
		color: var(--muted);
		font-size: 0.95rem;
	}
	.prose :global(summary:hover),
	.prose :global(details[open] summary) {
		color: var(--text);
	}
	.prose :global(details[open]) {
		padding-bottom: 4px;
	}
	.prose :global(details > :not(summary):first-of-type) {
		margin-top: 4px;
	}

	/* Tables */
	.prose :global(.table-wrap) {
		margin: 0 0 1.2em;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--surface);
	}
	.prose :global(table) {
		font-size: 0.9rem;
		line-height: 1.5;
	}
	.prose :global(th) {
		background: var(--surface-2);
		white-space: nowrap;
	}
	.prose :global(th),
	.prose :global(td) {
		padding: 10px 14px;
		vertical-align: top;
	}
	.prose :global(td:first-child) {
		min-width: 9em;
	}
</style>
