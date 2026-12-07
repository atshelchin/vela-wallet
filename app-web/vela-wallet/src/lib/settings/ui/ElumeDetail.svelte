<script lang="ts">
	/**
	 * Spec 111 B18 — Service endpoints → Request explanations (Elume): the
	 * wallet's account there first (plan · points, Manage on Elume,
	 * Disconnect), and the address folded under "Use your own deployment"
	 * (https only; a loopback one only in development — the core's rule,
	 * `elume_link::site_setting`).
	 */
	import ElumeAccount from '#lib/elume/ElumeAccount.svelte';
	import type { ElumeMessages } from '#lib/elume/messages.ts';
	import { elumeSite, elumeSiteSetting } from '#lib/elume/link.svelte.ts';
	import type { SignThisSettingsWords } from '../messages';

	interface Props {
		words: SignThisSettingsWords;
		elumeWords?: ElumeMessages;
		/** The current wallet's address (its Elume account), if any. */
		address: string | null;
	}

	let { words, elumeWords, address }: Props = $props();

	const stored = $derived.by(() => {
		void elumeSiteSetting.version;
		return elumeSiteSetting.raw() ?? '';
	});
	let draft = $state<string | null>(null);
	let refused = $state(false);
	let ownOpen = $state(false);
	$effect.pre(() => {
		// Opened while one is set; closing is the person's.
		if (stored !== '') ownOpen = true;
	});

	function save(): void {
		refused = !elumeSiteSetting.set(draft ?? stored);
		if (!refused) draft = null;
	}
</script>

<section class="elume-detail" data-testid="settings-elume-endpoint" aria-label={words.elumeTitle}>
	{#if address !== null && elumeWords !== undefined}
		<ElumeAccount {address} m={elumeWords} />
	{/if}

	<details class="own" bind:open={ownOpen}>
		<summary>{words.elumeOwn}</summary>
		<label class="field">
			<span class="label">{words.elumeAddress}</span>
			<span class="row">
				<input
					type="url"
					inputmode="url"
					autocapitalize="off"
					autocomplete="off"
					spellcheck="false"
					placeholder={elumeSite()}
					data-testid="elume-site-input"
					value={draft ?? stored}
					oninput={(event) => (draft = (event.currentTarget as HTMLInputElement).value)}
					onkeydown={(event) => {
						if (event.key === 'Enter') save();
					}}
				/>
				<button type="button" class="save" data-testid="elume-site-save" onclick={save}
					>{words.elumeSave}</button
				>
			</span>
		</label>
		{#if refused}
			<p class="error" role="alert">{words.elumeInvalid}</p>
		{/if}
	</details>
</section>

<style>
	.elume-detail {
		display: flex;
		flex-direction: column;
		gap: var(--space-2xl);
	}

	.own summary {
		cursor: pointer;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		margin-block-start: var(--space-xl);
	}

	.label {
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.row {
		display: flex;
		gap: var(--space-sm);
	}

	.row input {
		flex: 1;
		min-width: 0;
		padding: var(--space-md) var(--space-lg);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-md);
		background: var(--color-bg-base);
		color: var(--color-fg-base);
		font-family: var(--font-mono);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.save {
		padding: var(--space-md) var(--space-xl);
		border: none;
		border-radius: var(--radius-md);
		background: var(--color-fg-base);
		color: var(--color-fg-inverse);
		font-family: var(--font-ui);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		cursor: pointer;
	}

	.error {
		margin: var(--space-sm) 0 0;
		color: var(--color-error-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}
</style>
