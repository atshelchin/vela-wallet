<script lang="ts">
	/**
	 * Spec 111 B18 — Service endpoints and each service's own page, one body
	 * for the phone and the desktop (each lays out its own header and its way
	 * back): the calm summary (`EndpointsPanel`), then Relay and Signing, one
	 * primary action per page.
	 */
	import type { Snippet } from 'svelte';
	import type { NetEndpointField } from '#lib/core/generated/NetEndpointField.ts';
	import type { OnNetEvent } from '../net-events';
	import type { EndpointsModel, ServiceId, ServicePageId, ServiceRowModel } from '../model';
	import EndpointsPanel from './EndpointsPanel.svelte';
	import RelayDetail from './RelayDetail.svelte';

	interface Props {
		page: 'endpoints' | ServicePageId;
		endpoints: EndpointsModel;
		services?: ServiceRowModel[];
		signingDetail?: Snippet;
		onopen?: (id: ServiceId) => void;
		onreset?: () => void;
		onnetevent?: OnNetEvent;
	}

	let { page, endpoints, services, signingDetail, onopen, onreset, onnetevent }: Props = $props();

	const relay = $derived(endpoints.fields[0]);
</script>

{#if page === 'endpoints'}
	<EndpointsPanel panel={endpoints} {services} {onopen} {onreset} />
{:else if page === 'service-relay' && relay !== undefined}
	<RelayDetail
		field={relay}
		change={endpoints.change ?? ''}
		reset={endpoints.resetOne ?? endpoints.reset}
		onfield={(value) =>
			onnetevent?.({ kind: 'endpoint', field: relay.id as NetEndpointField, value })}
		onfieldblur={() => onnetevent?.({ kind: 'endpoint-blur', field: relay.id as NetEndpointField })}
		onreset={() => {
			// Back to Vela's own: the default address, saved as any edit is.
			const field = relay.id as NetEndpointField;
			onnetevent?.({ kind: 'endpoint', field, value: relay.placeholder ?? '' });
			onnetevent?.({ kind: 'endpoint-blur', field });
		}}
	/>
{:else if page === 'service-signing'}
	{@render signingDetail?.()}
{/if}
