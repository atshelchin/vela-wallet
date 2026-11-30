<script lang="ts">
	/**
	 * "Approve with AirKeys" (spec 110 I4): the request as a code filling the
	 * window, then the camera for the answer — one point a screen.
	 *
	 * - The code: who is asked, the code, the eight digits the phone shows,
	 *   the three speeds, "Scan the answer", Cancel.
	 * - The camera: the picture, one line, how much is read, why a file was
	 *   dropped (filming goes on: B43), "Show the code again", Cancel.
	 * - One wait of five minutes from the first time the code is shown (B46);
	 *   then the code and the camera close and nothing is taken.
	 *
	 * The answer the core takes goes back to the proposals machine as the
	 * outside session's approval (`request.settle`); the machine checks it
	 * again and puts it in the mailbox.
	 */
	import { untrack } from 'svelte';
	import Button from '#lib/ui/Button.svelte';
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import type { MultisigMessages } from '../messages';
	import AirKeysFilm from './AirKeysFilm.svelte';
	import AirKeysScreen from './AirKeysScreen.svelte';
	import LumenCode from './LumenCode.svelte';
	import {
		airkeysConstants,
		ask,
		judge,
		senderFor,
		SPEEDS,
		type AirKeysDrop,
		type AirKeysPending,
		type LumenSender,
		type LumenSpeed
	} from './core';
	import type { AirKeysRequest } from './signing.svelte';

	interface Props {
		m: MultisigMessages;
		request: AirKeysRequest;
	}

	let { m, request }: Props = $props();
	const a = $derived(m.airkeys);

	const SPEED_KEY = 'vela.lumen.speed';
	function keptSpeed(): LumenSpeed {
		try {
			const s = localStorage.getItem(SPEED_KEY);
			return (SPEEDS as readonly string[]).includes(s ?? '') ? (s as LumenSpeed) : 'fast';
		} catch {
			return 'fast';
		}
	}

	type Step =
		| { kind: 'code' }
		| { kind: 'film' }
		| { kind: 'timeout' }
		| { kind: 'too_large' }
		| { kind: 'cannot' };

	let step = $state<Step>({ kind: 'code' });
	let pending = $state.raw<AirKeysPending | null>(null);
	let sender = $state.raw<LumenSender | null>(null);
	let speed = $state<LumenSpeed>(keptSpeed());
	let dropped = $state<AirKeysDrop | null>(null);
	let timer: ReturnType<typeof setTimeout> | null = null;

	function begin() {
		dropped = null;
		const made = ask(request.account, request.chainId, request.safe, request.tx);
		if ('error' in made) {
			step = made.error.kind === 'too_large' ? { kind: 'too_large' } : { kind: 'cannot' };
			return;
		}
		pending = made.ok;
		sender?.free();
		sender = senderFor(made.ok, speed);
		step = { kind: 'code' };
		if (timer) clearTimeout(timer);
		// One wait from the first time the code is shown (B46).
		timer = setTimeout(() => {
			sender?.free();
			sender = null;
			pending = null;
			step = { kind: 'timeout' };
		}, airkeysConstants().waitMs);
	}

	$effect(() => {
		untrack(begin);
		return () => {
			if (timer) clearTimeout(timer);
			sender?.free();
		};
	});

	function setSpeed(next: LumenSpeed) {
		speed = next;
		sender?.setSpeed(next);
		try {
			localStorage.setItem(SPEED_KEY, next);
		} catch {
			// kept for this code only
		}
	}

	function onfile(bytes: Uint8Array): boolean {
		if (!pending) return false;
		const filmed = judge(pending, bytes);
		if (filmed.kind === 'approved') {
			if (timer) clearTimeout(timer);
			request.settle({ kind: 'approved', approval: filmed.approval });
			return true;
		}
		dropped = filmed.why;
		return false;
	}

	function cancel() {
		if (timer) clearTimeout(timer);
		request.settle({ kind: 'cancelled' });
	}

	const droppedLine = $derived(
		dropped === 'not_an_answer'
			? a.notAnswer
			: dropped === 'other_request'
				? a.otherRequest
				: dropped === 'no_match'
					? a.noMatch
					: null
	);
	const who = $derived(fillTemplate(a.account, { index: request.account.index }));
	const speedName = (s: LumenSpeed) => ({ slow: a.slow, fast: a.fast, ultra: a.ultra })[s];
