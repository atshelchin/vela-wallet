<script lang="ts">
	/**
	 * "Scan AirKeys" (spec 110 I4, "Add an AirKeys owner"): the phone's
	 * `accounts` code filmed (AirKeys §4); one EVM account is taken at once,
	 * several are offered to pick on a screen of their own. Every EVM account
	 * the code named is kept on this device (B41); the one taken goes back to
	 * the member entry, which then goes the ordinary way.
	 */
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import type { MultisigMessages } from '../messages';
	import AirKeysFilm from './AirKeysFilm.svelte';
	import AirKeysScreen from './AirKeysScreen.svelte';
	import { readAccounts, type AirKeysAccount } from './core';
	import { airkeysSigning } from './signing.svelte';

	interface Props {
		m: MultisigMessages;
		onpick: (account: AirKeysAccount) => void;
		onclose: () => void;
	}

	let { m, onpick, onclose }: Props = $props();
	const a = $derived(m.airkeys);

	let found = $state.raw<AirKeysAccount[] | null>(null);
	let dropped = $state<string | null>(null);

	function onfile(bytes: Uint8Array): boolean {
		const read = readAccounts(bytes);
		if ('error' in read) {
			dropped = read.error === 'no_evm' ? a.noEvm : a.notAccounts;
			return false;
		}
		airkeysSigning.learn(read.ok);
		if (read.ok.length === 1) {
			onpick(read.ok[0]);
			return true;
		}
		found = read.ok;
		return true;
	}

	const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
</script>

{#if found === null}
	<AirKeysScreen title={a.scanTitle} line={a.scanLine} {onclose} testid="airkeys-scan-accounts">
		<AirKeysFilm {m} purpose="accounts" {onfile} {dropped} />
		{#snippet footer()}
			<button type="button" class="quiet" onclick={onclose}>{a.cancel}</button>
		{/snippet}
	</AirKeysScreen>
{:else}
	<AirKeysScreen title={a.pickTitle} {onclose} testid="airkeys-pick">
		<ul class="accounts">
			{#each found as account (account.address)}
				<li>
					<button type="button" onclick={() => onpick(account)}>
						<span class="name">{fillTemplate(a.account, { index: account.index })}</span>
						<span class="address">{short(account.address)}</span>
					</button>
				</li>
			{/each}
		</ul>
		{#snippet footer()}
			<button type="button" class="quiet" onclick={onclose}>{a.cancel}</button>
		{/snippet}
	</AirKeysScreen>
{/if}

<style>
	.accounts {
		flex: 1 1 auto;
		min-height: 0;
		list-style: none;
		margin: 0 auto;
		padding: 8px 20px;
		width: 100%;
		max-width: 480px;
		box-sizing: border-box;
		overflow-y: auto;
	}

	.accounts li + li {
		margin-top: 8px;
	}

	.accounts button {
		width: 100%;
		min-height: 52px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px;
		border: 1px solid rgb(255 255 255 / 18%);
		border-radius: 12px;
		background: rgb(255 255 255 / 4%);
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	.name {
		font-weight: 600;
	}

	.address {
		font-family: var(--font-mono, ui-monospace, monospace);
		color: #c5cad3;
	}

	.quiet {
		min-height: 44px;
		border: none;
		background: transparent;
		color: #c5cad3;
		font: inherit;
		font-size: calc(var(--text-base, 15px) * var(--text-scale, 1));
		cursor: pointer;
	}
</style>
