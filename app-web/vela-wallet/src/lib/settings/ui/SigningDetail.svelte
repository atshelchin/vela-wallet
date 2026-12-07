<script lang="ts">
	/**
	 * Spec 111 B18 — Service endpoints → Signing.
	 *
	 * - One line: transactions and messages are confirmed in SignThis, whose
	 *   code is checked before every signature.
	 * - **Confirm in** (Vela's extension only, above the list): this wallet
	 *   confirms in the extension's own screen, or in SignThis. The web has no
	 *   choice: it confirms only in SignThis.
	 * - **The SignThis endpoints**, compact: the domain, Official / Default,
	 *   and a small mark of its check (a pinned release, by its hash — the
	 *   person's own too; a page that is not one is refused, never opened).
	 *   A row opens to its version, whether it can sign for this wallet (its
	 *   host must be under the wallet's domain), and Make default / Remove
	 *   (Vela's own cannot be removed). The rules are the core's
	 *   (`signthis::endpoints`).
	 * - **Add SignThis** opens the address field only when tapped.
	 */
	import { untrack } from 'svelte';
	import type { SigningVenue } from '#lib/core/generated/SigningVenue.ts';
	import { fill } from '#lib/wallet/messages.ts';
	import {
		checkAllEndpoints,
		checks,
		signThisEndpointStore
	} from '#lib/signing/signthis-endpoints.svelte.ts';
	import type { SignThisSettingsWords } from '../messages';
	import Callout from './Callout.svelte';
	import SegmentedControl from './SegmentedControl.svelte';
	import SwitchRow from './SwitchRow.svelte';

	interface Props {
		words: SignThisSettingsWords;
		/** The current wallet: its passkeys' domain and where it confirms. */
		account: { domain: string; venue: SigningVenue } | null;
		/** Vela's Chrome extension (its own confirm may be chosen) or the web wallet. */
		surface: 'web' | 'extension';
		/** SignThis's extension is installed at a version Vela accepts. */
		signThisExtension: boolean;
		/** Choose where the current wallet confirms (the core rules on it). */
		onvenue: (venue: SigningVenue) => void;
	}

	let { words, account, surface, signThisExtension, onvenue }: Props = $props();

	$effect(() => {
		void signThisEndpointStore.version;
		untrack(() => checkAllEndpoints());
	});

	const rows = $derived(signThisEndpointStore.rows(account?.domain ?? 'getvela.app'));
	const confirmsInVela = $derived(account?.venue.type === 'in_vela');
	const usesExtension = $derived(
		account?.venue.type === 'signthis' && account.venue.channel === 'extension'
	);
	const noneCompatible = $derived(
		account !== null && !confirmsInVela && !rows.some((row) => row.compatible)
	);

	let opened = $state<string | null>(null);
	let adding = $state(false);
	let draft = $state('');
	let refusal = $state<string | null>(null);

	function add(): void {
		const refused = signThisEndpointStore.add(draft);
		if (refused === null) {
			draft = '';
			refusal = null;
			adding = false;
			return;
		}
		refusal =
			refused.error === 'duplicate'
				? words.addDuplicate
				: refused.error === 'full'
					? words.addFull
					: words.addInvalid;
	}

	/** The row's small mark, and the sentence its open row says. */
	function check(origin: string): {
		mark: string;
		line: string;
		tone: 'ok' | 'checking' | 'error';
	} {
		const state = checks.byOrigin[origin];
		if (state === undefined || state === 'checking') {
			return { mark: words.checking, line: words.checking, tone: 'checking' };
		}
		if (state.state === 'verified') {
			return {
				mark: words.verifiedMark,
				line: fill(words.verified, { version: state.version.slice(0, 8) }),
				tone: 'ok'
			};
		}
		if (state.state === 'not_release') {
			return { mark: words.notReleaseMark, line: words.notRelease, tone: 'error' };
		}
		return { mark: words.unreachableMark, line: words.unreachable, tone: 'error' };
	}
</script>

