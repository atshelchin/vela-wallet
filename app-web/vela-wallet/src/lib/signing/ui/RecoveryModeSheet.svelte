<script lang="ts">
	import BottomSheet from '#lib/wallet/ui/BottomSheet.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import { recoveryRpId } from '#lib/core/kernels.ts';
	import { loadCore } from '#lib/core/client.ts';
	import { relyingPartyId } from '#lib/onboarding/core/passkey.ts';
	import type { SignThisMessages } from '../messages';
	import {
		anyRpHere,
		closeRecoveryMode,
		recoveryMode,
		recoveryModeSheet,
		signThisBack
	} from '../signthis-recovery.svelte';

	/**
	 * Spec 110 D14, D15: Recovery mode's one screen — from Settings, or from
	 * the reminder on a failed sheet. Off: what it means in two lines, the rpId
	 * it signs for, and "Turn on", asked once. On: that it is on, for which
	 * rpId, SignThis back when it is, and "Turn off" (which needs nothing).
	 *
	 * The rpId: `getvela.app` unless the person types another — in Vela's
	 * Chrome extension, which can sign for any domain. The web wallet signs
	 * only for the rpId of the domain it is served from, so there the screen
	 * says so in one line and offers no field the browser would refuse.
	 */
	interface Props {
		m: SignThisMessages;
		closeLabel: string;
	}
	let { m, closeLabel }: Props = $props();

	const here = $derived(relyingPartyId());
	const anyRp = $derived(anyRpHere());
	const on = $derived(recoveryMode.rpId());
	let typed = $state('');
	let touched = $state(false);
	$effect(() => {
		if (recoveryModeSheet.open) {
			typed = here;
			touched = false;
		}
	});
	// The core rules on what was typed; `null` until it is aboard (it is
	// loaded when the screen reads the setting).
	const ruled = $derived.by(() => {
		void recoveryMode.raw();
		try {
			return recoveryRpId(anyRp ? typed : here);
		} catch {
			if (recoveryModeSheet.open) void loadCore().then(() => recoveryMode.refresh());
			return null;
		}
	});
	const invalid = $derived(touched && ruled !== null && 'error' in ruled);

	async function turnOn() {
		touched = true;
		let rule = ruled;
		if (rule === null) {
			// Pressed before the core came aboard: wait for it, then rule.
			await loadCore();
			rule = recoveryRpId(anyRp ? typed : here);
		}
		if (!('ok' in rule)) return;
		recoveryMode.set(rule.ok);
		closeRecoveryMode();
	}

	function turnOff() {
		recoveryMode.set(null);
		closeRecoveryMode();
	}
</script>

{#snippet foot()}
	<div class="foot">
		{#if on === null}
			<Button variant="primary" shape="rounded" testid="recovery-mode-on" onclick={turnOn}
				>{m.modeTurnOn}</Button
			>
			<Button variant="secondary" shape="rounded" onclick={closeRecoveryMode}>{m.modeCancel}</Button
			>
		{:else}
			<Button variant="primary" shape="rounded" testid="recovery-mode-off" onclick={turnOff}
				>{m.modeTurnOff}</Button
			>
		{/if}
	</div>
{/snippet}

{#if recoveryModeSheet.open}
	<BottomSheet
		title={on === null ? m.modeConfirmTitle : m.modeOnTitle}
		variant="prompt"
		dismissible="explicit"
		{closeLabel}
		onclose={closeRecoveryMode}
		footer={foot}
	>
		<div class="body" data-testid="recovery-mode-sheet">
			{#if on === null}
				<p>{m.modeConfirmBody}</p>
				{#if anyRp}
					<label class="field">
						<span>{m.modeRpLabel}</span>
						<input
							data-testid="recovery-mode-rp"
							autocomplete="off"
							spellcheck="false"
							autocapitalize="off"
							bind:value={typed}
							oninput={() => (touched = true)}
							aria-invalid={invalid}
						/>
					</label>
					{#if invalid}<p class="error" role="alert">{m.modeRpInvalid}</p>{/if}
				{:else}
					<p class="quiet" data-testid="recovery-mode-web-only">
						{fillTemplate(m.modeWebOnly, { rpId: here })}
					</p>
				{/if}
			{:else}
				<p>{fillTemplate(m.modeMark, { rpId: on })}</p>
				{#if signThisBack()}
					<p class="back" role="status" data-testid="recovery-mode-back">{m.modeBack}</p>
				{/if}
			{/if}
		</div>
	</BottomSheet>
{/if}

<style>
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		padding-block: var(--space-md);
	}
	.body p {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
	}
	.body p.quiet {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}
	.body p.error {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-error-base);
	}
	.body p.back {
		font-weight: var(--weight-medium);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}
	.field input {
		font-family: var(--font-mono);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		padding: var(--space-md);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-lg);
		background: var(--color-bg-sunken);
		color: var(--color-fg-base);
	}
	.foot {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		padding-top: var(--space-md);
	}
</style>
