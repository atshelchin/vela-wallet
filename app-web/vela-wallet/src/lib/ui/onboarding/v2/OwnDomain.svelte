<script lang="ts">
	/**
	 * Spec 111 B18: in Vela's Chrome extension, the domain a wallet's passkeys
	 * belong to — `getvela.app` unless the person sets a domain they control.
	 * Said plainly: a passkey belongs to its domain for good, and whoever
	 * controls the domain can ask it to sign. The rule on what a domain is
	 * is the core's (`rpIdDomain`); the machine takes it only before the
	 * first key (`can_choose_rp_id`).
	 */
	import { loadCore } from '#lib/core/client.ts';
	import { rpIdDomain } from '#lib/core/kernels.ts';

	interface Props {
		/** The domain chosen (`null`: `getvela.app`). */
		value: string | null;
		/** May it still be changed (no key yet, nothing in flight)? */
		canChoose: boolean;
		strings: (key: string, params?: Record<string, string | number>) => string;
		onChoose: (rpId: string | null) => void;
	}

	let { value, canChoose, strings, onChoose }: Props = $props();

	let open = $state(false);
	let draft = $state('');
	let invalid = $state(false);

	async function save(): Promise<void> {
		// The welcome may be up before the core is: the rule is the core's.
		await loadCore();
		const rule = rpIdDomain(draft);
		if (!('ok' in rule)) {
			invalid = true;
			return;
		}
		invalid = false;
		open = false;
		onChoose(rule.ok === 'getvela.app' ? null : rule.ok);
	}
</script>

<div class="own" data-testid="own-domain">
	<div class="head">
		<span class="title">{strings('onboarding.create.ownDomainTitle')}</span>
		<span class="value" data-testid="own-domain-value"
			>{value ?? strings('onboarding.create.ownDomainDefault')}</span
		>
	</div>
	{#if value !== null}
		<p class="body">{strings('onboarding.create.ownDomainBody')}</p>
		<p class="body">{strings('onboarding.create.ownDomainWhere', { domain: value })}</p>
	{/if}
	{#if canChoose}
		{#if open}
			<p class="body">{strings('onboarding.create.ownDomainBody')}</p>
			<label class="field">
				<span class="label">{strings('onboarding.create.ownDomainLabel')}</span>
				<input
					type="text"
					inputmode="url"
					autocapitalize="off"
					autocomplete="off"
					spellcheck="false"
					placeholder="example.com"
					data-testid="own-domain-input"
					bind:value={draft}
					onkeydown={(event) => {
						if (event.key === 'Enter') void save();
					}}
				/>
			</label>
			{#if invalid}
				<p class="error" role="alert">{strings('onboarding.create.ownDomainInvalid')}</p>
			{/if}
			<div class="actions">
				<button
					type="button"
					class="action"
					data-testid="own-domain-save"
					onclick={() => void save()}>{strings('onboarding.create.ownDomainSave')}</button
				>
			</div>
		{:else if value !== null}
			<button type="button" class="link" onclick={() => onChoose(null)}
				>{strings('onboarding.create.ownDomainReset')}</button
			>
		{:else}
			<button
				type="button"
				class="link"
				data-testid="own-domain-open"
				onclick={() => {
					open = true;
					draft = '';
					invalid = false;
				}}>{strings('onboarding.create.ownDomainUse')}</button
			>
		{/if}
	{/if}
</div>

<style>
	.own {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		padding: var(--space-md) var(--space-lg);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-md);
		background: var(--color-bg-sunken);
	}

	.head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-md);
		align-items: baseline;
	}

	.title {
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.value {
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		overflow-wrap: anywhere;
	}

	.body {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		line-height: var(--leading-normal);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.label {
		color: var(--color-fg-base);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
	}

	.field input {
		padding: var(--space-sm) var(--space-md);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-sm);
		background: var(--color-bg-base);
		color: var(--color-fg-base);
		font-family: var(--font-mono);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.error {
		margin: 0;
		color: var(--color-error-base);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
	}

	.actions {
		display: flex;
		justify-content: flex-end;
	}

	.action,
	.link {
		padding: 0;
		border: none;
		background: none;
		color: var(--color-fg-base);
		font: inherit;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		text-decoration: underline;
		cursor: pointer;
		align-self: flex-start;
	}
</style>
