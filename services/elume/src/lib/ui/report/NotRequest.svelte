<!--
	@component
	Input that is not a request, met as what it is (D3, round u23), read before the core is asked:
	an address, a private-key-shaped hex (never sent anywhere), hex cut short, or plain text (offered
	as a message to sign, by a signer the reader gives). What Elume reads, and one next step.
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import { personalSign, type InputKind } from '../input-kind.ts';

	let {
		what,
		onrequest,
		onexample
	}: {
		what: Exclude<InputKind, { kind: 'signIn' }>;
		/** Reads this instead (a message wrapped as `personal_sign`, a hash with its 0x). */
		onrequest: (request: string) => void;
		/** Loads an example request. */
		onexample?: () => void;
	} = $props();
	const m = $derived(simpleOf(i18n.code).failure.notRequest);
	const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
	// The one address the text names, if just one: the account it is likely for (the reader can change it).
	let signer = $state('');
	let named = $state(false);
	$effect.pre(() => {
		if (what.kind === 'text' && what.names.length === 1 && !signer) {
			signer = what.names[0];
			named = true;
		}
	});
	const valid = $derived(ADDRESS.test(signer.trim()));
	const head = $derived(what.kind === 'text' ? m.text : m[what.kind]);

	function asMessage(e: SubmitEvent) {
		e.preventDefault();
		if (what.kind !== 'text' || !valid) return;
		onrequest(personalSign(what.text, signer.trim()));
	}
</script>

<section class="error" role="alert" data-testid="not-request" data-kind={what.kind}>
	<h2>{head.title}</h2>
	<p>{head.body}</p>
	{#if what.kind === 'key'}
		<p class="actions">
			<!-- Only by the reader's choice: then it is sent, as a hash, to find the transaction. -->
			<button
				type="button"
				class="btn"
				data-testid="not-request-lookup"
				onclick={() => what.kind === 'key' && onrequest(`0x${what.hex}`)}>{m.key.lookup}</button
			>
		</p>
	{/if}
	{#if what.kind === 'text'}
		<form class="wrap" onsubmit={asMessage}>
			<label
				><span>{m.text.signer}</span><input
					bind:value={signer}
					oninput={() => (named = false)}
					spellcheck="false"
					autocomplete="off"
					placeholder="0x…"
					data-testid="not-request-signer"
					aria-invalid={signer !== '' && !valid}
				/></label
			>
			{#if named}<p class="hint">{m.text.signerNamed}</p>{/if}
			<button type="submit" class="btn primary" disabled={!valid} data-testid="not-request-message"
				>{m.text.inspect}</button
			>
		</form>
	{/if}
	<p class="reads">{m.reads}</p>
	{#if onexample}<button type="button" class="example" onclick={onexample}
			>{simpleOf(i18n.code).failure.example}</button
		>{/if}
	{#if what.kind === 'text'}<p class="dev">{m.text.developers}</p>{/if}
</section>

<style>
	.error {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-5);
		border: 1px solid var(--line-strong);
		border-left: 3px solid var(--ink);
		border-radius: var(--radius);
		background: var(--surface);
	}
	h2 {
		margin: 0;
		font-size: var(--text-lg);
		font-weight: 650;
		line-height: 1.3;
	}
	p {
		margin: 0;
		line-height: 1.5;
	}
	.reads,
	.dev,
	.hint {
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.wrap {
		display: grid;
		gap: var(--space-2);
	}
	label {
		display: grid;
		gap: var(--space-1);
		font-size: var(--text-sm);
	}
	input {
		padding: 0.5rem 0.6rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: var(--bg);
		color: var(--ink);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}
	.wrap .btn {
		justify-self: start;
	}
	.example {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: var(--text-sm);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
</style>