<section class="signing" data-testid="settings-signthis" aria-label={words.title}>
	<p class="lead">{words.endpointsHint}</p>

	{#if surface === 'extension' && account !== null}
		<!-- The extension only: where THIS wallet confirms. -->
		<div class="confirm-in" data-testid="settings-confirm-in">
			<SegmentedControl
				model={{
					label: words.confirmIn,
					segments: [
						{ id: 'in_vela', label: words.confirmInVela },
						{ id: 'signthis', label: words.confirmInSignThis }
					],
					selected: confirmsInVela ? 'in_vela' : 'signthis'
				}}
				onselect={(id) =>
					onvenue(id === 'in_vela' ? { type: 'in_vela' } : { type: 'signthis', channel: 'web' })}
			/>
		</div>
	{/if}

	{#if noneCompatible && account !== null}
		<div data-testid="signthis-no-endpoint">
			<Callout
				callout={{ tone: 'warning', text: fill(words.noEndpoint, { domain: account.domain }) }}
			/>
		</div>
	{/if}

	{#if account !== null && account.domain === 'getvela.app' && !confirmsInVela && (signThisExtension || usesExtension)}
		<SwitchRow
			row={{ id: 'signthis-extension', title: words.useExtension, subtitle: '', on: usesExtension }}
			divider={false}
			onchange={(on) => onvenue({ type: 'signthis', channel: on ? 'extension' : 'web' })}
		/>
	{/if}

	<ul class="endpoints" data-testid="signthis-endpoints" aria-label={words.endpointsTitle}>
		{#each rows as row (row.origin)}
			{@const state = check(row.origin)}
			{@const open = opened === row.origin}
			<li
				class="endpoint"
				class:muted={account !== null && !row.compatible}
				data-testid="signthis-endpoint"
				data-origin={row.origin}
			>
				<button
					type="button"
					class="head"
					aria-expanded={open}
					onclick={() => (opened = open ? null : row.origin)}
				>
					<span class="host">{row.host}</span>
					{#if row.official}<span class="badge">{words.official}</span>{/if}
					{#if row.default}<span class="badge" data-testid="signthis-default">{words.default}</span
						>{/if}
					<span class="mark {state.tone}" data-testid="signthis-endpoint-mark">{state.mark}</span>
				</button>
				{#if open}
					<div class="detail">
						<p class="line {state.tone}" data-testid="signthis-endpoint-status">{state.line}</p>
						{#if account !== null}
							<p
								class="line"
								class:error={!row.compatible}
								data-testid="signthis-endpoint-compat"
								data-compatible={row.compatible}
							>
								{row.in_use
									? words.inUse
									: row.compatible
										? words.compatible
										: fill(words.incompatible, { domain: account.domain })}
							</p>
						{/if}
						<div class="actions">
							{#if !row.default}
								<button
									type="button"
									class="link"
									data-testid="signthis-endpoint-default"
									onclick={() => signThisEndpointStore.setDefault(row.origin)}
									>{words.setDefault}</button
								>
							{/if}
							{#if !row.official}
								<button
									type="button"
									class="link"
									data-testid="signthis-endpoint-remove"
									onclick={() => {
										opened = null;
										signThisEndpointStore.remove(row.origin);
									}}>{words.remove}</button
								>
							{/if}
						</div>
					</div>
				{/if}
			</li>
		{/each}
	</ul>

	{#if adding}
		<div class="add">
			<input
				type="url"
				inputmode="url"
				autocapitalize="off"
				autocomplete="off"
				spellcheck="false"
				placeholder="https://"
				aria-label={words.addLabel}
				data-testid="signthis-endpoint-input"
				bind:value={draft}
				onkeydown={(event) => {
					if (event.key === 'Enter') add();
				}}
			/>
			<button type="button" class="save" data-testid="signthis-endpoint-add" onclick={add}
				>{words.addSave}</button
			>
		</div>
		{#if refusal !== null}
			<p class="error" role="alert" data-testid="signthis-endpoint-refusal">{refusal}</p>
		{/if}
	{:else}
		<button
			type="button"
			class="link start"
			data-testid="signthis-endpoint-open"
			onclick={() => {
				adding = true;
				refusal = null;
			}}>{words.addLabel}</button
		>
	{/if}
</section>

<style>
	.signing {
		display: flex;
		flex-direction: column;
		gap: var(--space-2xl);
	}

	.lead {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		line-height: var(--leading-normal);
	}

	.endpoints {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.endpoint {
		border-bottom: var(--border-hairline) solid var(--color-border-base);
	}

	.endpoint.muted .host {
		color: var(--color-fg-muted);
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-sm);
		width: 100%;
		min-height: var(--size-control-lg);
		padding-block: var(--space-lg);
		padding-inline: 0;
		border: none;
		background: none;
		font-family: var(--font-ui);
		color: var(--color-fg-base);
		text-align: start;
		cursor: pointer;
	}

	.host {
		font-family: var(--font-mono);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		overflow-wrap: anywhere;
	}

	.badge {
		padding: 0 var(--space-sm);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-full);
		color: var(--color-fg-muted);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
	}

	.mark {
		margin-inline-start: auto;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
	}

	.mark.error,
	.line.error,
	.error {
		color: var(--color-error-base);
	}

	.detail {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		padding-block-end: var(--space-lg);
	}

	.line {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.actions {
		display: flex;
		gap: var(--space-xl);
		padding-block-start: var(--space-xs);
	}

	.link {
		padding: 0;
		border: none;
		background: none;
		font-family: var(--font-ui);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-base);
		text-decoration: underline;
		text-underline-offset: var(--space-xs);
		cursor: pointer;
	}

	.start {
		align-self: flex-start;
	}

	.add {
		display: flex;
		gap: var(--space-sm);
	}

	.add input {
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
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}
</style>
