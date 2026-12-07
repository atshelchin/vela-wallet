<script lang="ts">
	/**
	 * Spec 111 B18 — Service endpoints and each service's own page, one body
	 * for the phone and the desktop (each lays out its own header and its way
	 * back): the calm summary (`EndpointsPanel`), then Relay, Signing,
	 * Request explanations and AI agent, one primary action per page.
	 */
	import type { Snippet } from 'svelte';
	import type { NetEndpointField } from '#lib/core/generated/NetEndpointField.ts';
	import type { OnNetEvent } from '../net-events';
	import type { SettingsPrefEvent } from '../pref-events';
	import type {
		AgentPanelModel,
		EndpointsModel,
		ServiceId,
		ServicePageId,
		ServiceRowModel
	} from '../model';
	import AgentPanel from './AgentPanel.svelte';
	import EndpointsPanel from './EndpointsPanel.svelte';
	import RelayDetail from './RelayDetail.svelte';

	interface Props {
		page: 'endpoints' | ServicePageId;
		endpoints: EndpointsModel;
		services?: ServiceRowModel[];
		agent?: AgentPanelModel;
		signingDetail?: Snippet;
		elumeDetail?: Snippet;
		onopen?: (id: ServiceId) => void;
		onreset?: () => void;
		onnetevent?: OnNetEvent;
		onprefevent?: (event: SettingsPrefEvent) => void;
	}

	let {
		page,
		endpoints,
		services,
		agent,
		signingDetail,
		elumeDetail,
		onopen,
		onreset,
		onnetevent,
		onprefevent
	}: Props = $props();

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
{:else if page === 'service-elume'}
	{@render elumeDetail?.()}
{:else if page === 'service-agent' && agent !== undefined}
	<AgentPanel
		panel={agent}
		onenable={(on) => onprefevent?.({ kind: 'agent', on })}
		onbridge={(value) => onprefevent?.({ kind: 'agent-url', value })}
		ontoken={(value) => onprefevent?.({ kind: 'agent-token', value })}
		onlink={() => onprefevent?.({ kind: 'agent-link' })}
		onunlink={() => onprefevent?.({ kind: 'agent-unlink' })}
		onusehere={() => onprefevent?.({ kind: 'agent-use-here' })}
		onwallet={(address, on) => onprefevent?.({ kind: 'agent-wallet', address, on })}
	/>
{/if}
