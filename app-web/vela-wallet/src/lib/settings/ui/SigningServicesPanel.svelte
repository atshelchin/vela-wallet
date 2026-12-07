<script lang="ts">
	/**
	 * Spec 111 B18 — Settings → Service endpoints → Signing, and Elume.
	 *
	 * - **SignThis endpoints**: Vela's own (always first) and the person's
	 *   own deployments, one of them the default. Each row says whether it
	 *   was verified (a pinned release, by its hash — the person's own too;
	 *   a page that is not one is refused and never opened) and whether it
	 *   can sign for the current wallet (an endpoint signs only for an rpId
	 *   its host is under). The rules are the core's (`signthis::endpoints`).
	 * - **Confirm in** (the extension only): the current wallet confirms in
	 *   the extension's own screen, or in SignThis. On the web there is no
	 *   choice: the web confirms only in SignThis.
	 * - **The SignThis extension** for a `getvela.app` wallet, when it is
	 *   installed at a version Vela accepts (spec 110 D13).
	 * - **Elume**: the explanation service — its address (the person's own
	 *   deployment works too, https only), and the wallet's account there.
	 */
	import { untrack } from 'svelte';
	import type { SigningVenue } from '#lib/core/generated/SigningVenue.ts';
	import { fill } from '#lib/wallet/messages.ts';
	import ElumeAccount from '#lib/elume/ElumeAccount.svelte';
	import type { ElumeMessages } from '#lib/elume/messages.ts';
	import { elumeSite, elumeSiteSetting } from '#lib/elume/link.svelte.ts';
	import {
		checkAllEndpoints,
		checks,
		signThisEndpointStore
	} from '#lib/signing/signthis-endpoints.svelte.ts';
	import type { SignThisSettingsWords } from '../messages';
	import SectionLabel from './SectionLabel.svelte';
	import SegmentedControl from './SegmentedControl.svelte';
	import SwitchRow from './SwitchRow.svelte';

	interface Props {
		words: SignThisSettingsWords;
		elumeWords?: ElumeMessages;
		/** The current wallet: its address, its passkeys' domain, where it confirms. */
		account: { address: string; domain: string; venue: SigningVenue } | null;
		/** Vela's Chrome extension (its own confirm may be chosen) or the web wallet. */
		surface: 'web' | 'extension';
		/** SignThis's extension is installed at a version Vela accepts. */
		signThisExtension: boolean;
		/** Choose where the current wallet confirms (the core rules on it). */
		onvenue: (venue: SigningVenue) => void;
	}

	let { words, elumeWords, account, surface, signThisExtension, onvenue }: Props = $props();

	$effect(() => {
		void signThisEndpointStore.version;
		untrack(() => checkAllEndpoints());
	});

	const rows = $derived(signThisEndpointStore.rows(account?.domain ?? 'getvela.app'));

	let draft = $state('');
	let refusal = $state<string | null>(null);

	function add(): void {
		const refused = signThisEndpointStore.add(draft);
		if (refused === null) {
			draft = '';
			refusal = null;
			return;
		}
		refusal =
			refused.error === 'duplicate'
				? words.addDuplicate
				: refused.error === 'full'
					? words.addFull
					: words.addInvalid;
	}

	function status(origin: string): { text: string; tone: 'ok' | 'checking' | 'error' } {
		const check = checks.byOrigin[origin];
		if (check === undefined || check === 'checking')
			return { text: words.checking, tone: 'checking' };
		if (check.state === 'verified') {
			return { text: fill(words.verified, { version: check.version.slice(0, 8) }), tone: 'ok' };
		}
		if (check.state === 'not_release') return { text: words.notRelease, tone: 'error' };
		return { text: words.unreachable, tone: 'error' };
	}

	const confirmsInVela = $derived(account?.venue.type === 'in_vela');
	const usesExtension = $derived(
		account?.venue.type === 'signthis' && account.venue.channel === 'extension'
	);

	let elumeDraft = $state<string | null>(null);
	let elumeRefused = $state(false);
	const elumeShown = $derived.by(() => {
		void elumeSiteSetting.version;
		return elumeSiteSetting.raw() ?? '';
	});

	function saveElume(): void {
		const typed = elumeDraft ?? elumeShown;
		elumeRefused = !elumeSiteSetting.set(typed);
		if (!elumeRefused) elumeDraft = null;
	}
</script>

