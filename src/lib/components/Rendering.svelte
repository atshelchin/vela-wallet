<!--
	@component
	An ERC-7730 rendering: the descriptor author's account of a request.
	Always labelled with what it is worth (its standing, decided in the core),
	so it can never read as a verified fact or a safety verdict.
-->
<script lang="ts">
	import type { DisplayView } from '#lib/core/inspect.ts';

	let { display }: { display: DisplayView } = $props();

	const STANDING = {
		Attested: {
			label: "Descriptor's account, attested by an auditor you trust",
			note: 'The attestation vouches for the descriptor, not for this request or its outcome.'
		},
		Unattested: {
			label: "Preview: descriptor's account, not attested by an auditor you trust",
			note: 'Anyone can submit a descriptor to the registry. Read it as a claim.'
		},
		Template: {
			label: "Inference: elume's ERC-20 template, chosen by the function selector",
			note: 'The contract was not confirmed to behave like a standard token.'
		}
	} as const;
	const standing = $derived(STANDING[display.standing.kind]);
</script>

<figure class="rendering" data-testid="rendering" data-standing={display.standing.kind}>
	<figcaption>
		<strong data-testid="standing">{standing.label}</strong>
		<span class="note">{standing.note}</span>
	</figcaption>
	<p class="intent" data-testid="intent">{display.intent}</p>
	{#if display.rows.length > 0}
		<dl>
			{#each display.rows as row, i (i)}
				<dt class:heading={row.heading} style:padding-left="{row.depth}rem">{row.label}</dt>
				<dd>
					{#if row.value}<code>{row.value}</code>{/if}
					{#if row.address}<span class="address">{row.address}</span>{/if}
					{#if row.warning}<span class="warning">{row.warning}</span>{/if}
				</dd>
			{/each}
		</dl>
	{/if}
</figure>

<style>
	.rendering {
		margin: 0.75rem 0;
		padding: 0.75rem;
		border: 1px dashed #888;
	}
	[data-standing='Unattested'],
	[data-standing='Template'] {
		border-color: #8a5a00;
	}
	figcaption {
		display: grid;
		gap: 0.125rem;
	}
	.note,
	.address {
		color: #666;
	}
	.intent {
		font-size: 1.1rem;
		margin: 0.5rem 0;
	}
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 1rem;
		margin: 0;
	}
	dt.heading {
		font-weight: 600;
	}
	dd {
		margin: 0;
		display: grid;
		overflow-wrap: anywhere;
	}
	.warning {
		color: #8a5a00;
	}
</style>
