<script lang="ts">
	import { onDestroy } from 'svelte';
	import { createInspect, InspectEvent } from '#lib/core/inspect.ts';

	const inspect = await createInspect();
	onDestroy(() => inspect.dispose());

	const view = $derived(inspect.view);
</script>

<svelte:head>
	<title>Inspect a signature request · elume</title>
</svelte:head>

<main>
	<h1>Inspect a signature request</h1>

	<form
		onsubmit={(e) => {
			e.preventDefault();
			inspect.dispatch(InspectEvent.inspect());
		}}
	>
		<label for="request">JSON-RPC request</label>
		<textarea
			id="request"
			rows="10"
			spellcheck="false"
			placeholder={'{"method": "personal_sign", "params": ["0x…", "0x…"]}'}
			value={view.input}
			oninput={(e) => inspect.dispatch(InspectEvent.inputChanged(e.currentTarget.value))}
		></textarea>
		<div class="actions">
			<button disabled={!view.can_inspect}>Inspect</button>
			<button type="button" onclick={() => inspect.dispatch(InspectEvent.clear())}>Clear</button>
		</div>
	</form>

	{#if view.stale}
		<p class="stale" role="status">
			The request changed after this result was produced. Inspect again to update it.
		</p>
	{/if}

	{#if view.result.kind === 'Failed'}
		<section class="error" role="alert" aria-labelledby="error-title">
			<h2 id="error-title">{view.result.value.title}</h2>
			<p>{view.result.value.detail}</p>
		</section>
	{:else if view.result.kind === 'Classified'}
		{@const report = view.result.value}
		<section aria-labelledby="classification" data-testid="report">
			<h2 id="classification">Classification: {report.kind}</h2>
			<p class="scope" data-testid="scope">{report.scope}</p>

			<section aria-labelledby="facts-title" data-testid="facts">
				<h3 id="facts-title">Facts read from the request</h3>
				<dl>
					{#each report.facts as fact, i (i)}
						<dt>{fact.label}</dt>
						<dd><code>{fact.value}</code></dd>
					{/each}
				</dl>
			</section>

			<section aria-labelledby="risks-title" data-testid="risks">
				<h3 id="risks-title">Potential risks</h3>
				{#if report.risks.length === 0}
					<p class="muted">
						None found at this stage. That is not a finding that the request is safe.
					</p>
				{:else}
					<ul>
						{#each report.risks as risk, i (i)}
							<li><strong>{risk.title}</strong>: {risk.detail}</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section aria-labelledby="inferences-title" data-testid="inferences">
				<h3 id="inferences-title">Inferences (uncertain)</h3>
				{#if report.inferences.length === 0}
					<p class="muted">None.</p>
				{:else}
					<ul>
						{#each report.inferences as inference, i (i)}
							<li><strong>{inference.title}</strong>: {inference.detail}</li>
						{/each}
					</ul>
				{/if}
			</section>
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 52rem;
		margin: 2rem auto;
		padding: 0 1rem;
		font-family: system-ui, sans-serif;
		line-height: 1.5;
	}
	textarea {
		display: block;
		width: 100%;
		box-sizing: border-box;
		font-family: ui-monospace, monospace;
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
	.scope {
		border-left: 4px solid #888;
		padding-left: 0.75rem;
	}
	.stale {
		color: #8a5a00;
	}
	.error {
		border-left: 4px solid #b00020;
		padding-left: 0.75rem;
	}
	[data-testid='risks'] h3 {
		color: #8a5a00;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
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
