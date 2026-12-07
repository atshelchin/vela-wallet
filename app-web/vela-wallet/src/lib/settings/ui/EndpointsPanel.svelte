<script lang="ts">
	/**
	 * ST12 / DST6, spec 111 B18 — Service endpoints, as a calm summary: one
	 * row per service the wallet leans on (the relay, signing, request
	 * explanations, the AI agent), each saying in one line what it is set to
	 * and how it is, with a chevron to its own page. Nothing is expanded and
	 * nothing here is an input: every field lives on its service's page.
	 *
	 * The footer is small: Reset all (anybody who points these at their own
	 * boxes needs a way back) and the self-hosting guide.
	 */
	import type { EndpointsModel, ServiceId, ServiceRowModel } from '../model';
	import ServiceRow from './ServiceRow.svelte';

	interface Props {
		panel: EndpointsModel;
		/** Signing, request explanations and the AI agent — the route's (absent in the gallery). */
		services?: ServiceRowModel[];
		onopen?: (id: ServiceId) => void;
		onreset?: () => void;
	}

	let { panel, services = [], onopen, onreset }: Props = $props();

	/** `https://relay.example.com/x` → `relay.example.com`; a value that is no URL as it is. */
	function hostOf(value: string): string {
		try {
			return new URL(value).host || value;
		} catch {
			return value;
		}
	}

	const relay = $derived.by((): ServiceRowModel | null => {
		const field = panel.fields[0];
		if (field === undefined) return null;
		const host = hostOf(field.value.trim() === '' ? (field.placeholder ?? '') : field.value);
		return {
			id: 'relay',
			title: field.label,
			value: field.badge === undefined ? host : `${host} · ${field.badge.label}`,
			dot: field.badge?.tone
		};
	});

	const rows = $derived(relay === null ? services : [relay, ...services]);
</script>

<nav class="services" aria-label={panel.title} data-testid="service-endpoints">
	{#each rows as row, index (row.id)}
		<ServiceRow {row} {onopen} divider={index < rows.length - 1} />
	{/each}
</nav>

<footer>
	<button type="button" class="link" data-testid="services-reset" onclick={onreset}>
		{panel.reset}
	</button>
	{#if panel.guide !== undefined}
		<span class="sep" aria-hidden="true">·</span>
		<!--
			Spec 081 FR-004: the guide is a page, not the repository root.
		-->
		<a
			class="link"
			href="https://getvela.app/docs/self-hosting"
			target="_blank"
			rel="noreferrer noopener">{panel.guide}</a
		>
	{/if}
</footer>

<style>
	.services {
		display: flex;
		flex-direction: column;
	}

	footer {
		display: flex;
		align-items: center;
		gap: var(--space-md);
		margin-block-start: var(--space-3xl);
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.link {
		padding: 0;
		border: none;
		background: none;
		font-family: var(--font-ui);
		font-size: inherit;
		color: var(--color-fg-muted);
		text-decoration: underline;
		text-underline-offset: var(--space-xs);
		cursor: pointer;
	}
</style>
