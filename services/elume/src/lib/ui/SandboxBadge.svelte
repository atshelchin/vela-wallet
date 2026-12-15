<!--
	@component
	Shown wherever money is involved while billing runs against sub3's
	sandbox: payments there are test USDC on a test network.
-->
<script lang="ts">
	import { i18n } from './i18n/index.svelte.ts';
</script>

<span class="sandbox" title={i18n.t.sandbox.hint}>{i18n.t.sandbox.badge}</span>

<style>
	.sandbox {
		display: inline-flex;
		align-items: center;
		padding: 0.1rem 0.55rem;
		border: 1px dashed var(--ink-3);
		border-radius: 999px;
		background: repeating-linear-gradient(-45deg, var(--surface-2) 0 6px, var(--surface) 6px 12px);
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 650;
		letter-spacing: 0.02em;
		white-space: nowrap;
	}
</style>
