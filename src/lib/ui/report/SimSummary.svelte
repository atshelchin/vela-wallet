<!--
	@component
	The simulation's outcome for "What it does now": how and where it ran,
	what it observed change, what token events report, observed problems and
	heuristics, each exactly as the core states it. The full simulation (its
	storage changes, created contracts and every limit) stays in the evidence.
-->
<script lang="ts">
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Provenance from '#lib/components/Provenance.svelte';
	import Value from '../Value.svelte';
	import FactList from './FactList.svelte';
	import FindingList from './FindingList.svelte';
	import Pending from './Pending.svelte';
	import { useReport } from './context.svelte.ts';
	import { movementKey, observedKey, SIMULATION } from './keys.ts';
	import type { SimulationSection } from '#lib/core/inspect.ts';

	let { section }: { section: SimulationSection } = $props();
	const t = $derived(i18n.t);
	const report = useReport();
	const AT = { section: SIMULATION };
	const ev = (key: [string, string]) => report?.id(AT, key[0], key[1]);
	const more = $derived(section.storage.length + section.created.length > 0);
</script>

<div class="sim">
	{#if section.skipped}
		<p class="none" data-ev={report?.id(AT, 'Not simulated', section.skipped)}>
			{t.simulation.skipped(section.skipped)}
		</p>
	{:else if section.status.kind === 'NoChain'}
		<p class="none">{t.simulation.noChain}</p>
	{:else if section.status.kind === 'Pending'}
		<Pending step={section.status.step} lines={4} />
	{:else}
		<div class="group">
			<h4 class="group-h">{t.simulation.howItRan}</h4>
			{#if section.facts.length === 0}
				<p class="none">{t.common.none}</p>
			{:else}
				<FactList facts={section.facts} at={AT} />
			{/if}
		</div>

		<div class="group">
			<h4 class="group-h">{t.simulation.problems}</h4>
			{#if section.risks.length === 0}
				<p class="none">{t.simulation.noProblems}</p>
			{:else}
				<FindingList items={section.risks} at={AT} tone="risk" />
			{/if}
		</div>

		<div class="group">
			<h4 class="group-h">{t.simulation.observed}</h4>
			{#if section.observed.length === 0}
				<p class="none">{t.simulation.noObserved}</p>
			{:else}
				<ul class="changes">
					{#each section.observed as row, i (i)}
						<li class:signer={row.signer} data-ev={ev(observedKey(row))}>
							<span class="who"
								><Value value={row.account} what={t.common.account} />{#if row.signer}<strong
										class="you"
									>
										{t.simulation.you}</strong
									>{/if}</span
							>
							<span class="what">
								<code class="amount" class:out={row.change.startsWith('-')}>{row.change}</code>
								<span class="asset">{row.asset}</span>
							</span>
							{#if row.token}<span class="token"
									><span class="tl">{t.simulation.token}</span>
									<Value value={row.token} what={t.common.token} /></span
								>{/if}
							<span class="basis"><Provenance basis={row.basis} compact /></span>
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<div class="group">
			<h4 class="group-h">{t.simulation.movements}</h4>
			{#if section.movements.length === 0}
				<p class="none">{t.simulation.noMovements}</p>
			{:else}
				<ul class="moves">
					{#each section.movements as row, i (i)}
						<li class:signer={row.involves_signer} data-ev={ev(movementKey(row))}>
							<p class="line">
								<span class="event">{row.event}</span>
								<span class="asset">{row.asset}</span>
								<code class="amount">{row.amount}</code>
							</p>
							<p class="token">
								<span class="tl">{t.simulation.token}</span>
								<Value value={row.token} what={t.common.token} />
							</p>
							<p class="path">
								<span class="sr-only">{t.simulation.from}</span><Value
									value={row.from}
									what={t.common.address}
								/>
								<span class="arrow" aria-hidden="true">→</span><span class="sr-only"
									>{t.simulation.to}</span
								>
								<Value value={row.to} what={t.common.address} />
							</p>
							<Provenance basis={row.basis} compact />
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		{#if section.heuristics.length > 0}
			<div class="group">
				<h4 class="group-h">{t.simulation.heuristics}</h4>
				<FindingList
					items={section.heuristics}
					at={{ section: SIMULATION, prefix: 'Heuristic: ' }}
				/>
			</div>
		{/if}

		{#if more}
			<p class="more">
				<button
					type="button"
					class="link"
					onclick={(e) =>
						report?.revealPanel(e.currentTarget.closest('[data-report]') ?? document, 'simulation')}
					>{t.simulation.more}</button
				>
			</p>
		{/if}
	{/if}
</div>

<style>
	.changes,
	.moves {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}
	.changes li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.2rem var(--space-4);
		align-items: baseline;
		padding: 0.65rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}
	.changes .basis,
	.changes .token {
		grid-column: 1 / -1;
	}
	.token {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.tl {
		flex: none;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		font-weight: 600;
	}
	.signer {
		background: var(--surface-2);
		box-shadow: inset 3px 0 0 var(--accent-line);
	}
	.who {
		min-width: 0;
		font-size: var(--text-sm);
	}
	.you {
		white-space: nowrap;
	}
	.what {
		display: inline-flex;
		align-items: baseline;
		gap: 0.4rem;
		white-space: nowrap;
	}
	.amount {
		font-size: var(--text-md);
		font-weight: 650;
	}
	.asset {
		font-weight: 560;
		color: var(--ink-2);
	}
	.moves li {
		display: grid;
		gap: 0.3rem;
		padding: 0.65rem 0.85rem;
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.6rem;
	}
	.event {
		font-size: var(--text-xs);
		font-weight: 650;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.moves .amount {
		font-size: var(--text-base);
		overflow-wrap: anywhere;
		white-space: normal;
	}
	.path {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.5rem;
		font-size: var(--text-sm);
		min-width: 0;
	}
	.arrow {
		color: var(--ink-3);
	}
	.more {
		margin-top: var(--space-4);
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font-size: var(--text-sm);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
</style>
