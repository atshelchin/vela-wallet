<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import HoldConfirm from '#lib/ui/HoldConfirm.svelte';
	import type { HoldPhase } from '#lib/ui/hold-confirm.ts';
	import type { SigningModel } from '../model';

	/**
	 * The sheet's one action: the confirm and the line the core says under a
	 * shut one — or, for a refused request, its way out.
	 *
	 * Its own component because of where it is drawn (PR 3 device round): the
	 * phone sheet and the centred card keep it in a foot OUTSIDE their scroll
	 * (`SigningSheet` → `BottomSheet footer`), so nothing the body holds — a
	 * verdict that lands late, a tall one — can move it or push it under a
	 * fold; the desktop column draws it after its rows (`SigningBody`).
	 */
	interface Props {
		model: SigningModel;
		onconfirm?: () => void;
		/** Spec 081: the way out of a refused request. */
		onclose?: () => void;
		/** Spec 111: Try again on the activation gate's refusal (`gateRetry`). */
		onretry?: () => void;
		/**
		 * The shell holds an open confirm a moment after a verdict lands
		 * (`SigningSheet`'s `ARM_MS`): drawn shut, with no line of its own —
		 * the core's gate is still the one that says why a confirm is shut.
		 */
		held?: boolean;
		/**
		 * §39 (A1): the held confirm's phase, told on every change — the host
		 * keeps the fee drawn when a hold starts (or the assistive path arms)
		 * and holds the fee row still until it ends.
		 */
		onphase?: (phase: HoldPhase) => void;
		/** Spec 110 step 3: "Try again" on the signing page's failed check. */
		onretrycheck?: () => void;
		/** Spec 110 D14: the way to the Recovery mode setting (a reminder's button). */
		onrecovery?: () => void;
	}

	let {
		model,
		onconfirm,
		onclose,
		onretry,
		held = false,
		onphase,
		onretrycheck,
		onrecovery
	}: Props = $props();

	/** R22: the held confirm's phase — "Press again to confirm" once armed. */
	let phase = $state<HoldPhase>('idle');
	const noteId = $props.id();
	/** R22: an open confirm the core holds (`hold_ms`): its words in the note's line. */
	const holding = $derived(model.confirm.enabled && !held && (model.confirm.holdMs ?? 0) > 0);
	/**
	 * Spec 099 R7: why the confirm is shut, in the core's words — or, R22, how
	 * an open held one acts ("Hold to confirm", "Press again to confirm"),
	 * said in the SAME line, so the hold's arrival moves nothing.
	 */
	const note = $derived(
		model.confirm.enabled
			? holding
				? phase === 'armed'
					? model.confirm.againLabel
					: model.confirm.holdLabel
				: undefined
			: model.confirm.note
	);
	/**
	 * The note comes and goes with the gate — "Working out the network fee…"
	 * on every re-quote, refresh and new speed — and the phone sheet is
	 * bottom-anchored: each time it came, the whole sheet above rose by a line
	 * (the Android device: ~33 px a re-quote; the web measured 29). Once a note
	 * has been said, its line stays, holding the last words invisibly while
	 * the gate is open, so a measurement moves nothing.
	 */
	let lastNote: string | undefined;
	const noteLine = $derived.by(() => {
		if (note !== undefined) lastNote = note;
		return lastNote;
	});
</script>

