<!--
	@component
	"How do I copy the request from my wallet?": one quiet line under the paste box that opens in
	place (no popup, no navigation). Inside, a wallet picker; for the wallet picked, at most four
	numbered steps for a transaction and for a signature, the wallets' own labels verbatim, and one
	line on what that wallet's copy leaves out. "Another wallet" gives the console fallback with
	its caveats. No screenshots, no logos: nothing is fetched.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import { SPACE } from './sep.ts';
	import CopyButton from './CopyButton.svelte';
	import { i18n } from './i18n/index.svelte.ts';
	import { WALLET_IDS, type WalletId } from './wallet-guide.ts';

	const t = $derived(i18n.t);
	/** The console line that logs what a site asks the injected wallet (code, never translated). */
	const SNIPPET =
		'const p=window.ethereum,o=p.request.bind(p);p.request=a=>{console.log(JSON.stringify(a));return o(a)}';

	let {
		open = $bindable(false),
		part = 'all'
	}: {
		/** Open or not (bound: the line that opens it and its body may sit apart on one form). */
		open?: boolean;
		/** The line that opens it, its body, or both (the default). */
		part?: 'toggle' | 'body' | 'all';
	} = $props();
	let picked = $state<WalletId | 'other'>('metamask');
	/** The body's id, shared by the line that controls it (one guide per page). */
	const id = 'wallet-guide';
	const wallet = $derived(picked === 'other' ? null : t.form.guide.wallets[picked]);
</script>

{#if part !== 'body'}
	<button
		type="button"
		class="link-btn"
		aria-expanded={open}
		aria-controls="{id}-guide"
		data-testid="wallet-guide-toggle"
		onclick={() => (open = !open)}>{t.form.guide.ask}<Icon name="chevron" size={13} /></button
	>
{/if}
{#if part !== 'toggle'}
	<div id="{id}-guide" class="body" hidden={!open} data-testid="wallet-guide-body">
		<div class="pick" role="group" aria-label={t.form.guide.pick}>
			{#each WALLET_IDS as w (w)}
				<button
					type="button"
					class="chip"
					aria-pressed={picked === w}
					data-wallet={w}
					onclick={() => (picked = w)}>{t.form.guide.wallets[w].name}</button
				>
			{/each}
			<button
				type="button"
				class="chip"
				aria-pressed={picked === 'other'}
				data-wallet="other"
				onclick={() => (picked = 'other')}>{t.form.guide.other.name}</button
			>
		</div>
		{#if wallet}
			<div class="cols" data-testid="wallet-guide-steps">
				<section>
					<h3>{t.form.guide.transaction}</h3>
					<ol>
						{#each wallet.tx as step, i (i)}<li>{step}</li>{/each}
					</ol>
				</section>
				<section>
					<h3>{t.form.guide.signature}</h3>
					<ol>
						{#each wallet.sig as step, i (i)}<li>{step}</li>{/each}
					</ol>
				</section>
			</div>
			<p class="missing" data-testid="wallet-guide-missing">
				<strong>{t.form.guide.missing}</strong>{SPACE}{wallet.missing}
			</p>
		{:else}
			<ol data-testid="wallet-guide-steps">
				{#each t.form.guide.other.steps as step, i (i)}<li>
						{step}{#if i === 1}<span class="snippet"
								><code lang="en">{SNIPPET}</code><CopyButton value={SNIPPET} /></span
							>{/if}
					</li>{/each}
			</ol>
			<ul class="caveats">
				{#each t.form.guide.other.caveats as c, i (i)}<li>{c}</li>{/each}
			</ul>
			<p class="missing">{t.form.guide.other.network}</p>
		{/if}
		<button
			type="button"
			class="link-btn hide"
			aria-controls="{id}-guide"
			aria-expanded={open}
			onclick={() => (open = false)}>{t.form.guide.hide}</button
		>
	</div>
{/if}

<style>
	.link-btn {
		display: inline-flex;
		align-items: center;
		justify-self: start;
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
	.body {
		display: grid;
		font-size: var(--text-sm);
		line-height: 1.5;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		color: var(--ink-2);
	}
	.body[hidden] {
		display: none;
	}
	.pick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.chip {
		padding: 0.1rem 0.55rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: none;
		color: var(--ink-2);
		font: inherit;
		cursor: pointer;
	}
	.chip[aria-pressed='true'] {
		border-color: var(--ink-2);
		color: var(--ink);
		font-weight: 600;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: var(--space-3) var(--space-5);
	}
	h3 {
		margin: 0 0 0.25rem;
		font-size: var(--text-sm);
		font-weight: 650;
		color: var(--ink);
	}
	ol,
	ul {
		display: grid;
		gap: 0.25rem;
		margin: 0;
		padding-left: 1.25rem;
	}
	li {
		overflow-wrap: anywhere;
	}
	.snippet {
		display: flex;
		align-items: flex-start;
		gap: 0.35rem;
		margin-top: 0.25rem;
	}
	.snippet code {
		flex: 1;
		padding: 0.25rem 0.4rem;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
	}
	.missing {
		margin: 0;
	}
	.missing strong {
		color: var(--ink);
		font-weight: 600;
	}
	.hide {
		font-size: var(--text-xs);
	}
</style>
