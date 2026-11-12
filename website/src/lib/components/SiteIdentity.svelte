<script lang="ts">
	// The product's side: the site that opened this page (its origin comes from the browser) with the logo from its
	// own /.well-known/sub3.json when that file names the product's merchant. The merchant is shown with the payee.
	// Without an origin (a checkout opened directly, merchant not verified) it names the merchant's handle.
	import type { SiteDeclaration } from '../api';

	let {
		origin,
		merchant,
		site,
		title = ''
	}: { origin: string; merchant: string; site?: SiteDeclaration; title?: string } = $props();
	let logoFailed = $state(false);
	const host = $derived(origin ? new URL(origin).host : `@${merchant}`);
	const declared = $derived(!!site?.verified && !!site.logo && !logoFailed);
</script>

<div class="identity">
	{#if declared}
		<img
			class="logo"
			src={site!.logo}
			alt=""
			width="44"
			height="44"
			onerror={() => (logoFailed = true)}
		/>
	{:else}
		<span class="logo initial" aria-hidden="true">{(title || host).slice(0, 1).toUpperCase()}</span>
	{/if}
	<div class="who">
		{#if title}<strong class="title">{title}</strong>{/if}
		<span class="host" class:strong={!title}>{host}</span>
	</div>
</div>
{#if site && !site.verified}
	<p class="note">
		{host} does not list @{merchant} in its /.well-known/sub3.json. Payments still go only to @{merchant}.
	</p>
{/if}

<style>
	.identity {
		display: flex;
		align-items: center;
		gap: 14px;
		min-width: 0;
	}
	.logo {
		width: 44px;
		height: 44px;
		border-radius: 11px;
		object-fit: contain;
		flex: none;
		background: var(--surface-2);
	}
	.initial {
		display: grid;
		place-items: center;
		font-weight: 600;
		font-size: 18px;
		color: var(--muted);
		border: 1px solid var(--line);
	}
	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.35;
	}
	.title {
		font-size: 17px;
	}
	.host {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.host.strong {
		font-size: 14px;
		color: var(--text);
	}
	.note {
		margin: 10px 0 0;
		font-size: 12px;
		color: var(--warn);
	}
</style>