<SectionLabel label={words.title} />
<section class="group" data-testid="settings-signthis" aria-label={words.endpointsTitle}>
	<p class="hint">{words.endpointsHint}</p>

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
			<p class="hint">
				{confirmsInVela ? words.confirmInVelaBody : words.confirmInSignThisBody}
			</p>
		</div>
	{/if}

	{#if account !== null && account.domain === 'getvela.app' && !confirmsInVela && (signThisExtension || usesExtension)}
		<SwitchRow
			row={{
				id: 'signthis-extension',
				title: words.useExtension,
				subtitle: '',
				on: usesExtension
			}}
			divider={false}
			onchange={(on) => onvenue({ type: 'signthis', channel: on ? 'extension' : 'web' })}
		/>
	{/if}

	<p class="label">{words.endpointsTitle}</p>
	<ul class="endpoints" data-testid="signthis-endpoints">
		{#each rows as row (row.origin)}
			{@const line = status(row.origin)}
			<li class="endpoint" data-testid="signthis-endpoint" data-origin={row.origin}>
				<div class="head">
					<span class="host">{row.host}</span>
					{#if row.official}<span class="badge">{words.official}</span>{/if}
					{#if row.default}<span class="badge" data-testid="signthis-default">{words.default}</span
						>{/if}
				</div>
				<p class="status {line.tone}" data-testid="signthis-endpoint-status">{line.text}</p>
				{#if account !== null}
					<p
						class="compat"
						class:no={!row.compatible}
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
							onclick={() => signThisEndpointStore.remove(row.origin)}>{words.remove}</button
						>
					{/if}
				</div>
			</li>
		{/each}
	</ul>

	<label class="field">
		<span class="label">{words.addLabel}</span>
		<span class="row">
			<input
				type="url"
				inputmode="url"
				autocapitalize="off"
				autocomplete="off"
				spellcheck="false"
				placeholder="https://"
				data-testid="signthis-endpoint-input"
				bind:value={draft}
				onkeydown={(event) => {
					if (event.key === 'Enter') add();
				}}
			/>
			<button type="button" class="add" data-testid="signthis-endpoint-add" onclick={add}
				>{words.addSave}</button
			>
		</span>
	</label>
	{#if refusal !== null}
		<p class="error" role="alert" data-testid="signthis-endpoint-refusal">{refusal}</p>
	{/if}
</section>

<SectionLabel label={words.elumeTitle} />
<section class="group" data-testid="settings-elume-endpoint" aria-label={words.elumeTitle}>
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
				value={elumeDraft ?? elumeShown}
				oninput={(event) => (elumeDraft = (event.currentTarget as HTMLInputElement).value)}
				onkeydown={(event) => {
					if (event.key === 'Enter') saveElume();
				}}
			/>
			<button type="button" class="add" data-testid="elume-site-save" onclick={saveElume}
				>{words.elumeSave}</button
			>
		</span>
	</label>
	{#if elumeRefused}
		<p class="error" role="alert">{words.elumeInvalid}</p>
	{/if}
	<p class="hint">{words.elumeHint}</p>
	{#if account !== null && elumeWords !== undefined}
		<ElumeAccount address={account.address} m={elumeWords} />
	{/if}
</section>

<style>
	.group {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		margin-bottom: var(--space-xl);
	}

	.hint {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		line-height: var(--leading-normal);
	}

	.label {
		margin: 0;
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.confirm-in {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
	}

	.endpoints {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.endpoint {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		padding: var(--space-md) var(--space-lg);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-md);
	}

	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-sm);
	}

	.host {
		color: var(--color-fg-base);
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

	.status,
	.compat {
		margin: 0;
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}

	.status.ok {
		color: var(--color-fg-base);
	}

	.status.error,
	.compat.no,
	.error {
		color: var(--color-error-base);
	}

	.error {
		margin: 0;
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
	}

	.actions {
		display: flex;
		gap: var(--space-lg);
	}

	.link {
		padding: 0;
		border: none;
		background: none;
		color: var(--color-fg-base);
		font: inherit;
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		text-decoration: underline;
		cursor: pointer;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.row {
		display: flex;
		gap: var(--space-sm);
	}

	.row input {
		flex: 1;
		min-width: 0;
		padding: var(--space-sm) var(--space-md);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-sm);
		background: var(--color-bg-base);
		color: var(--color-fg-base);
		font-family: var(--font-mono);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.add {
		padding: var(--space-sm) var(--space-lg);
		border: none;
		border-radius: var(--radius-sm);
		background: var(--color-fg-base);
		color: var(--color-fg-inverse);
		font: inherit;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		cursor: pointer;
	}
</style>