</script>

{#if step.kind === 'code' && sender && pending}
	<AirKeysScreen
		title={fillTemplate(a.askLine, { account: who })}
		sub={request.account.address}
		onclose={cancel}
		testid="airkeys-ask"
	>
		<LumenCode {sender} label={a.codeLabel} />
		<div class="digits" data-testid="airkeys-digits">
			<span class="label">{a.digitsLabel}</span>
			<span class="value">{pending.digits}</span>
		</div>
		<div class="speeds" role="group" aria-label={a.speed}>
			{#each SPEEDS as s (s)}
				<button
					type="button"
					class:on={speed === s}
					aria-pressed={speed === s}
					onclick={() => setSpeed(s)}>{speedName(s)}</button
				>
			{/each}
		</div>
		{#snippet footer()}
			<Button
				variant="value"
				shape="rounded"
				testid="airkeys-scan-answer"
				onclick={() => {
					dropped = null;
					step = { kind: 'film' };
				}}>{a.scanAnswer}</Button
			>
			<button type="button" class="quiet" onclick={cancel}>{a.cancel}</button>
		{/snippet}
	</AirKeysScreen>
{:else if step.kind === 'film'}
	<AirKeysScreen title={a.filmLine} onclose={cancel} testid="airkeys-film-answer">
		<AirKeysFilm {m} purpose="answer" {onfile} dropped={droppedLine} />
		{#snippet footer()}
			<button
				type="button"
				class="outline"
				onclick={() => {
					dropped = null;
					step = { kind: 'code' };
				}}>{a.showCode}</button
			>
			<button type="button" class="quiet" onclick={cancel}>{a.cancel}</button>
		{/snippet}
	</AirKeysScreen>
{:else}
	<AirKeysScreen title={a.approve} onclose={cancel} testid="airkeys-ended">
		<p class="ended" role="alert">
			{step.kind === 'timeout' ? a.timedOut : step.kind === 'too_large' ? a.tooLarge : a.cannot}
		</p>
		{#snippet footer()}
			{#if step.kind === 'timeout'}
				<Button variant="value" shape="rounded" onclick={begin}>{a.startAgain}</Button>
			{/if}
			<button type="button" class="quiet" onclick={cancel}>{a.close}</button>
		{/snippet}
	</AirKeysScreen>
{/if}

<style>
	.digits {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 10px;
		padding: 12px 20px 0;
	}

	.digits .label {
		font-size: calc(var(--text-base, 15px) * var(--text-scale, 1));
		color: #c5cad3;
	}

	.digits .value {
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: calc(26px * var(--text-scale, 1));
		font-weight: 600;
		letter-spacing: 0.08em;
	}

	.speeds {
		display: flex;
		justify-content: center;
		gap: 6px;
		padding: 10px 20px 0;
	}

	.speeds button {
		min-height: 36px;
		min-width: 72px;
		padding: 0 14px;
		border: 1px solid rgb(255 255 255 / 25%);
		border-radius: 18px;
		background: transparent;
		color: #c5cad3;
		font: inherit;
		font-size: calc(var(--text-sm, 13px) * var(--text-scale, 1));
		cursor: pointer;
	}

	.speeds button.on {
		border-color: #f2f4f7;
		color: #0b0d10;
		background: #f2f4f7;
	}

	.outline {
		min-height: 48px;
		border: 1px solid rgb(255 255 255 / 55%);
		border-radius: var(--radius-lg, 12px);
		background: transparent;
		color: #f2f4f7;
		font: inherit;
		font-size: calc(var(--text-base, 15px) * var(--text-scale, 1));
		font-weight: var(--weight-semibold, 600);
		cursor: pointer;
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

	.ended {
		margin: auto;
		padding: 24px;
		max-width: 30ch;
		text-align: center;
		font-size: calc(var(--text-lg, 18px) * var(--text-scale, 1));
	}
</style>
