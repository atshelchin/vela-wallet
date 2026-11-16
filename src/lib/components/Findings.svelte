<!--
	@component
	The three kinds of statement in an Inspect report, always kept apart:
	facts, potential risks, uncertain inferences. What goes where is decided
	in the core (elume_core::inspect); this only renders it.
-->
<script lang="ts">
	import Provenance from '#lib/components/Provenance.svelte';
	import type { Fact, Finding } from '#lib/core/inspect.ts';

	let {
		facts,
		risks,
		effects = [],
		inferences,
		factsTitle,
		level = 3
	}: {
		facts: Fact[];
		risks: Finding[];
		/** What the request does (assets it sends): effects, not risk indicators. */
		effects?: Finding[];
		inferences: Finding[];
		factsTitle: string;
		level?: 3 | 4;
	} = $props();
	const heading = $derived(`h${level}`);
</script>

<section data-testid="facts">
	<svelte:element this={heading}>{factsTitle}</svelte:element>
	{#if facts.length === 0}
		<p class="muted">None.</p>
	{:else}
		<dl>
			{#each facts as fact, i (i)}
				<dt>{fact.label}</dt>
				<dd><code>{fact.value}</code></dd>
				<dd class="provenance"><Provenance basis={fact.basis} /></dd>
			{/each}
		</dl>
	{/if}
</section>

<section data-testid="risks">
	<svelte:element this={heading} class="risks">Potential risks</svelte:element>
	{#if risks.length === 0}
		<p class="muted">None found at this stage. That is not a finding that the request is safe.</p>
	{:else}
		<ul>
			{#each risks as risk, i (i)}
				<li><strong>{risk.title}</strong>: {risk.detail} <Provenance basis={risk.basis} /></li>
			{/each}
		</ul>
	{/if}
</section>

{#if effects.length > 0}
	<section data-testid="effects">
		<svelte:element this={heading}>Effects (what the request does)</svelte:element>
		<ul>
			{#each effects as effect, i (i)}
				<li>
					<strong>{effect.title}</strong>: {effect.detail}
					<Provenance basis={effect.basis} />
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section data-testid="inferences">
	<svelte:element this={heading}>Inferences (uncertain)</svelte:element>
	{#if inferences.length === 0}
		<p class="muted">None.</p>
	{:else}
		<ul>
			{#each inferences as inference, i (i)}
				<li>
					<strong>{inference.title}</strong>: {inference.detail}
					<Provenance basis={inference.basis} />
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.risks {
		color: #8a5a00;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr minmax(8rem, max-content);
		gap: 0.25rem 1rem;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
	.muted {
		color: #666;
	}
</style>
