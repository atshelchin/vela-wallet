<script lang="ts">
	import { untrack } from 'svelte';
	import { elumeAccountUrl, type ElumeAccountView } from './core';
	import {
		elumeAccountOf,
		elumeDisconnectAccount,
		elumeLink,
		elumeSignedIn,
		elumeSite
	} from './link.svelte';
	import type { ElumeMessages } from './messages';

	/**
	 * Spec 110 I3: the account's Elume row in settings — signed in or not
	 * (always drawn since spec 111 B18: it is the status on Service endpoints
	 * → Request explanations),
	 * the plan and points Elume reports (read from `/api/v1/account` only for
	 * an account that is signed in), the way out to Elume's own page (plans
	 * are bought there, through sub3's checkout), and Disconnect: the
	 * credential is forgotten here and Elume is asked to remove it. Signing in
	 * is not offered here: it happens the first time the person asks for an
	 * explanation on a signing sheet.
	 */
	interface Props {
		address: string;
		m: ElumeMessages;
	}

	let { address, m }: Props = $props();

	const signedIn = $derived.by(() => {
		void elumeLink.version;
		return elumeSignedIn(address);
	});
	let account = $state<ElumeAccountView | null>(null);
	let disconnected = $state(false);
	let busy = $state(false);

	$effect(() => {
		const who = address;
		if (!signedIn) {
			account = null;
			return;
		}
		disconnected = false;
		const controller = new AbortController();
		// Untracked: the read moves the credential's ninety days (a write the
		// effect must not run again for).
		untrack(() =>
			elumeAccountOf(who, controller.signal).then((read) => {
				if (!controller.signal.aborted && 'ok' in read) account = read.ok;
			})
		);
		return () => controller.abort();
	});

	const summary = $derived.by(() => {
		if (!signedIn) return disconnected ? m.settingsDisconnected : m.settingsOff;
		if (account === null) return m.settingsOn;
		const plan = account.plan ? m.settingsPlan.replace('{{plan}}', account.plan) : m.settingsNoPlan;
		return account.points_left === null
			? plan
			: `${plan} · ${m.settingsPoints.replace('{{points}}', String(account.points_left))}`;
	});

	async function disconnect(): Promise<void> {
		busy = true;
		await elumeDisconnectAccount(address);
		busy = false;
		disconnected = true;
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- every link here is Elume's own page, on another origin -->

<section class="elume" data-testid="settings-elume" aria-labelledby="settings-elume-title">
	<div class="head">
		<h2 id="settings-elume-title">{m.settingsTitle}</h2>
		<p class="summary" data-testid="settings-elume-summary">{summary}</p>
	</div>
	{#if signedIn}
		<div class="actions">
			<a
				class="manage"
				href={elumeAccountUrl(elumeSite())}
				target="_blank"
				rel="noopener noreferrer"
				data-testid="settings-elume-manage">{m.settingsManage}</a
			>
			<button
				type="button"
				class="disconnect"
				data-testid="settings-elume-disconnect"
				disabled={busy}
				onclick={() => void disconnect()}
			>
				{m.settingsDisconnect}
			</button>
		</div>
	{/if}
</section>

<style>
	.elume {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-sm) var(--space-lg);
		padding-block: var(--space-md);
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		min-width: 0;
	}
	h2 {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-fg-base);
	}
	.summary {
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}
	.actions {
		display: flex;
		align-items: center;
		gap: var(--space-lg);
	}
	.manage,
	.disconnect {
		font: inherit;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-base);
	}
	.manage {
		text-decoration: underline;
	}
	.disconnect {
		appearance: none;
		padding: var(--space-xs) var(--space-md);
		border: var(--border-hairline) solid var(--color-border-strong);
		border-radius: var(--radius-full);
		background: none;
		cursor: pointer;
	}
	.disconnect:disabled {
		color: var(--color-fg-muted);
		cursor: default;
	}
</style>
