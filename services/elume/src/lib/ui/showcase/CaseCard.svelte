<!--
	@component
	A case as a card: the action, what it acts on, a plain title and line (no
	jargon: the terms are inside the case). Words from the locale's case
	table; its one number (`count`) from the recorded gist, given by the page
	(read on the server), so a shelf of cards loads no report and never
	shifts. A made-up example says so.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { i18n } from '../i18n/index.svelte.ts';
	import Unbroken from '../text/Unbroken.svelte';
	import { sc, wordsOf } from '../i18n/showcase/index.ts';
	import { incidentDate, withCount } from './reading.ts';
	import { caseOf } from './cases.ts';

	let { id, date, count }: { id: string; date?: string | null; count?: number | null } = $props();
	const w = $derived(wordsOf(id));
	const n = $derived(count ?? null);
	const fill = (text: string) => withCount(text, n, i18n.locale.intl);
	const constructed = $derived(!!caseOf(id)?.constructed);
	const shelf = $derived(caseOf(id)?.shelf ?? 'everyday');
	const when = $derived(incidentDate(date ?? null, i18n.locale.intl));
</script>

<a
	class="card"
	href={i18n.href(resolve('/cases/[id]', { id }))}
	data-shelf={shelf}
	data-testid="case-card"
	aria-label={sc.t.cases.cardLabel(
		fill(w.cardTitle ?? w.title),
		constructed ? sc.t.cases.example : null,
		fill(w.cardLine ?? w.line),
		when
	)}
>
	<span class="title"
		><Unbroken text={fill(w.cardTitle ?? w.title)} />{#if constructed}<span
				class="example"
				data-testid="card-example">{sc.t.cases.example}</span
			>{/if}</span
	>
	<span class="line">{fill(w.cardLine ?? w.line)}</span>
	{#if when}<span class="foot">{when}</span>{/if}
</a>

<style>
	.card {
		display: grid;
		grid-template-rows: auto 1fr auto;
		gap: 0.4rem;
		height: 100%;
		padding: var(--space-4) var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		color: inherit;
		text-decoration: none;
		transition:
			border-color var(--dur) var(--ease),
			box-shadow var(--dur) var(--ease);
	}
	.card:hover {
		border-color: var(--accent-line);
		box-shadow: var(--shadow);
		text-decoration: none;
	}
	.example {
		margin-left: 0.5rem;
		padding: 0 0.4rem;
		font-weight: 500;
		vertical-align: 0.1em;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.title {
		font-size: var(--text-md);
		font-weight: 640;
		color: var(--ink);
		line-height: 1.3;
	}
	.line {
		font-size: var(--text-sm);
		color: var(--ink-2);
		line-height: 1.5;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: var(--space-2);
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: none;
		}
	}
</style>
