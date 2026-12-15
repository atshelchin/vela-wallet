<!--
	@component
	The other side of a request: its name first when the core states one,
	with a tiny mark for where the name comes from (an address Elume lists,
	the contract's verified name, an ENS name, a self-declared name), then
	its identicon and short address. No name: the identicon and address only.
-->
<script lang="ts">
	import Addr from '../Addr.svelte';
	import Icon from '../Icon.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { identityKindOf, type GistIdentity } from '../gist/types.ts';
	import Identicon from './Identicon.svelte';
	import { displayName } from './name.ts';

	let {
		address,
		name = null,
		identity = null,
		size = 18
	}: {
		address: string | null;
		/** A name the report states (a sign-in's site). */
		name?: string | null;
		identity?: GistIdentity | null;
		size?: number;
	} = $props();
	const t = $derived(i18n.t);
	const kind = $derived(identity ? identityKindOf(identity) : null);
	const ICON = {
		KnownProtocol: 'check',
		ContractName: 'verified',
		Ens: 'link',
		SelfDeclared: 'claim',
		ExplorerName: 'claim'
	} as const;
</script>

<span class="party" class:named={!!identity || !!name}>
	{#if identity}
		<span class="name" lang="en">{displayName(identity.name, i18n.code, kind)}</span>{#if kind}<span
				class="mark"
				data-kind={kind}
				title={t.identity[kind]}
				><Icon name={ICON[kind]} size={11} /><span class="sr-only">{t.identity[kind]}</span></span
			>{/if}
	{:else if name}
		<span class="name" lang="en">{name}</span>
	{/if}
	{#if address}
		<span class="addr"><Identicon {address} {size} /><Addr value={address} /></span>
	{/if}
</span>

<style>
	.party {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.15rem 0.45rem;
		min-width: 0;
	}
	.name {
		font-weight: 620;
		color: var(--ink);
	}
	.mark {
		display: inline-grid;
		place-items: center;
		margin-left: -0.25rem;
		color: var(--ink-3);
		transform: translateY(-0.3em);
	}
	.mark[data-kind='KnownProtocol'],
	.mark[data-kind='ContractName'] {
		color: var(--basis-verified);
	}
	.mark[data-kind='SelfDeclared'] {
		color: var(--basis-claim);
	}
	.addr {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		white-space: nowrap;
	}
	.named .addr {
		font-size: 0.82em;
		color: var(--ink-2);
	}
</style>
