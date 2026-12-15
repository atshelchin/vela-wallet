<!--
	@component
	A simulation of the request, in parts that never mix: observed state
	changes, what token events report, observed problems, heuristics, and the
	execution semantics the simulation does not model. Which is which is
	decided in the core; this only lays it out.
-->
<script lang="ts">
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Provenance from '#lib/components/Provenance.svelte';
	import FactList from '#lib/ui/report/FactList.svelte';
	import FindingList from '#lib/ui/report/FindingList.svelte';
	import Panel from '#lib/ui/report/Panel.svelte';
	import Pending from '#lib/ui/report/Pending.svelte';
	import Value from '#lib/ui/Value.svelte';
	import { useReport, type EvAt } from '#lib/ui/report/context.svelte.ts';
	import {
		createdKey,
		movementKey,
		observedKey,
		SIMULATION,
		storageKey
	} from '#lib/ui/report/keys.ts';
	import type { Finding, SimulationSection } from '#lib/core/inspect.ts';

	let { section }: { section: SimulationSection } = $props();
	const t = $derived(i18n.t);
	const report = useReport();
	const AT: EvAt = { section: SIMULATION };
	const ev = (key: [string, string]) => report?.id(AT, key[0], key[1]);
</script>

{#snippet findings(
	title: string,
	items: Finding[],
	empty: string,
	testid: string,
	at: EvAt = AT,
	tone: 'plain' | 'risk' | 'unknown' = 'plain'
)}
	<section class="group" data-testid={testid}>
		<h4 class="group-h">{title}</h4>
		{#if items.length === 0}
			<p class="none">{empty}</p>
		{:else}
			<FindingList {items} {at} {tone} />
		{/if}
	</section>
{/snippet}

<Panel
	id="simulation"
	testid="simulation"
	title={t.report.panel.simulation}
	tone={section.status.kind === 'Pending' ? 'pending' : undefined}
>
	{#snippet meta()}
		{#if section.skipped}
			{t.simulation.notSimulated}
		{:else if section.status.kind === 'NoChain'}
			{t.simulation.notSimulatedNoChain}
		{:else if section.status.kind === 'Pending'}
			<span class="running">{section.status.step}</span>
		{:else}
			{t.simulation.meta(
				section.observed.length,
				section.movements.length,
				section.storage.length,
				section.created.length
			)}
		{/if}
	{/snippet}

	{#if section.skipped}
		<p class="none" data-testid="skipped">{t.simulation.skipped(section.skipped)}</p>
	{:else if section.status.kind === 'NoChain'}
		<p class="none">{t.simulation.noChain}</p>
	{:else if section.status.kind === 'Pending'}
		<Pending step={section.status.step} lines={4} />
	{:else}
		<section class="group" data-testid="facts">
			<h4 class="group-h">{t.simulation.howItRan}</h4>
			<FactList facts={section.facts} at={AT} />
		</section>

		{@render findings(
			t.simulation.problems,
			section.risks,
			t.simulation.noProblems,
			'risks',
			AT,
			'risk'
		)}

		<section class="group" data-testid="observed">
			<h4 class="group-h">{t.simulation.observed}</h4>
			{#if section.observed.length === 0}
				<p class="none">{t.simulation.noObserved}</p>
			{:else}
				<table class="data">
					<thead>
						<tr
							><th>{t.simulation.col.account}</th><th>{t.simulation.col.asset}</th><th
								>{t.simulation.col.change}</th
							><th>{t.simulation.col.readFrom}</th></tr
						>
					</thead>
					<tbody>
						{#each section.observed as row, i (i)}
							<tr class:signer={row.signer} data-ev={ev(observedKey(row))}>
								<td data-label={t.simulation.col.account}
									><Value value={row.account} what={t.common.account} />{#if row.signer}<strong
											class="you"
										>
											{t.simulation.you}</strong
										>{/if}</td
								>
								<td data-label={t.simulation.col.asset}>
									{row.asset}
									{#if row.token}<span class="sub"
											><Value value={row.token} what={t.common.token} /></span
										>{/if}
								</td>
								<td data-label={t.simulation.col.change}
									><code class="amount" class:out={row.change.startsWith('-')}>{row.change}</code
									></td
								>
								<td data-label={t.simulation.col.readFrom}
									><Provenance basis={row.basis} compact /></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>

		<section class="group" data-testid="movements">
			<h4 class="group-h">{t.simulation.movements}</h4>
			{#if section.movements.length === 0}
				<p class="none">{t.simulation.noMovements}</p>
			{:else}
				<table class="data">
					<thead>
						<tr
							><th>{t.simulation.col.event}</th><th>{t.simulation.col.asset}</th><th
								>{t.simulation.col.from}</th
							><th>{t.simulation.col.to}</th><th>{t.simulation.col.amount}</th><th
								>{t.simulation.col.readFrom}</th
							></tr
						>
					</thead>
					<tbody>
						{#each section.movements as row, i (i)}
							<tr class:signer={row.involves_signer} data-ev={ev(movementKey(row))}>
								<td data-label={t.simulation.col.event}>{row.event}</td>
								<td data-label={t.simulation.col.asset}
									>{row.asset}
									<span class="sub"><Value value={row.token} what={t.common.token} /></span></td
								>
								<td data-label={t.simulation.col.from}
									><Value value={row.from} what={t.common.address} /></td
								>
								<td data-label={t.simulation.col.to}
									><Value value={row.to} what={t.common.address} /></td
								>
								<td data-label={t.simulation.col.amount}
									><code class="amount">{row.amount}</code></td
								>
								<td data-label={t.simulation.col.readFrom}
									><Provenance basis={row.basis} compact /></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>

		{#if section.storage.length > 0}
			<section class="group" data-testid="storage">
				<h4 class="group-h">{t.simulation.storage}</h4>
				<table class="data">
					<thead>
						<tr
							><th>{t.simulation.col.slot}</th><th>{t.simulation.col.before}</th><th
								>{t.simulation.col.after}</th
							><th>{t.simulation.col.holds}</th><th>{t.simulation.col.readFrom}</th></tr
						>
					</thead>
					<tbody>
						{#each section.storage as row, i (i)}
							<tr data-ev={ev(storageKey(row))}>
								<td data-label={t.simulation.col.slot}
									><Value value={row.slot} what={t.common.slot} /></td
								>
								<td data-label={t.simulation.col.before}
									><Value value={row.before} what={t.common.value} /></td
								>
								<td data-label={t.simulation.col.after}
									><Value value={row.after} what={t.common.value} /></td
								>
								<td data-label={t.simulation.col.holds}>{row.meaning ?? t.simulation.notKnown}</td>
								<td data-label={t.simulation.col.readFrom}
									><Provenance basis={row.basis} compact /></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}

		{#if section.created.length > 0}
			<section class="group" data-testid="created">
				<h4 class="group-h">{t.simulation.created}</h4>
				<table class="data">
					<thead>
						<tr
							><th>{t.simulation.col.address}</th><th>{t.simulation.col.how}</th><th
								>{t.simulation.col.result}</th
							><th>{t.simulation.col.readFrom}</th></tr
						>
					</thead>
					<tbody>
						{#each section.created as row, i (i)}
							<tr class:kept={row.kept} data-ev={ev(createdKey(row))}>
								<td data-label={t.simulation.col.address}
									>{#if row.address}<Value value={row.address} what={t.common.address} />{:else}{t
											.simulation.notDerived}{/if}</td
								>
								<td data-label={t.simulation.col.how}>{row.how}</td>
								<td data-label={t.simulation.col.result}>{row.result}</td>
								<td data-label={t.simulation.col.readFrom}
									><Provenance basis={row.basis} compact /></td
								>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}

		{@render findings(
			t.simulation.heuristics,
			section.heuristics,
			t.simulation.noHeuristics,
			'heuristics',
			{ section: SIMULATION, prefix: 'Heuristic: ' }
		)}
		{@render findings(
			t.simulation.unsupported,
			section.unsupported,
			t.simulation.noUnsupported,
			'unsupported',
			AT,
			'unknown'
		)}
		{@render findings(t.simulation.inferences, section.inferences, t.common.none, 'inferences')}
	{/if}
</Panel>

<style>
	.you {
		font-weight: 650;
		white-space: nowrap;
	}
	.sub {
		display: block;
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.amount {
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.running {
		color: var(--ink-2);
	}
</style>
