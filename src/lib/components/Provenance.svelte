<!--
	@component
	How a value is known, shown next to it in words (never by colour alone):
	verified here, an RPC's answer, a third party's claim, a simulation's
	result, an inference, or inconclusive. The basis is decided in the core.
-->
<script lang="ts">
	import type { Basis } from '#lib/core/inspect.ts';

	let { basis }: { basis: Basis } = $props();

	const shown = $derived.by(() => {
		switch (basis.kind) {
			case 'Verified':
				return { tag: 'verified', detail: basis.how };
			case 'Rpc':
				return { tag: 'RPC, not proven', detail: basis.rpc };
			case 'Claim':
				return { tag: 'claim', detail: basis.source };
			case 'Simulated':
				return { tag: 'simulated', detail: basis.on };
			case 'Inference':
				return { tag: 'inference', detail: '' };
			case 'Inconclusive':
				return { tag: 'inconclusive', detail: basis.reason };
		}
	});
</script>

<span class="basis" data-basis={basis.kind} data-testid="basis" title={shown.detail}>
	<span class="tag">{shown.tag}</span>{#if shown.detail}<span class="detail">: {shown.detail}</span
		>{/if}
</span>

<style>
	.basis {
		font-size: 0.8rem;
		color: #555;
	}
	.tag {
		border: 1px solid currentColor;
		border-radius: 0.25rem;
		padding: 0 0.25rem;
		white-space: nowrap;
	}
	[data-basis='Rpc'] .tag,
	[data-basis='Claim'] .tag {
		color: #8a5a00;
	}
	[data-basis='Inconclusive'] .tag {
		color: #6b2fa0;
	}
	.detail {
		color: #666;
	}
</style>
