<script lang="ts" module>
	/** What the panel's buttons ask — the Keys screen's controller (`#lib/keys`). */
	export interface KeyChangeActions {
		startAdd(): void;
		startThreshold(): void;
		/** Spec 114: a legacy wallet's move to new passkeys. */
		startMigrate(): void;
		startRemove(owner: string): void;
		startReplace(owner: string): void;
		setName(name: string): void;
		setThreshold(threshold: number): void;
		submitDraft(): void;
		cancel(): void;
		confirm(): void;
		update(chainId: number): void;
		updateNext(): void;
		retry(): void;
		recheckDoor(): void;
	}

	/** The panel's own: a row's Remove and Replace are the row's (`KeysBlock`). */
	export type PanelActions = Omit<KeyChangeActions, 'startRemove' | 'startReplace'>;
</script>

<script lang="ts">
	/**
	 * Spec 112: changing an account's keys, under its keys (K5–K7, K11).
	 *
	 * Closed until the wallet is saved to Ethereum — one line, nothing to
	 * press. Then: add a key, change the signatures needed (a row's own
	 * Remove and Replace are on the row); a draft's one form; the review that
	 * states the change whole before the one button that signs it — the
	 * accent's (`value`), "Change on Ethereum"; and every network the account
	 * uses, Ethereum first, each with its Update where the core's plan needs
	 * one (that signs too, so it is the accent's).
	 *
	 * A button that opens SignThis does so in its own press: the actions are
	 * called synchronously from the click.
	 *
	 * Spec 114: a wallet of legacy `getvela.app` passkeys says so, offers
	 * "Move to new passkeys" in place of "Add key", and — no extension here —
	 * where those keys sign. After a move, one line says to keep the older
	 * passkey and why (O3).
	 */
	import Button from '#lib/ui/Button.svelte';
	import type { KeyChangeView } from '../key-change-model';

	interface Props {
		view: KeyChangeView;
		actions: PanelActions;
	}

	let { view, actions }: Props = $props();
</script>

