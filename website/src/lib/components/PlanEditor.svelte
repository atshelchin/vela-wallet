<script lang="ts">
	// Edits a plan's name, price and period in a modal dialog, with what users will pay and what the developer gets.
	import { untrack } from 'svelte';
	import { PERIOD_CHOICES } from '../dashboard';
	import { parseUsd, periodLabel, quote, usd } from '../format';

	let {
		plan,
		networks,
		creating = false,
		onsave,
		onclose
	}: {
		plan: { name: string; price: bigint; period: number; credits: bigint; tier?: number };
		networks: string[];
		creating?: boolean;
		onsave: (change: {
			name: string;
			price: bigint;
			period: number;
			credits: bigint;
			tier: number;
		}) => void;
		onclose: () => void;
	} = $props();

	let dialog: HTMLDialogElement;
	// The form starts from the plan as it was when the dialog opened.
	let name = $state(untrack(() => plan.name));
	let price = $state(untrack(() => usd(plan.price)));
	let period = $state(untrack(() => plan.period));
	let credits = $state(untrack(() => plan.credits.toString()));
	let tier = $state(untrack(() => plan.tier ?? 0));
	const isCredit = $derived(plan.credits > 0n);
	const creditUnits = $derived(
		/^\d+$/.test(credits) && credits.length <= 29 ? BigInt(credits) : 0n
	);

	const choices = $derived(
		PERIOD_CHOICES.some(([s]) => s === plan.period)
			? PERIOD_CHOICES.filter(([s]) => !plan.tier || s > 0)
			: [[plan.period, periodLabel(plan.period)] as [number, string], ...PERIOD_CHOICES]
	);
	const units = $derived(parseUsd(price));
	const valid = $derived(
		units !== null &&
			units >= 100_000n &&
			name.trim().length > 0 &&
			new TextEncoder().encode(name.trim()).length <= 64 &&
			(!isCredit || (creditUnits > 0n && creditUnits < 2n ** 96n)) &&
			(!plan.tier || (Number.isInteger(tier) && tier > 0 && tier <= 4294967295))
	);
	const preview = $derived(units !== null && units >= 100_000n ? quote(units, 1) : null);
	const changed = $derived(
		creating ||
			units !== plan.price ||
			period !== plan.period ||
			name.trim() !== plan.name ||
			creditUnits !== plan.credits ||
			tier !== (plan.tier ?? 0)
	);

	$effect(() => {
		dialog.showModal();
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!valid || units === null) return;
		onsave({
			name: name.trim(),
			price: units,
			period: isCredit ? 0 : period,
			credits: isCredit ? creditUnits : 0n,
			tier
		});
	}
</script>

<dialog bind:this={dialog} {onclose} aria-labelledby="plan-editor-title">
	<form method="dialog" onsubmit={submit} class="stack">
		<header>
			<h3 id="plan-editor-title">
				{creating ? 'Add credit pack' : isCredit ? 'Edit credit pack' : 'Edit plan'}
			</h3>
			<p class="muted small">Saved on {networks.join(', ')}: one transaction per network.</p>
		</header>

		<div>
			<label for="plan-name">Name</label>
			<input id="plan-name" bind:value={name} maxlength="64" autocomplete="off" />
		</div>

		<div class="two">
			<div>
				<label for="plan-price">Price</label>
				<div class="money">
					<span>$</span>
					<input id="plan-price" bind:value={price} inputmode="decimal" autocomplete="off" />
				</div>
			</div>
			<div>
				{#if isCredit}
					<label for="plan-credits">Credits per pack</label>
					<input id="plan-credits" bind:value={credits} inputmode="numeric" autocomplete="off" />
				{:else}
					<label for="plan-period">Billing</label>
					<select id="plan-period" bind:value={period}>
						{#each choices as [seconds, label] (seconds)}<option value={seconds}>{label}</option
							>{/each}
					</select>
				{/if}
			</div>
		</div>
		{#if plan.tier}
			<div>
				<label for="plan-tier">Upgrade level</label><input
					id="plan-tier"
					type="number"
					min="1"
					max="4294967295"
					bind:value={tier}
				/>
				<p class="small muted">
					Higher levels allow immediate upgrades. For example: Basic = 1, Pro = 2. Your app defines
					subscription allowances.
				</p>
			</div>
		{/if}

		{#if preview}
			<div class="preview">
				<div><span class="muted">Users pay</span><strong>${usd(preview.total)}</strong></div>
				<div><span class="muted">sub3 fee</span><span>${usd(preview.fee)}</span></div>
				<div><span class="muted">You receive</span><strong>${usd(preview.net)}</strong></div>
			</div>
		{:else}
			<p class="small bad">The minimum price is $0.10.</p>
		{/if}

		<p class="muted small">
			{isCredit
				? 'Each purchase adds credits in your app. Your backend manages balances and usage. Changes affect future purchases only.'
				: 'People who already paid keep the time they bought. Changes affect future purchases only.'}
		</p>

		<footer class="row">
			<button type="button" onclick={() => dialog.close()}>Cancel</button>
			<button type="submit" class="primary" disabled={!valid || !changed}
				>{creating ? 'Create credit pack' : 'Save changes'}</button
			>
		</footer>
	</form>
</dialog>

<style>
	dialog {
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--surface);
		color: var(--text);
		padding: 24px;
		width: min(440px, calc(100vw - 32px));
		box-shadow: 0 24px 64px rgb(0 0 0 / 0.18);
	}
	dialog::backdrop {
		background: rgb(10 10 12 / 0.45);
		backdrop-filter: blur(3px);
	}
	header h3 {
		margin: 0 0 2px;
	}
	header p {
		margin: 0;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.money {
		display: flex;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
		padding-left: 10px;
	}
	.money:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	.money span {
		color: var(--muted);
	}
	.money input {
		border: none;
		outline: none;
		padding-left: 4px;
	}
	.preview {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		background: var(--surface-2);
		border-radius: 10px;
		padding: 12px;
	}
	.preview div {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 0.9em;
	}
	.preview .muted {
		font-size: 0.8em;
	}
	footer {
		justify-content: flex-end;
		margin-top: 8px;
	}
	@media (max-width: 420px) {
		.two,
		.preview {
			grid-template-columns: 1fr;
		}
	}
</style>
