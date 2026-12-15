<script lang="ts">
	/**
	 * Spec 111 B18 — one row of Service endpoints' summary: the service's
	 * name, one line of what it is set to and how it is, and a chevron to its
	 * own page. A dot leads the line only when a state has something to say
	 * (the relay's latency, a warning); nothing here is an input.
	 */
	import { UTILITY_ICONS } from '#lib/wallet/icons.ts';
	import Icon from '#lib/wallet/ui/Icon.svelte';
	import type { ServiceRowModel } from '../model';

	interface Props {
		row: ServiceRowModel;
		onopen?: (id: ServiceRowModel['id']) => void;
		divider?: boolean;
	}

	let { row, onopen, divider = true }: Props = $props();
</script>

<button
	type="button"
	class="row"
	class:divider
	data-testid="service-row"
	data-service={row.id}
	onclick={() => onopen?.(row.id)}
>
	<span class="text">
		<span class="title">{row.title}</span>
		<span class="value" data-testid="service-row-value">
			{#if row.dot !== undefined}
				<span
					class="dot {row.dot}"
					data-testid="service-row-dot"
					data-tone={row.dot}
					role={row.dotLabel === undefined ? undefined : 'img'}
					aria-label={row.dotLabel}
					aria-hidden={row.dotLabel === undefined ? 'true' : undefined}
					title={row.dotLabel}
				></span>
			{/if}
			<span class="line">{row.value}</span>
		</span>
	</span>
	<span class="chevron"><Icon icon={UTILITY_ICONS['chevron-right']} size="sm" /></span>
</button>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: var(--space-lg);
		width: 100%;
		min-height: var(--size-control-lg);
		padding-block: var(--space-lg);
		padding-inline: 0;
		border: none;
		background: none;
		font-family: var(--font-ui);
		color: var(--color-fg-base);
		text-align: start;
		cursor: pointer;
	}

	.divider {
		border-bottom: var(--border-hairline) solid var(--color-border-base);
	}

	.text {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-xs);
		min-width: 0;
	}

	.title {
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
	}

	.value {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		min-width: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.line {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dot {
		flex-shrink: 0;
		width: var(--space-md);
		height: var(--space-md);
		border-radius: var(--radius-full);
		background: var(--color-fg-subtle);
	}

	.dot.ok {
		background: var(--color-success-base);
	}

	.dot.warn {
		background: var(--color-warning-base);
	}

	.dot.error {
		background: var(--color-error-base);
	}

	.chevron {
		display: flex;
		flex-shrink: 0;
		color: var(--color-fg-subtle);
	}
</style>
