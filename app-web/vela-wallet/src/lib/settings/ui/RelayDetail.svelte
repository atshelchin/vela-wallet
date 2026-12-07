<script lang="ts">
	/**
	 * Spec 111 B18 — Service endpoints → Relay: the address in use and how it
	 * answers. "Change" opens the field (left = saved, as on every endpoint
	 * surface); "Reset" shows only while the address is not Vela's own. What
	 * the relay is for is one line behind the ⓘ.
	 */
	import { UTILITY_ICONS } from '#lib/wallet/icons.ts';
	import Icon from '#lib/wallet/ui/Icon.svelte';
	import type { UrlFieldModel } from '../model';
	import StatusPill from './StatusPill.svelte';
	import UrlField from './UrlField.svelte';

	interface Props {
		field: UrlFieldModel;
		change: string;
		reset: string;
		onfield?: (value: string) => void;
		onfieldblur?: () => void;
		/** Back to Vela's own address. */
		onreset?: () => void;
	}

	let { field, change, reset, onfield, onfieldblur, onreset }: Props = $props();

	const uid = $props.id();
	let infoOpen = $state(false);
	let editing = $state(false);

	const shown = $derived(field.value.trim() === '' ? (field.placeholder ?? '') : field.value);
	const custom = $derived(field.value.trim() !== '' && field.value.trim() !== field.placeholder);
	// A refused address keeps the field open, so the person sees why.
	const open = $derived(editing || field.tone === 'error');
</script>

<section class="relay" data-testid="service-relay">
	<div class="head">
		<span class="title">
			<span class="label">{field.label}</span>
			{#if field.info !== undefined}
				<button
					type="button"
					class="info"
					aria-label={field.label}
					aria-expanded={infoOpen}
					aria-controls="{uid}-info"
					onclick={() => (infoOpen = !infoOpen)}
				>
					<Icon icon={UTILITY_ICONS.info} size="sm" />
				</button>
			{/if}
		</span>
		{#if field.badge !== undefined}
			<span data-testid="service-relay-latency"><StatusPill pill={field.badge} /></span>
		{/if}
	</div>
	{#if field.info !== undefined}
		<p class="hint" id="{uid}-info" hidden={!infoOpen}>{field.info}</p>
	{/if}

	{#if open}
		<UrlField
			field={{ ...field, badge: undefined, info: undefined }}
			labelHidden
			oninput={(value) => onfield?.(value)}
			onblur={() => {
				onfieldblur?.();
				editing = false;
			}}
		/>
	{:else}
		<p class="url" data-testid="service-relay-url">{shown}</p>
	{/if}

	<div class="actions">
		{#if !open}
			<button
				type="button"
				class="link"
				data-testid="service-relay-change"
				onclick={() => (editing = true)}>{change}</button
			>
		{/if}
		{#if custom}
			<button
				type="button"
				class="link"
				data-testid="service-relay-reset"
				onclick={() => {
					editing = false;
					onreset?.();
				}}>{reset}</button
			>
		{/if}
	</div>
</section>

<style>
	.relay {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-md);
	}

	.title {
		display: inline-flex;
		align-items: center;
		gap: var(--space-xs);
	}

	.label {
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		color: var(--color-fg-base);
	}

	.info {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-xs);
		border: none;
		border-radius: var(--radius-full);
		background: none;
		color: var(--color-fg-subtle);
		cursor: pointer;
	}

	.hint {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.url {
		margin: 0;
		font-family: var(--font-mono);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
		overflow-wrap: anywhere;
	}

	.actions {
		display: flex;
		gap: var(--space-xl);
	}

	.link {
		padding: 0;
		border: none;
		background: none;
		font-family: var(--font-ui);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-base);
		text-decoration: underline;
		text-underline-offset: var(--space-xs);
		cursor: pointer;
	}
</style>
