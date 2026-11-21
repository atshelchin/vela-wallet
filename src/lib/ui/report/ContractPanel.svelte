<!--
	@component
	One contract the request touches, as the core checked it: its arguments,
	facts, potential risks and inferences. A region titled by the contract.
-->
<script lang="ts">
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Arguments from '#lib/components/Arguments.svelte';
	import Findings from '#lib/components/Findings.svelte';
	import Panel from './Panel.svelte';
	import Pending from './Pending.svelte';
	import { useReport } from './context.svelte.ts';
	import type { ContractSection } from '#lib/core/inspect.ts';

	let { contract, index }: { contract: ContractSection; index: number } = $props();
	const t = $derived(i18n.t);
	const report = useReport();
	const counts = $derived([
		...(contract.call ? [contract.call.signature] : []),
		...t.findings.contractMeta(
			contract.facts.length,
			contract.risks.length,
			contract.inferences.length
		)
	]);
</script>

<Panel
	id="contract-{index}"
	testid="contract"
	title={contract.title}
	label={contract.title}
	tone={contract.status.kind === 'Pending' ? 'pending' : undefined}
>
	{#snippet meta()}
		{#if contract.status.kind === 'NoChain'}
			{t.report.notRun.noChainChecked}
		{:else if contract.status.kind === 'Pending'}
			<span class="running">{contract.status.step}</span>
		{:else}
			{#each counts as part, i (i)}{#if i > 0}<span aria-hidden="true"> · </span>{/if}<span
					class:fn={i === 0 && contract.call}>{part}</span
				>{/each}
		{/if}
	{/snippet}

	{#if contract.status.kind === 'NoChain'}
		<p
			class="none"
			data-ev={report?.id(
				{ section: contract.title },
				'Not checked',
				'The request names no chain.'
			)}
		>
			{t.findings.notCheckedContract}
		</p>
	{:else if contract.status.kind === 'Pending'}
		<Pending step={contract.status.step} />
	{:else}
		{#if contract.call}
			<Arguments call={contract.call} section={contract.title} />
		{/if}
		<Findings
			facts={contract.facts}
			risks={contract.risks}
			inferences={contract.inferences}
			factsTitle={t.findings.factsContract}
			level={4}
			section={contract.title}
		/>
	{/if}
</Panel>

<style>
	.running {
		color: var(--ink-2);
	}
	.fn {
		font-family: var(--font-mono);
		font-size: 0.95em;
		overflow-wrap: anywhere;
	}
</style>