<div class="change" data-testid="key-change">
	{#if view.closed}
		<p class="line muted" data-testid="key-change-closed">{view.closed}</p>
	{/if}

	{#if view.status}
		<p class="line muted" aria-live="polite">
			{view.status.text}
			{#if view.status.retry}
				<button type="button" class="link" onclick={() => actions.retry()}
					>{view.status.retry}</button
				>
			{/if}
		</p>
	{/if}

	{#if view.legacy}
		<div class="box" data-testid="key-legacy">
			<h3 class="title">{view.legacy.title}</h3>
			<p class="line muted">{view.legacy.body}</p>
			<p class="line muted">{view.legacy.locked}</p>
			{#if view.legacy.noExtension}
				<p class="line refusal" role="alert" data-testid="key-legacy-no-extension">
					{view.legacy.noExtension}
				</p>
			{/if}
		</div>
	{/if}

	{#if view.actions}
		<div class="actions">
			{#if view.actions.migrate}
				<Button
					variant="primary"
					shape="rounded"
					testid="key-migrate"
					onclick={() => actions.startMigrate()}>{view.actions.migrate}</Button
				>
			{/if}
			{#if view.actions.add}
				<Button
					variant="secondary"
					shape="rounded"
					testid="key-add"
					onclick={() => actions.startAdd()}>{view.actions.add}</Button
				>
			{/if}
			{#if view.actions.threshold}
				<Button
					variant="secondary"
					shape="rounded"
					testid="key-threshold"
					onclick={() => actions.startThreshold()}>{view.actions.threshold}</Button
				>
			{/if}
		</div>
	{/if}

	{#if view.done}
		<p class="line done" role="status" data-testid="key-change-done">{view.done}</p>
	{/if}

	{#if view.keepOld}
		<p class="line muted" data-testid="key-keep-old">{view.keepOld}</p>
	{/if}

	{#if view.draft}
		{@const draft = view.draft}
		<form
			class="box"
			data-testid="key-draft"
			onsubmit={(event) => {
				event.preventDefault();
				if (draft.canSubmit) actions.submitDraft();
			}}
		>
			<h3 class="title">
				{draft.title}{#if draft.subject}<span class="subject">«{draft.subject}»</span>{/if}
			</h3>
			{#if draft.body}
				<p class="line muted">{draft.body}</p>
			{/if}
			{#if draft.progress}
				<p class="line muted" aria-live="polite" data-testid="key-migrate-progress">
					{draft.progress}
				</p>
			{/if}
			{#if draft.name !== undefined}
				<label class="field">
					<span class="label">{draft.nameLabel}</span>
					<input
						type="text"
						autocomplete="off"
						spellcheck="false"
						value={draft.name}
						disabled={draft.working}
						data-testid="key-name"
						oninput={(event) => actions.setName(event.currentTarget.value)}
					/>
				</label>
			{/if}
			{#if draft.choices && draft.choices.length > 0}
				<select
					class="choice"
					value={draft.threshold}
					disabled={draft.working}
					data-testid="key-needed"
					onchange={(event) => actions.setThreshold(Number(event.currentTarget.value))}
				>
					{#each draft.choices as choice (choice.value)}
						<option value={choice.value}>{choice.label}</option>
					{/each}
				</select>
			{/if}
			{#if draft.refusal}
				<p class="line refusal" role="alert" data-testid="key-refusal">{draft.refusal}</p>
			{/if}
			{#if draft.failure}
				<p class="line refusal" role="alert">{draft.failure}</p>
			{/if}
			<div class="buttons">
				<Button
					variant="primary"
					shape="rounded"
					testid="key-draft-submit"
					disabled={!draft.canSubmit}
					loading={draft.working}
					onclick={() => actions.submitDraft()}>{draft.submit}</Button
				>
				<Button
					variant="secondary"
					shape="rounded"
					disabled={draft.working}
					onclick={() => actions.cancel()}>{draft.cancel}</Button
				>
			</div>
		</form>
	{/if}

	{#if view.review}
		{@const review = view.review}
		<div class="box" data-testid="key-review">
			{#each review.lines as line, index (index)}
				<p class={index === 0 ? 'headline' : 'line muted'}>{line}</p>
			{/each}
			{#if review.failure}
				<p class="line refusal" role="alert">{review.failure}</p>
			{/if}
			<div class="buttons">
				<Button
					variant="value"
					shape="rounded"
					testid="key-confirm"
					disabled={review.disabled}
					loading={review.signing}
					onclick={() => actions.confirm()}>{review.confirm}</Button
				>
				<Button
					variant="secondary"
					shape="rounded"
					disabled={review.signing}
					onclick={() => actions.cancel()}>{review.cancel}</Button
				>
			</div>
		</div>
	{/if}

	{#if view.door}
		<p class="line">
			<button type="button" class="link" onclick={() => actions.recheckDoor()}
				>{view.door.retry}</button
			>
		</p>
	{/if}

	{#if view.updateAll}
		<div class="box" data-testid="key-update-all">
			<p class="line muted">{view.updateAll.body}</p>
			<div class="buttons">
				<Button
					variant="value"
					shape="rounded"
					testid="key-update-next"
					disabled={view.updateAll.disabled}
					loading={view.updateAll.working}
					onclick={() => actions.updateNext()}>{view.updateAll.label}</Button
				>
			</div>
		</div>
	{/if}

	{#if view.networks}
		<section class="networks" aria-label={view.networks.title}>
			<h3 class="title">{view.networks.title}</h3>
			<ul>
				{#each view.networks.rows as row (row.chainId)}
					<li class="network" data-chain={row.chainId} data-tone={row.tone}>
						<span class="name">{row.name}</span>
						<span class="state">{row.status}</span>
						{#if row.update}
							<span class="update">
								<Button
									variant="value"
									shape="rounded"
									testid="key-update-{row.chainId}"
									disabled={row.disabled}
									loading={row.updating}
									onclick={() => actions.update(row.chainId)}>{view.networks.update}</Button
								>
							</span>
						{/if}
						{#if row.foundingSign}
							<span class="note">{row.foundingSign}</span>
						{/if}
						{#if row.failure}
							<span class="note refusal">{row.failure}</span>
						{/if}
					</li>
				{/each}
			</ul>
			{#if view.networks.unread}
				<p class="line muted">
					{view.networks.unread.text}
					<button type="button" class="link" onclick={() => actions.retry()}
						>{view.networks.unread.retry}</button
					>
				</p>
			{/if}
		</section>
	{/if}
</div>

<style>
	.change {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		padding-block: var(--space-md);
		font-family: var(--font-ui);
	}

	.line {
		margin: 0;
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		line-height: var(--leading-relaxed);
	}

	.muted {
		color: var(--color-fg-muted);
	}

	.done {
		color: var(--color-success-base);
	}

	.refusal {
		color: var(--color-error-base);
	}

	.headline {
		margin: 0;
		color: var(--color-fg-base);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		overflow-wrap: anywhere;
	}

	.actions,
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-md);
	}

	.box {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		margin: 0;
		padding: var(--space-xl);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-lg);
		background: var(--color-bg-sunken);
	}

	.title {
		margin: 0;
		color: var(--color-fg-base);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.subject {
		margin-inline-start: var(--space-sm);
		font-weight: var(--weight-regular);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.label {
		color: var(--color-fg-subtle);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	input,
	.choice {
		min-height: var(--size-control-md);
		padding-inline: var(--space-lg);
		border: none;
		border-radius: var(--radius-lg);
		background: var(--color-bg-raised);
		color: var(--color-fg-base);
		font-family: var(--font-ui);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
	}

	.link {
		padding: 0;
		margin-inline-start: var(--space-sm);
		border: none;
		background: none;
		color: var(--color-fg-base);
		font-family: var(--font-ui);
		font-size: inherit;
		text-decoration: underline;
		cursor: pointer;
	}

	.networks {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.network {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-sm) var(--space-lg);
		padding-block: var(--space-md);
		border-bottom: var(--border-hairline) solid var(--color-border-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.name {
		flex: 1;
		min-width: 8em;
		color: var(--color-fg-base);
	}

	.state {
		color: var(--color-fg-muted);
	}

	.network[data-tone='ok'] .state {
		color: var(--color-success-base);
	}

	.network[data-tone='needs'] .state {
		color: var(--color-warning-base);
	}

	.note {
		flex-basis: 100%;
		color: var(--color-fg-muted);
		line-height: var(--leading-relaxed);
	}
</style>
