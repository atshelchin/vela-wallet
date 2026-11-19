<script lang="ts">
	import { onDestroy } from 'svelte';
	import Arguments from '#lib/components/Arguments.svelte';
	import Findings from '#lib/components/Findings.svelte';
	import Rendering from '#lib/components/Rendering.svelte';
	import Signature from '#lib/components/Signature.svelte';
	import Simulation from '#lib/components/Simulation.svelte';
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

		<fieldset>
			<legend>Contract checks</legend>
			<label>
				Chain ID, if the request has none
				<input
					inputmode="numeric"
					placeholder="1"
					value={view.chain}
					oninput={(e) => inspect.dispatch(InspectEvent.chainChanged(e.currentTarget.value))}
				/>
			</label>
			<label>
				State at a block, or just before a transaction (optional; empty: the latest)
				<input
					placeholder="latest, a block number, or a transaction hash"
					value={view.at_block}
					oninput={(e) => inspect.dispatch(InspectEvent.atBlockChanged(e.currentTarget.value))}
				/>
			</label>
			<label>
				Your RPC for that chain (optional)
				<input
					type="url"
					placeholder="https://…"
					value={view.rpc}
					oninput={(e) => inspect.dispatch(InspectEvent.rpcChanged(e.currentTarget.value))}
				/>
			</label>
			<label>
				Verify sources
				<select
					value={view.compile_mode.kind}
					onchange={(e) =>
						inspect.dispatch(
							InspectEvent.compileModeChanged({
								kind: e.currentTarget.value as 'Browser' | 'TrustChannel'
							})
						)}
				>
					<option value="Browser">by compiling them in this browser</option>
					<option value="TrustChannel">no: trust Sourcify's or Blockscout's verification</option>
				</select>
			</label>
		</fieldset>

		<fieldset>
			<legend>ERC-7730 descriptors</legend>
			<label>
				ERC-8176 auditors you trust (addresses, optional)
				<input
					spellcheck="false"
					placeholder="0x…, 0x…"
					value={view.auditors}
					oninput={(e) => inspect.dispatch(InspectEvent.auditorsChanged(e.currentTarget.value))}
				/>
			</label>
			<p class="muted hint">
				No auditor is trusted by default. Without one, every descriptor is shown as a preview.
			</p>
		</fieldset>
		<fieldset>
			<legend>CoW order app data</legend>
			<label>
				The app data document, if the page that asks for the signature shows it (optional)
				<textarea
					spellcheck="false"
					rows="3"
					placeholder={'{"appCode":"…","metadata":{…},"version":"…"}'}
					value={view.app_data}
					oninput={(e) => inspect.dispatch(InspectEvent.appDataChanged(e.currentTarget.value))}
				></textarea>
			</label>
			<p class="muted hint">
				Used only if its keccak256 is the order's signed appData. Otherwise CoW's API is asked, with
				that hash alone, and its answer is used only if it hashes to the same.
			</p>
		</fieldset>
		{#if view.settings_error}
			<p class="error-text" role="alert">{view.settings_error}</p>
		{/if}

		<div class="actions">
			<button disabled={!view.can_inspect}>Inspect</button>
			<button type="button" onclick={() => inspect.dispatch(InspectEvent.clear())}>Clear</button>
		</div>
	</form>

	{#if view.stale}
		<p class="stale" role="status">
			The request or the settings changed after this result was produced. Inspect again to update
			it.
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
			<div data-testid="request">
				<Findings
					facts={report.facts}
					risks={report.risks}
					effects={report.effects}
					inferences={report.inferences}
					factsTitle="Facts read from the request"
				/>
			</div>

			{#if report.signature}
				<Signature section={report.signature} />
			{/if}

			{#if report.simulation}
				<Simulation section={report.simulation} />
			{/if}

			{#each report.contracts as contract, i (i)}
				<section class="contract" data-testid="contract" aria-label={contract.title}>
					<h3>{contract.title}</h3>
					{#if contract.status.kind === 'NoChain'}
						<p class="muted">
							Not checked: the request names no chain. Enter a chain ID above and inspect again.
						</p>
					{:else if contract.status.kind === 'Pending'}
						<p role="status" data-testid="progress">{contract.status.step}</p>
					{:else}
						{#if contract.call}
							<Arguments call={contract.call} />
						{/if}
						<Findings
							facts={contract.facts}
							risks={contract.risks}
							inferences={contract.inferences}
							factsTitle="Facts established for this contract"
							level={4}
						/>
					{/if}
				</section>
			{/each}

			{#each report.readable as section, i (i)}
				<section class="contract" data-testid="readable" aria-label={section.title}>
					<h3>ERC-7730 · {section.title}</h3>
					{#if section.status.kind === 'NoChain'}
						<p class="muted">
							Not rendered: the request names no chain. Enter a chain ID above and inspect again.
						</p>
					{:else if section.status.kind === 'Pending'}
						<p role="status" data-testid="progress">{section.status.step}</p>
					{:else}
						{#if section.display}
							<Rendering display={section.display} />
						{/if}
						<Findings
							facts={section.facts}
							risks={section.risks}
							inferences={section.inferences}
							factsTitle="Facts about the descriptor"
							level={4}
						/>
					{/if}
				</section>
			{/each}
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
	fieldset {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.75rem;
	}
	fieldset label {
		display: grid;
		gap: 0.125rem;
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
	.error-text {
		color: #b00020;
		margin: 0;
	}
	.contract {
		border-top: 1px solid #ccc;
		margin-top: 1.5rem;
	}
	.muted {
		color: #666;
	}
	.hint {
		margin: 0;
		font-size: 0.9rem;
	}
</style>
