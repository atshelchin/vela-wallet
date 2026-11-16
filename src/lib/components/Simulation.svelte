<!--
	@component
	A simulation of the request: what running it on current state changes.
	What it rests on, and what it cannot promise, is decided in the core and
	shown with it.
-->
<script lang="ts">
	import Findings from '#lib/components/Findings.svelte';
	import type { SimulationSection } from '#lib/core/inspect.ts';

	let { section }: { section: SimulationSection } = $props();
</script>

<section class="simulation" data-testid="simulation" aria-labelledby="simulation-title">
	<h3 id="simulation-title">Simulation</h3>
	{#if section.skipped}
		<p class="muted" data-testid="skipped">Not simulated: {section.skipped}.</p>
	{:else if section.status.kind === 'NoChain'}
		<p class="muted">
			Not simulated: the request names no chain. Enter a chain ID above and inspect again.
		</p>
	{:else if section.status.kind === 'Pending'}
		<p role="status" data-testid="progress">{section.status.step}</p>
	{:else}
		{#if section.changes.length > 0}
			<table data-testid="changes">
				<caption>Changes, as simulated</caption>
				<thead>
					<tr><th>Account</th><th>Asset</th><th>Change</th></tr>
				</thead>
				<tbody>
					{#each section.changes as row, i (i)}
						<tr class:signer={row.signer}>
							<td
								><code>{row.account}</code>{#if row.signer}<strong> (you)</strong>{/if}</td
							>
							<td>
								{row.asset}
								{#if row.token}<span class="muted"><code>{row.token}</code></span>{/if}
							</td>
							<td><code class:out={row.change.startsWith('-')}>{row.change}</code></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<p class="muted">No balance or token changes in simulation.</p>
		{/if}
		<Findings
			facts={section.facts}
			risks={section.risks}
			inferences={section.inferences}
			factsTitle="Facts about the simulation"
			level={4}
		/>
	{/if}
</section>

<style>
	.simulation {
		border-top: 1px solid #ccc;
		margin-top: 1.5rem;
	}
	table {
		border-collapse: collapse;
		width: 100%;
	}
	caption {
		text-align: left;
		font-weight: 600;
	}
	th,
	td {
		text-align: left;
		vertical-align: top;
		padding: 0.125rem 0.5rem 0.125rem 0;
		overflow-wrap: anywhere;
	}
	td span {
		display: block;
	}
	tr.signer {
		background: #f4f4f4;
	}
	.out {
		color: #8a5a00;
	}
	.muted {
		color: #666;
	}
</style>
