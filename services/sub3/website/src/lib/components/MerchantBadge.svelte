<script lang="ts">
	// A merchant's identity: logo and verified domain only when sub3 verified the domain (INTERFACES.md §4).
	import type { Merchant } from '../api';
	import { t } from '#lib/i18n/index.ts';

	let { merchant }: { merchant: Merchant } = $props();
	let logoFailed = $state(false);
</script>

<div class="merchant">
	{#if merchant.verified && !logoFailed}
		<img
			class="logo"
			src={merchant.verified.logo}
			alt=""
			width="36"
			height="36"
			onerror={() => (logoFailed = true)}
		/>
	{:else}
		<span class="logo initial" aria-hidden="true">{merchant.handle.slice(0, 1).toUpperCase()}</span>
	{/if}
	<div class="who">
		<strong class="handle">@{merchant.handle}</strong>
		{#if merchant.verified}
			<span class="domain good" title={t('wallet.merchantVerifiedTitle')}
				>{merchant.verified.domain} ✓</span
			>
		{:else}
			<span class="domain muted">{t('wallet.merchantUnverified')}</span>
		{/if}
	</div>
</div>

<style>
	.merchant {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
	}
	.logo {
		width: 36px;
		height: 36px;
		border-radius: 9px;
		object-fit: contain;
		flex: none;
		background: var(--surface-2);
	}
	.initial {
		display: grid;
		place-items: center;
		font-weight: 600;
		color: var(--muted);
		border: 1px solid var(--line);
	}
	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.3;
	}
	.handle {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.domain {
		font-size: 0.82em;
		overflow: hidden;
		text-overflow: ellipsis;
	}
</style>
