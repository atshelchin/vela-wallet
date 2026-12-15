<script lang="ts">
	/**
	 * Spec 112 (K9, K10): a signature that needs more than one key — "k of m
	 * signed", the deadline, and the next step: another key here (SignThis
	 * opens in this press), a key on another device (the request as text,
	 * its answer pasted back — CHANNELS §4), or Start over.
	 *
	 * Drawn from `multiSign.current` alone; every answer is the core's to
	 * accept (`signChallengeCollected`). Never shown for m = 1: the one
	 * signature completes before there is anything to draw.
	 */
	import BottomSheet from '#lib/wallet/ui/BottomSheet.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import { formatDateTime } from '#lib/services/locale-format.ts';
	import { cancelChallenge } from '../sign-challenge';
	import { openSignThisInPress } from '../signthis-handoff.svelte';
	import { multiSign, type MultiSignView } from '../multi-sign.svelte';
	import type { MultiSignMessages } from '../messages';

	interface Props {
		view: MultiSignView;
		messages: MultiSignMessages;
	}

	let { view, messages }: Props = $props();

	let pasted = $state('');
	let copied = $state(false);

	const progress = $derived(
		fillTemplate(messages.progress, { k: view.collected, m: view.threshold })
	);
	const deadline = $derived(
		view.deadlineMs === null
			? null
			: fillTemplate(messages.deadline, { time: formatDateTime(view.deadlineMs) })
	);

	async function copyRequest(): Promise<void> {
		if (view.requestText === null) return;
		try {
			await navigator.clipboard.writeText(view.requestText);
			copied = true;
		} catch {
			copied = false;
		}
	}

	function submitPaste(): void {
		const text = pasted;
		pasted = '';
		multiSign.paste(text);
	}

	function startOver(): void {
		// A key's request may be out (SignThis open): it is closed first.
		if (view.busy) cancelChallenge();
		multiSign.cancel();
	}
</script>

<BottomSheet title={progress} hideTitle dismissible={false} variant="signing">
	<div class="multi" data-testid="multi-sign">
		<p class="progress" data-testid="multi-sign-progress">{progress}</p>
		<div class="meter" aria-hidden="true">
			{#each Array.from({ length: view.threshold }, (_, i) => i) as i (i)}
				<span class="pip" class:done={i < view.collected}></span>
			{/each}
		</div>
		{#if deadline}<p class="muted" data-testid="multi-sign-deadline">{deadline}</p>{/if}
		{#if view.foundingSigns}<p class="muted">{messages.foundingSigns}</p>{/if}
		{#if view.notice === 'refused'}
			<p class="notice" role="alert" data-testid="multi-sign-refused">{messages.answerRefused}</p>
		{/if}

		<Button
			variant="value"
			shape="rounded"
			loading={view.busy}
			disabled={view.busy}
			onclick={() => multiSign.next(() => openSignThisInPress())}
		>
			{messages.nextKey}
		</Button>

		<section class="other">
			<h3 class="label">{messages.otherDevice}</h3>
			{#if view.requestText === null}
				<button
					type="button"
					class="link"
					disabled={view.busy}
					data-testid="multi-sign-other-device"
					onclick={() => multiSign.askRequestText()}>{messages.copyRequest}</button
				>
			{:else}
				<p class="muted">{messages.otherDeviceBody}</p>
				<textarea
					class="text"
					readonly
					rows="4"
					data-testid="multi-sign-request-text"
					value={view.requestText}></textarea>
				<button type="button" class="link" onclick={() => void copyRequest()}
					>{copied ? '✓ ' : ''}{messages.copyRequest}</button
				>
				<textarea
					class="text"
					rows="4"
					data-testid="multi-sign-paste"
					placeholder={messages.pasteAnswer}
					bind:value={pasted}></textarea>
				<Button
					variant="primary"
					shape="rounded"
					disabled={view.busy || pasted.trim() === ''}
					onclick={submitPaste}
				>
					{messages.pasteAnswer}
				</Button>
			{/if}
		</section>

		<button type="button" class="link quiet" data-testid="multi-sign-start-over" onclick={startOver}
			>{messages.startOver}</button
		>
	</div>
</BottomSheet>

<style>
	.multi {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
		padding-bottom: var(--space-xl);
	}

	.progress {
		margin: 0;
		color: var(--color-fg-base);
		font-size: calc(var(--text-xl) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.meter {
		display: flex;
		gap: var(--space-sm);
	}

	.pip {
		flex: 1;
		height: var(--space-xs);
		border-radius: var(--radius-full);
		background: var(--color-bg-sunken);
	}

	.pip.done {
		background: var(--color-fg-base);
	}

	.muted {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		line-height: var(--leading-normal);
	}

	.notice {
		margin: 0;
		padding: var(--space-md);
		border-radius: var(--radius-lg);
		background: var(--color-warning-soft);
		border: var(--border-hairline) solid var(--color-warning-border);
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.other {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}

	.label {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.text {
		width: 100%;
		box-sizing: border-box;
		padding: var(--space-md);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-lg);
		background: var(--color-bg-sunken);
		color: var(--color-fg-base);
		font-family: var(--font-mono);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		resize: vertical;
	}

	.link {
		align-self: flex-start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--color-fg-base);
		font-family: var(--font-ui);
		font-size: var(--text-base);
		text-decoration: underline;
		cursor: pointer;
	}

	.link.quiet {
		align-self: center;
		color: var(--color-fg-muted);
	}
</style>
