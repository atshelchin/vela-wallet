<script lang="ts">
	// Edits one item of a product in a modal dialog: a tier (level and monthly price), a lifetime item (one price) or a
	// credit pack (price and credits). The kind and key are chosen once, when the item is created.
	import { untrack } from 'svelte';
	import { draftKey, itemIssues, newItem, type ItemDraft } from '../product-form';
	import { minPrice, parseUsd, quote, slugKey, usd, type Kind } from '../format';

	let {
		item,
		decimals,
		creating = false,
		takenKeys = [],
		onsave,
		onclose
	}: {
		item: ItemDraft;
		/** The token's decimals (Network.decimals). */
		decimals: number;
		creating?: boolean;
		takenKeys?: string[];
		onsave: (draft: ItemDraft) => void;
		onclose: () => void;
	} = $props();

	let dialog: HTMLDialogElement;
	// The form starts from the item as it was when the dialog opened.
	let draft = $state<ItemDraft>(untrack(() => ({ ...item })));

	function setKind(kind: Kind) {
		const fresh = newItem(kind, Number(draft.level) || 1);
		draft = {
			...fresh,
			key: draft.key,
			name: draft.name,
			price: draft.price,
			active: draft.active
		};
	}

	const issues = $derived([
		...itemIssues(draft, decimals),
		...(creating && takenKeys.includes(draftKey(draft))
			? ['This key is already used in this product.']
			: [])
	]);
	const price = $derived(parseUsd(draft.price, decimals));
	const monthly = $derived(
		price !== null && price >= minPrice(decimals) ? quote(draft.kind, price, 1, decimals) : null
	);
	const changed = $derived(
		creating ||
			draft.name.trim() !== item.name ||
			parseUsd(draft.price, decimals) !== parseUsd(item.price, decimals) ||
			draft.level !== item.level ||
			draft.credits !== item.credits ||
			draft.active !== item.active
	);
	const title = $derived(
		(creating ? 'Add ' : 'Edit ') +
			(draft.kind === 'tier' ? 'tier' : draft.kind === 'lifetime' ? 'lifetime item' : 'credit pack')
	);

	$effect(() => {
		dialog.showModal();
	});

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (issues.length || !changed) return;
		onsave({ ...draft, key: draftKey(draft), name: draft.name.trim() });
	}
</script>

<dialog bind:this={dialog} {onclose} aria-labelledby="item-editor-title">
	<form method="dialog" onsubmit={submit} class="stack">
		<header>
			<h3 id="item-editor-title">{title}</h3>
			{#if !creating}<p class="muted small">
					Key <code>{item.key}</code>. The key and kind never change.
				</p>{/if}
		</header>

		{#if creating}
			<div>
				<label for="item-kind">Kind</label>
				<select
					id="item-kind"
					value={draft.kind}
					onchange={(e) => setKind(e.currentTarget.value as Kind)}
				>
					<option value="tier">Tier (monthly membership)</option>
					<option value="lifetime">Lifetime (buy once)</option>
					<option value="pack">Credit pack (repeatable)</option>
				</select>
			</div>
		{/if}

		<div class="two">
			<div>
				<label for="item-name">Name</label>
				<input id="item-name" bind:value={draft.name} maxlength="64" autocomplete="off" />
			</div>
			<div>
				<label for="item-key">Key</label>
				<input
					id="item-key"
					class="mono"
					bind:value={draft.key}
					placeholder={slugKey(draft.name) || 'pro'}
					maxlength="32"
					autocomplete="off"
					disabled={!creating}
				/>
			</div>
		</div>

		<div class="two">
			<div>
				<label for="item-price">{draft.kind === 'tier' ? 'Monthly price' : 'Price'}</label>
				<div class="money">
					<span>$</span>
					<input id="item-price" bind:value={draft.price} inputmode="decimal" autocomplete="off" />
				</div>
			</div>
			{#if draft.kind === 'tier'}
				<div>
					<label for="item-level">Level</label>
					<input id="item-level" bind:value={draft.level} inputmode="numeric" autocomplete="off" />
				</div>
			{:else if draft.kind === 'pack'}
				<div>
					<label for="item-credits">Credits per pack</label>
					<input
						id="item-credits"
						bind:value={draft.credits}
						inputmode="numeric"
						autocomplete="off"
					/>
				</div>
			{/if}
		</div>

		{#if draft.kind === 'tier'}
			<p class="small muted">
				{#if price !== null}Annual: <strong>${usd(price * 10n, decimals)}</strong> for 12 months (two
					months free).
				{/if}A user holds one tier of a product at a time. A strictly higher level can be upgraded
				to at once; anything else waits until the current tier ends.
			</p>
		{:else if draft.kind === 'lifetime'}
			<p class="small muted">One payment, owned for good. Independent of tiers.</p>
		{:else}
			<p class="small muted">
				Bought as often as needed. Your app keeps the credit balance; the chain keeps the receipt.
			</p>
		{/if}

		{#if monthly}
			<div class="preview">
				<div>
					<span class="muted">Users pay</span><strong
						>${usd(monthly.total, decimals)}{draft.kind === 'tier' ? '/mo' : ''}</strong
					>
				</div>
				<div><span class="muted">sub3 fee</span><span>${usd(monthly.fee, decimals)}</span></div>
				<div>
					<span class="muted">You receive</span><strong>${usd(monthly.net, decimals)}</strong>
				</div>
			</div>
		{/if}

		<label class="toggle"><input type="checkbox" bind:checked={draft.active} />On sale</label>

		{#if issues.length && draft.name}
			<ul class="issues small">
				{#each issues as issue (issue)}<li>{issue}</li>{/each}
			</ul>
		{/if}

		<p class="muted small">Changes apply to future payments only. Paid time and purchases stay.</p>

		<footer class="row">
			<button type="button" onclick={() => dialog.close()}>Cancel</button>
			<button type="submit" class="primary" disabled={issues.length > 0 || !changed}
				>{creating ? 'Add item' : 'Save changes'}</button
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
		width: min(480px, calc(100vw - 32px));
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
		border: 1px solid var(--line-strong);
		border-radius: 10px;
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
	.toggle {
		display: flex;
		gap: 8px;
		align-items: center;
		color: var(--text);
		font-size: 0.95em;
	}
	.toggle input {
		width: auto;
		height: auto;
	}
	.issues {
		color: var(--bad);
		padding-left: 18px;
		margin: 0;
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
