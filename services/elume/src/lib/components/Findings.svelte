<!--
	@component
	The three kinds of statement in an Inspect report, always kept apart:
	facts, potential risks, uncertain inferences. What goes where is decided
	in the core (elume_core::inspect); this only renders it.
-->
<script lang="ts">
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import FactList from '#lib/ui/report/FactList.svelte';
	import FindingList from '#lib/ui/report/FindingList.svelte';
	import type { Fact, Finding } from '#lib/core/inspect.ts';

	let {
		facts,
		risks,
		effects = [],
		inferences,
		factsTitle,
		level = 3,
		section
	}: {
		facts: Fact[];
		risks: Finding[];
		/** What the request does (assets it sends): effects, not risk indicators. */
		effects?: Finding[];
		inferences: Finding[];
		factsTitle: string;
		level?: 3 | 4;
		/** The evidence section these sit in (evidenceOf's name for it). */
		section?: string;
	} = $props();
	const t = $derived(i18n.t);
	const heading = $derived(`h${level}`);
	const at = $derived(section ? { section } : undefined);
</script>

<section class="group" data-testid="facts">
	<svelte:element this={heading} class="group-h">{factsTitle}</svelte:element>
	{#if facts.length === 0}
		<p class="none">{t.common.none}</p>
	{:else}
		<FactList {facts} {at} />
	{/if}
</section>

<section class="group" data-testid="risks">
	<svelte:element this={heading} class="group-h risks">{t.findings.risks}</svelte:element>
	{#if risks.length === 0}
		<p class="none">{t.findings.noRisks}</p>
	{:else}
		<FindingList items={risks} {at} tone="risk" />
	{/if}
</section>

{#if effects.length > 0}
	<section class="group" data-testid="effects">
		<svelte:element this={heading} class="group-h">{t.findings.effects}</svelte:element>
		<FindingList items={effects} {at} tone="effect" />
	</section>
{/if}

<section class="group" data-testid="inferences">
	<svelte:element this={heading} class="group-h">{t.findings.inferences}</svelte:element>
	{#if inferences.length === 0}
		<p class="none">{t.common.none}</p>
	{:else}
		<FindingList items={inferences} {at} />
	{/if}
</section>
