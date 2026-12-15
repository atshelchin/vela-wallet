<!--
	@component
	The request and its settings. Every control is the core's: the value
	shown is the view model's, and each change is the same core event as
	ever. Empty, it is one action (the box, Inspect, Scan) and two quiet
	lines: where the data goes, where to find examples, and "Advanced
	settings", which opens by itself when one of them is set or wrong, so a
	setting in effect is never out of sight.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import RequestInput from './RequestInput.svelte';
	import WalletGuide from './WalletGuide.svelte';
	import { i18n } from './i18n/index.svelte.ts';
	import { CHAIN_NAMES } from './chains.ts';
	import { advancedSet } from './form-settings.ts';
	import { InspectEvent, type InspectShell, type InspectView } from '#lib/core/inspect.ts';

	let {
		inspect,
		view,
		onsubmit
	}: {
		inspect: InspectShell;
		view: InspectView;
		onsubmit: () => void;
	} = $props();
	const t = $derived(i18n.t);

	const set = $derived(
		[
			// The network by its name ("Ethereum"), not "链 1".
			view.chain ? (CHAIN_NAMES[view.chain] ?? t.form.set.chain(view.chain)) : '',
			view.at_block ? t.form.set.at : '',
			view.rpc ? t.form.set.rpc : '',
			view.compile_mode.kind === 'TrustChannel' ? t.form.set.trust : '',
			view.auditors ? t.form.set.auditors : '',
			view.app_data ? t.form.set.appData : ''
		].filter(Boolean)
	);

	let advanced = $state(false);
	/** The wallet copy guide, open or not (its line and its body). */
	let guide = $state(false);
	// Open when one of its own settings is set (a deep link) or wrong; a network alone (the picker
	// on the result says it) or a request that is not one never opens it.
	$effect(() => {
		if (advancedSet(view) || view.settings_error) advanced = true;
	});
	// `?settings=rpc` (the privacy page's "ask your own RPC node first"): open, at the RPC field.
	onMount(async () => {
		if (new URL(location.href).searchParams.get('settings') !== 'rpc') return;
		advanced = true;
		await tick();
		document.getElementById('s-rpc')?.focus();
	});
</script>

<form
	class="form"
	onsubmit={(e) => {
		e.preventDefault();
		if (view.can_inspect) onsubmit();
	}}
