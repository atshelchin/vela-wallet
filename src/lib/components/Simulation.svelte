<!--
	@component
	A simulation of the request, in parts that never mix: observed state
	changes, what token events report, observed problems, heuristics, and the
	execution semantics the simulation does not model. Which is which is
	decided in the core; this only lays it out.
-->
<script lang="ts">
	import Provenance from '#lib/components/Provenance.svelte';
	import type { Finding, SimulationSection } from '#lib/core/inspect.ts';

	let { section }: { section: SimulationSection } = $props();
</script>

{#snippet findings(title: string, items: Finding[], empty: string, testid: string)}
	<section data-testid={testid}>
		<h4>{title}</h4>
		{#if items.length === 0}
			<p class="muted">{empty}</p>
		{:else}
			<ul>
				{#each items as item, i (i)}
					<li><strong>{item.title}</strong>: {item.detail} <Provenance basis={item.basis} /></li>
				{/each}
			</ul>
		{/if}
	</section>
{/snippet}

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
		<section data-testid="facts">
			<h4>How it ran</h4>
			<dl>
				{#each section.facts as fact, i (i)}
					<dt>{fact.label}</dt>
					<dd><code>{fact.value}</code></dd>
					<dd class="provenance"><Provenance basis={fact.basis} /></dd>
				{/each}
			</dl>
		</section>

		{@render findings('Problems observed', section.risks, 'None observed in this run.', 'risks')}

		<section data-testid="observed">
			<h4>State changes (observed in the simulated state)</h4>
			{#if section.observed.length === 0}
				<p class="muted">No balance changes observed.</p>
			{:else}
				<table>
					<thead>
						<tr><th>Account</th><th>Asset</th><th>Change</th><th>Read from</th></tr>
					</thead>
					<tbody>
						{#each section.observed as row, i (i)}
							<tr class:signer={row.signer}>
								<td
									><code>{row.account}</code>{#if row.signer}<strong> (you)</strong>{/if}</td
								>
								<td>
									{row.asset}
									{#if row.token}<span class="muted"><code>{row.token}</code></span>{/if}
								</td>
								<td><code class:out={row.change.startsWith('-')}>{row.change}</code></td>
								<td><Provenance basis={row.basis} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>

		<section data-testid="movements">
			<h4>Token movements (as the tokens' events report them)</h4>
			{#if section.movements.length === 0}
				<p class="muted">No standard token events.</p>
			{:else}
				<table>
					<thead>
						<tr
							><th>Event</th><th>Asset</th><th>From</th><th>To</th><th>Amount</th><th>Read from</th
							></tr
						>
					</thead>
					<tbody>
						{#each section.movements as row, i (i)}
							<tr class:signer={row.involves_signer}>
								<td>{row.event}</td>
								<td>{row.asset} <span class="muted"><code>{row.token}</code></span></td>
								<td><code>{row.from}</code></td>
								<td><code>{row.to}</code></td>
								<td><code>{row.amount}</code></td>
								<td><Provenance basis={row.basis} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>

		{#if section.storage.length > 0}
			<section data-testid="storage">
				<h4>Storage changes (in the simulated state)</h4>
				<table>
					<thead>
						<tr
							><th>Slot</th><th>Before</th><th>After</th><th>What it holds</th><th>Read from</th
							></tr
						>
					</thead>
					<tbody>
						{#each section.storage as row, i (i)}
							<tr>
								<td><code>{row.slot}</code></td>
								<td><code>{row.before}</code></td>
								<td><code>{row.after}</code></td>
								<td>{row.meaning ?? 'not known'}</td>
								<td><Provenance basis={row.basis} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}

		{#if section.created.length > 0}
			<section data-testid="created">
				<h4>Contracts created (as the simulation ran them)</h4>
				<table>
					<thead>
						<tr><th>Address</th><th>How</th><th>Result</th><th>Read from</th></tr>
					</thead>
					<tbody>
						{#each section.created as row, i (i)}
							<tr class:kept={row.kept}>
								<td><code>{row.address ?? 'not derived'}</code></td>
								<td>{row.how}</td>
								<td>{row.result}</td>
								<td><Provenance basis={row.basis} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</section>
		{/if}

		{@render findings(
			'Heuristics (patterns worth a look, not findings)',
			section.heuristics,
			'No pattern matched. That is not a finding that the request is safe.',
			'heuristics'
		)}
		{@render findings(
			'Not simulated, or approximated',
			section.unsupported,
			'Nothing beyond the limits stated below.',
			'unsupported'
		)}
		{@render findings(
			'Assumptions, and what a simulation cannot promise',
			section.inferences,
			'None.',
			'inferences'
		)}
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
	dl {
		display: grid;
		grid-template-columns: max-content 1fr minmax(8rem, max-content);
		gap: 0.25rem 1rem;
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.out {
		color: #8a5a00;
	}
	.muted {
		color: #666;
	}
</style>
