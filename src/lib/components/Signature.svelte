<!--
	@component
	What a typed-data signature permits, in parts that never mix: what is
	signed (the digest, computed in the core, and the format), each permission
	it grants (its values, then what it lets someone do), the risks read from
	the message, and what cannot be told from the request. Every value says how
	it is known; which is which is decided in the core.
-->
<script lang="ts">
	import Provenance from '#lib/components/Provenance.svelte';
	import type { Fact, Finding, SignatureSection } from '#lib/core/inspect.ts';

	let { section }: { section: SignatureSection } = $props();
</script>

{#snippet facts(items: Fact[])}
	<dl>
		{#each items as fact, i (i)}
			<dt>{fact.label}</dt>
			<dd><code>{fact.value}</code></dd>
			<dd class="provenance"><Provenance basis={fact.basis} /></dd>
		{/each}
	</dl>
{/snippet}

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

<section class="signature" data-testid="signature" aria-labelledby="signature-title">
	<h3 id="signature-title">What this signature permits</h3>

	<section data-testid="signed">
		<h4>What is signed</h4>
		{#if section.facts.length === 0}
			<p class="muted">Not computed (see below).</p>
		{:else}
			{@render facts(section.facts)}
		{/if}
	</section>

	<section data-testid="grants">
		<h4>Permissions granted</h4>
		{#if section.grants.length === 0}
			<p class="muted">None interpreted: see what cannot be determined below.</p>
		{:else}
			{#each section.grants as grant, i (i)}
				<section class="grant" data-testid="grant">
					<h5>{grant.title}</h5>
					{@render facts(grant.rows)}
					<p data-testid="meaning">
						<strong>{grant.meaning.title}</strong>: {grant.meaning.detail}
						<Provenance basis={grant.meaning.basis} />
					</p>
				</section>
			{/each}
		{/if}
	</section>

	{@render findings(
		'Potential risks (read from the message)',
		section.risks,
		'None found in the message. That is not a finding that signing it is safe.',
		'risks'
	)}
	{#if section.chain}
		<section data-testid="chain">
			<h4>Read from the chain (not proven)</h4>
			{#if section.chain.skipped}
				<p class="muted" data-testid="chain-skipped">Not read: {section.chain.skipped}.</p>
			{:else if section.chain.status.kind === 'Pending'}
				<p role="status" data-testid="progress">{section.chain.status.step}</p>
			{:else}
				{#if section.chain.facts.length > 0}
					{@render facts(section.chain.facts)}
				{/if}
				{@render findings(
					'What the chain shows about this signature',
					section.chain.findings,
					'Nothing that stops it from being used.',
					'chain-findings'
				)}
			{/if}
		</section>
	{/if}

	{#if section.app_data}
		{@const app = section.app_data}
		<section data-testid="app-data">
			<h4>The order's app data (what its signed appData hash names)</h4>
			{#if app.requests.length > 0}
				<h5>Asked outside for it</h5>
				{@render facts(app.requests)}
			{/if}
			{#if app.status.kind === 'Pending'}
				<p role="status" data-testid="progress">{app.status.step}</p>
			{:else}
				{@render facts(app.facts)}
				{#each app.hooks as hook, i (i)}
					<section class="grant" data-testid="hook">
						<h5>
							{hook.phase === 'pre' ? 'Before the trades' : 'After the trades'}: {hook.target}
						</h5>
						<p>
							Gas limit {hook.gas_limit}; call data {hook.data}{#if hook.dapp_id}; from {hook.dapp_id}{/if}
						</p>
						{#if hook.findings.length > 0}
							<ul>
								{#each hook.findings as f, j (j)}
									<li><strong>{f.title}</strong>: {f.detail} <Provenance basis={f.basis} /></li>
								{/each}
							</ul>
						{/if}
					</section>
				{/each}
				{#if app.risks.length > 0}
					{@render findings(
						'Potential risks (read from the app data)',
						app.risks,
						'',
						'app-data-risks'
					)}
				{/if}
				{#if app.undetermined.length > 0}
					{@render findings('Undetermined', app.undetermined, '', 'app-data-undetermined')}
				{/if}
			{/if}
		</section>
	{/if}

	{#if section.effects.length > 0}
		{@render findings(
			'Effects of the approved call (what it does, not a risk in itself)',
			section.effects,
			'',
			'effects'
		)}
	{/if}

	{@render findings(
		'What cannot be determined here',
		section.unknowns,
		'Nothing listed.',
		'unknowns'
	)}
</section>

<style>
	.signature {
		border-top: 1px solid #ccc;
		margin-top: 1.5rem;
	}
	.grant {
		border-left: 3px solid #ddd;
		padding-left: 0.75rem;
		margin-bottom: 1rem;
	}
	h5 {
		margin: 0.5rem 0;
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
	.muted {
		color: #666;
	}
</style>
