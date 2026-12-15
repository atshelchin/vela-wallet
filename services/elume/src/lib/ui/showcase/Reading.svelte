<!--
	@component
	Elume's reading of a recorded case: the shared result component
	(`report/Result.svelte`) given the recorded snapshot instead of a live
	shell. One reading (Contract 7: no modes). Its own step ⑤ holds the raw
	data: the request as signed (the case page has no second raw disclosure).
-->

<script lang="ts">
	import Result from '../report/Result.svelte';
	import type { ReportOpen } from '../report/Report.svelte';
	import type { Snapshot } from './snapshot.ts';

	let {
		snapshot,
		open
	}: {
		snapshot: Snapshot;
		/** What opens first. */
		open?: ReportOpen;
	} = $props();
</script>

<div class="reading" data-testid="elume-reading">
	{#key snapshot.id}
		<Result view={snapshot} initial={open ?? null} embedded />
	{/key}
</div>

<style>
	.reading {
		min-width: 0;
	}
</style>
