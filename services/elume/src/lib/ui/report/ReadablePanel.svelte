<!--
	@component
	One ERC-7730 rendering and what is known about its descriptor.
-->
<script lang="ts">
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Findings from '#lib/components/Findings.svelte';
	import Rendering from '#lib/components/Rendering.svelte';
	import Panel from './Panel.svelte';
	import Pending from './Pending.svelte';
	import type { ReadableSection } from '#lib/core/inspect.ts';

	let { section, index }: { section: ReadableSection; index: number } = $props();
	const t = $derived(i18n.t);
</script>

<Panel
	id="readable-{index}"
	testid="readable"
	title={t.report.panel.readable(section.title)}
	label={section.title}
	tone={section.status.kind === 'Pending' ? 'pending' : undefined}
>
	{#snippet meta()}
		{#if section.status.kind === 'NoChain'}
			{t.report.notRun.noChainRendered}
		{:else if section.status.kind === 'Pending'}
			<span class="running">{section.status.step}</span>
		{:else if section.display}
			{t.findings.readableMeta(section.display.intent)}
		{:else}
			{t.findings.noRendering}
		{/if}
	{/snippet}

	{#if section.status.kind === 'NoChain'}
		<p class="none">
			{t.findings.notRenderedReadable}
		</p>
	{:else if section.status.kind === 'Pending'}
		<Pending step={section.status.step} />
	{:else}
		{#if section.display}
			<Rendering display={section.display} section={section.title} />
		{/if}
		<Findings
			facts={section.facts}
			risks={section.risks}
			inferences={section.inferences}
			factsTitle={t.findings.factsDescriptor}
			level={4}
			section={section.title}
		/>
	{/if}
</Panel>

<style>
	.running {
		color: var(--ink-2);
	}
</style>
