<!--
	@component
	A statement's evidence grade, in words beside it (never by colour alone): Elume's own basis tag
	(`t.basis.tag`, the same words and marks as every report row) and what it rests on here.
-->
<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';
	import { BASIS, type BasisKind } from '#lib/ui/basis.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { colonOf } from '#lib/ui/sep.ts';

	let { basis, detail = '' }: { basis: BasisKind; detail?: string } = $props();
</script>

<span class="grade" data-basis={basis} data-testid="signthis-grade"
	><span class="tag"><Icon name={BASIS[basis].icon} size={12} />{i18n.t.basis.tag[basis]}</span
	>{#if detail}<span class="detail"><span class="sr-only">{colonOf(i18n.code)}</span>{detail}</span
		>{/if}</span
>

<style>
	.grade {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.45rem;
		font-size: var(--text-xs);
		line-height: 1.45;
		color: var(--ink-3);
		max-width: 100%;
	}
	.tag {
		--c: var(--basis-inference);
		--bg: var(--basis-inference-bg);
		--ln: var(--basis-inference-line);
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.05rem 0.45rem 0.05rem 0.35rem;
		border: 1px solid var(--ln);
		border-radius: 999px;
		background: var(--bg);
		color: var(--c);
		font-weight: 600;
		white-space: nowrap;
	}
	[data-basis='Verified'] .tag {
		--c: var(--basis-verified);
		--bg: var(--basis-verified-bg);
		--ln: var(--basis-verified-line);
	}
	[data-basis='Claim'] .tag {
		--c: var(--basis-claim);
		--bg: var(--basis-claim-bg);
		--ln: var(--basis-claim-line);
	}
	[data-basis='Inference'] .tag {
		border-style: dashed;
	}
	[data-basis='Inconclusive'] .tag {
		--c: var(--basis-inconclusive);
		--bg: var(--basis-inconclusive-bg);
		--ln: var(--basis-inconclusive-line);
		border-style: dotted;
		border-width: 1.5px;
	}
	.detail {
		overflow-wrap: anywhere;
	}
</style>
