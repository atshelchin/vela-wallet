<script lang="ts">
	/**
	 * A line over an activity group about what could not be read (round 16
	 * leftover 5: the networks the scan could not read).
	 */
	import type { ActivityGroupModel } from '../model';

	interface Props {
		group: ActivityGroupModel;
	}

	let { group }: Props = $props();
</script>

{#if group.note}
	<div class="line">
		<p class="note" role="status">{group.note}</p>
	</div>
{/if}

<style>
	.line {
		display: flex;
		align-items: baseline;
		gap: var(--space-md);
		margin: 0 0 var(--space-sm);
	}

	.note {
		flex: 1;
		min-width: 0;
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}

	/* The neutral ink every text action carries (vis-21). */
</style>
