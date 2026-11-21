<!--
	@component
	Findings (risks, effects, inferences, unknowns) as the core states them:
	title, detail, and the basis. When shown in the report's summary, each
	also names the evidence section it comes from, as a link to it.
-->
<script lang="ts" module>
	export interface Origin {
		/** Panel id to open. */
		panel: string;
		/** Which section, for its name in the interface's language. */
		name: 'request' | 'signature' | 'chain' | 'appData' | 'simulation' | 'contract' | 'readable';
		/** The core's title, for a contract or a rendering. */
		title: string;
	}
</script>

<script lang="ts">
	import { SEP } from '#lib/ui/sep.ts';
	import OriginalMark from '../OriginalMark.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import Provenance from '#lib/components/Provenance.svelte';
	import Text from '../Text.svelte';
	import { useReport, type EvAt } from './context.svelte.ts';
	import type { Finding } from '#lib/core/inspect.ts';

	let {
		items,
		at,
		origins,
		tone = 'plain'
	}: {
		items: Pick<Finding, 'title' | 'detail' | 'basis'>[];
		at?: EvAt | EvAt[];
		/** Per item, where it sits in the evidence (summary only). */
		origins?: Origin[];
		tone?: 'plain' | 'risk' | 'unknown' | 'effect';
	} = $props();
	const report = useReport();
	const originName = (o: Origin) => {
		const p = i18n.t.report.panel;
		switch (o.name) {
			case 'request':
				return i18n.t.report.request;
			case 'contract':
				return o.title;
			case 'readable':
				return p.readable(o.title);
			default:
				return p[o.name];
		}
	};
	const atOf = (i: number) => (Array.isArray(at) ? at[i] : at);
</script>

<OriginalMark />
<ul class="findings" data-tone={tone} lang="en">
	{#each items as item, i (i)}
		<li data-ev={report?.id(atOf(i), item.title, item.detail)}>
			<p class="title">
				<strong>{item.title}</strong><span class="sr-only">{SEP}</span>
			</p>
			{#if item.detail}<p class="detail"><Text text={item.detail} /></p>{/if}
			<p class="meta">
				<Provenance basis={item.basis} />
				{#if origins?.[i]}
					{@const origin = origins[i]}
					<button
						type="button"
						class="origin"
						onclick={(e) =>
							report?.revealPanel(
								e.currentTarget.closest('[data-report]') ?? document,
								origin.panel
							)}
						><span class="sr-only">{i18n.t.report.showInEvidence}</span>{originName(origin)}</button
					>
				{/if}
			</p>
		</li>
	{/each}
</ul>

<style>
	.findings {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-3);
	}
	li {
		position: relative;
		display: grid;
		gap: 0.3rem;
		padding: 0.1rem 0 0.1rem var(--space-4);
		border-left: 2px solid var(--line-strong);
	}
	[data-tone='risk'] li {
		border-left-color: var(--ink-2);
	}
	[data-tone='unknown'] li {
		border-left: 2px dotted var(--basis-inconclusive-line);
	}
	[data-tone='effect'] li {
		border-left-color: var(--accent-line);
	}
	.title {
		font-weight: 620;
		color: var(--ink);
		line-height: 1.4;
	}
	.detail {
		color: var(--ink-2);
		line-height: 1.55;
		overflow-wrap: anywhere;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.3rem 0.75rem;
	}
	.origin {
		padding: 0;
		border: 0;
		background: none;
		font-size: var(--text-xs);
		color: var(--ink-3);
		text-decoration: underline;
		text-decoration-color: var(--line-strong);
		text-underline-offset: 0.2em;
		cursor: pointer;
		text-align: left;
		overflow-wrap: anywhere;
	}
	.origin:hover {
		color: var(--accent);
		text-decoration-color: currentColor;
	}
</style>