>
	<RequestInput
		value={view.input}
		oninput={(value) => inspect.dispatch(InspectEvent.inputChanged(value))}
		{onsubmit}
		onclear={() => inspect.dispatch(InspectEvent.clear())}
		disabled={!view.can_inspect}
		rows={10}
	/>

	{#if view.settings_error}
		<p class="error-text" role="alert" lang="en">{view.settings_error}</p>
	{/if}

	<div class="quiet">
		<!-- What is sent where: one line here, the whole account on /privacy. -->
		<p class="line" data-testid="privacy">
			<span
				><span class="lock"><Icon name="lock" size={13} /></span>{t.form.local} ·
				<a href={i18n.href(resolve('/privacy'))}>{t.privacy.title}</a></span
			>
		</p>
		<p class="line">
			<!-- How to get the request out of a wallet: this line's question, opened in place below. -->
			<!-- Each a unit of its own: on a phone the examples and the settings wrap together. -->
			<span><WalletGuide part="toggle" bind:open={guide} /></span>
			<span><a href={i18n.href(resolve('/cases'))}>{t.form.examplesLink}</a></span>
			<button
				type="button"
				class="link-btn"
				aria-expanded={advanced}
				aria-controls="settings"
				onclick={() => (advanced = !advanced)}
				>{t.form.advanced}<Icon name="chevron" size={13} /></button
			>
			{#if set.length}<span class="set">{set.join(' · ')}</span>{/if}
		</p>
	</div>

	<WalletGuide part="body" bind:open={guide} />

	<div id="settings" class="advanced" hidden={!advanced}>
		<div class="adv-body">
			<fieldset>
				<legend>{t.form.contractChecks}</legend>
				<div class="field">
					<label for="s-at">{t.form.at}</label>
					<!-- A transaction entered by its hash: its moment sets the state, not this field. -->
					<input
						id="s-at"
						class="input mono"
						spellcheck="false"
						placeholder={t.form.atPlaceholder}
						value={view.at_block}
						disabled={!!view.tx_input}
						aria-describedby={view.tx_input ? 's-at-why' : undefined}
						oninput={(e) => inspect.dispatch(InspectEvent.atBlockChanged(e.currentTarget.value))}
					/>
					{#if view.tx_input}<p id="s-at-why" class="hint" data-testid="at-by-moment">
							{t.form.atByMoment}
						</p>{/if}
				</div>
				<div class="field">
					<label for="s-rpc">{t.form.rpc}</label>
					<input
						id="s-rpc"
						class="input mono"
						type="url"
						spellcheck="false"
						placeholder="https://…"
						value={view.rpc}
						oninput={(e) => inspect.dispatch(InspectEvent.rpcChanged(e.currentTarget.value))}
					/>
				</div>
				<div class="field">
					<label for="s-compile">{t.form.verify}</label>
					<select
						id="s-compile"
						class="select"
						value={view.compile_mode.kind}
						onchange={(e) =>
							inspect.dispatch(
								InspectEvent.compileModeChanged({
									kind: e.currentTarget.value as 'Browser' | 'TrustChannel'
								})
							)}
					>
						<option value="Browser">{t.form.verifyBrowser}</option>
						<option value="TrustChannel">{t.form.verifyTrust}</option>
					</select>
				</div>
			</fieldset>

			<fieldset>
				<legend>{t.form.descriptors}</legend>
				<div class="field">
					<label for="s-auditors">{t.form.auditors}</label>
					<input
						id="s-auditors"
						class="input mono"
						spellcheck="false"
						placeholder="0x…, 0x…"
						aria-describedby="s-auditors-hint"
						value={view.auditors}
						oninput={(e) => inspect.dispatch(InspectEvent.auditorsChanged(e.currentTarget.value))}
					/>
					<p id="s-auditors-hint" class="hint">{t.form.auditorsHint}</p>
				</div>
			</fieldset>

			<fieldset>
				<legend>{t.form.appDataLegend}</legend>
				<div class="field">
					<label for="s-appdata">{t.form.appData}</label>
					<textarea
						id="s-appdata"
						class="textarea"
						spellcheck="false"
						rows="3"
						placeholder={'{"appCode":"…","metadata":{…},"version":"…"}'}
						aria-describedby="s-appdata-hint"
						value={view.app_data}
						oninput={(e) => inspect.dispatch(InspectEvent.appDataChanged(e.currentTarget.value))}
					></textarea>
					<p id="s-appdata-hint" class="hint">{t.form.appDataHint}</p>
				</div>
			</fieldset>
		</div>
	</div>
</form>

<style>
	.form {
		display: grid;
		gap: var(--space-4);
		min-width: 0;
	}
	.hint {
		overflow-wrap: anywhere;
	}
	.quiet {
		display: grid;
		gap: var(--space-2);
		font-size: var(--text-sm);
		color: var(--ink-3);
		line-height: 1.45;
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.75rem;
		margin: 0;
	}
	.line > span:first-child {
		margin-right: auto;
	}
	.lock {
		display: inline-block;
		margin-right: 0.35rem;
		vertical-align: -0.1rem;
	}
	.line a {
		color: var(--ink-2);
		text-underline-offset: 0.2em;
	}
	.line a:hover {
		color: var(--accent);
	}
	.link-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.link-btn:hover {
		color: var(--accent);
	}
	.link-btn :global(.icon) {
		transition: transform var(--dur) var(--ease);
	}
	.link-btn[aria-expanded='true'] :global(.icon) {
		transform: rotate(180deg);
	}
	.set {
		flex-basis: 100%;
		text-align: right;
		overflow-wrap: anywhere;
	}
	.advanced {
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	.advanced[hidden] {
		display: none;
	}
	.adv-body {
		display: grid;
		gap: var(--space-5);
		padding: var(--space-2) var(--space-4) var(--space-5);
	}
	fieldset {
		display: grid;
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}
	/* Not upper-cased: a legend names things whose case is theirs ("CoW", "app data", "ERC-7730"). */
	legend {
		padding: var(--space-3) 0 var(--space-2);
		font-size: var(--text-xs);
		font-weight: 650;
		letter-spacing: 0.02em;
		color: var(--ink-3);
	}
	.error-text {
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line-strong);
		border-left: 3px solid var(--ink);
		border-radius: var(--radius);
		background: var(--surface);
		font-weight: 560;
		font-size: var(--text-sm);
	}
</style>