<div class="action">
	<!--
		Spec 081: a refused request shows no fee and no confirm. Leaving a dead
		"Enable module" button under the refusal reads as an option the person
		merely failed to use.
	-->
	{#if model.dismissOnly}
		<!-- RB12 (G16): the shared Button — bordered, full width, the control height. -->
		<div class="dismiss">
			{#if model.gateRetry && onretry}
				<Button variant="primary" shape="rounded" testid="signing-gate-retry" onclick={onretry}>
					{model.gateRetry}
				</Button>
			{/if}
			<Button variant="secondary" shape="rounded" onclick={() => onclose?.()}>
				{model.dismissOnly}
			</Button>
		</div>
	{:else if model.signthis?.state === 'failed'}
		<!--
			Spec 110 step 3: the signing page did not pass its check (or could not
			be reached, or the browser blocked its window). It is never opened:
			what failed stands where the button would be, with the way to check
			again — and, once the core says SignThis has really failed, one line
			and the way to the Recovery mode setting (D14), never taken for them.
		-->
		<div class="door-failed" role="alert" data-testid="signthis-door-failed">
			<p>{model.signthis.failure}</p>
			<Button
				variant="secondary"
				shape="rounded"
				testid="signthis-door-retry"
				onclick={() => onretrycheck?.()}
			>
				{model.signthis.retry}
			</Button>
			{#if model.signthis.reminder}
				<p class="what" data-testid="signthis-recovery-reminder">
					{model.signthis.reminder.line}
				</p>
				<Button
					variant="secondary"
					shape="rounded"
					testid="signthis-recovery-open"
					onclick={() => onrecovery?.()}
				>
					{model.signthis.reminder.open}
				</Button>
			{/if}
		</div>
	{:else}
		<!--
			Issue 461: a tap confirms, as it does on the Send screen — the shared
			primary button, full width, labelled with the action alone; it was a
			slide. The second, deliberate step is the passkey prompt the tap
			raises. Shut while the core's gate is (`confirm_state`); once
			approved the status replaces the form, so the button is never seen
			dimmed by its own press.
		-->
		{#if model.recovery}
			<!-- Spec 110 D14: signed in Vela itself, not in SignThis — said plainly;
			     and when SignThis is back, that the mode can be turned off. -->
			<p class="recovery" role="status" data-testid="signing-recovery-on">
				{model.recovery.line}
			</p>
			{#if model.recovery.back}
				<div class="back" data-testid="signing-recovery-back">
					<p>{model.recovery.back}</p>
					<button type="button" class="link" onclick={() => onrecovery?.()}
						>{model.recovery.open}</button
					>
				</div>
			{/if}
		{/if}
		<div class="confirm">
			<!-- R22: an "… anyway" or a danger is HELD (the core's `hold_ms`), or
			     pressed twice with assistive technology; otherwise a plain press. -->
			<HoldConfirm
				variant={model.confirm.danger ? 'danger' : 'value'}
				shape="rounded"
				testid="signing-confirm"
				holdMs={model.confirm.holdMs ?? 0}
				holdLabel={model.confirm.holdLabel ?? ''}
				againLabel={model.confirm.againLabel ?? ''}
				disabled={!model.confirm.enabled || held}
				describedby={noteId}
				onphase={(next) => {
					phase = next;
					onphase?.(next);
				}}
				onconfirm={() => onconfirm?.()}
			>
				{model.confirm.action}
			</HoldConfirm>
		</div>
		{#if model.signthis?.notice}
			<!-- Spec 110 D13: the chosen extension could not be used; the web page opens. -->
			<p class="door-notice" role="status" data-testid="signthis-door-notice">
				{model.signthis.notice}
			</p>
		{/if}
		{#if noteLine}
			<!-- Spec 099 R7: a shut confirm says why, in the core's words. One
			     element for both states — read on every frame, so the line it
			     holds is always the last one said. -->
			<p
				class="confirm-note"
				class:reserved={note === undefined}
				class:held-note={holding}
				id={noteId}
				aria-live={holding ? 'polite' : undefined}
				aria-hidden={note === undefined ? 'true' : undefined}
				data-testid={holding ? 'signing-confirm-hint' : undefined}
			>
				{noteLine}
			</p>
		{/if}
	{/if}
</div>

<style>
	/* The rows' own column and gap (`SigningBody`'s footer), so the action
	   sits under them the same way wherever it is drawn. */
	.action {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}
	.confirm-note {
		margin: var(--space-sm) 0 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-subtle);
		text-align: center;
	}
	.confirm-note.reserved {
		visibility: hidden;
	}
	.dismiss,
	.confirm {
		display: flex;
	}
	.dismiss {
		gap: var(--space-md);
	}
	.door-failed {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}
	.door-failed p {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
		text-align: center;
	}
	.door-failed p.what {
		margin-top: calc(-1 * var(--space-sm));
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}
	.door-notice {
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
		text-align: center;
	}
	.back {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: baseline;
		gap: var(--space-xs) var(--space-sm);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-base);
	}
	.back p {
		margin: 0;
	}
	.back .link {
		padding: 0;
		border: none;
		background: none;
		font: inherit;
		color: var(--color-fg-base);
		text-decoration: underline;
		cursor: pointer;
	}
	.recovery {
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		color: var(--color-fg-base);
		text-align: center;
	}
	.dismiss > :global(*),
	.confirm > :global(*) {
		flex: 1;
	}
</style>
