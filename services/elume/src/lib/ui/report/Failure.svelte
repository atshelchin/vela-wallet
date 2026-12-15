<!--
	@component
	Why a request could not be read, in the interface's language, by the
	core's error title; in Pro the core's own words under it. Call data
	alone gets an inline "sent to" field that wraps it into a transaction
	object and reads that. A title this interface does not know shows as
	the core wrote it.
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import type { Mode } from './mode.svelte.ts';
	import { idPrefix } from './ids.ts';
	import Msg from '../msg/Msg.svelte';
	import { msgOf } from '../msg/types.ts';

	const P = idPrefix();

	let {
		error,
		input,
		mode,
		onrequest,
		onexample
	}: {
		error: {
			title: string;
			detail: string;
			/** Call data alone: the selector's known reading, when the core has one. */
			calldata?: {
				signature: string;
				standing: unknown;
				rows: { depth: number; name: string; ty: string; value: string }[];
			} | null;
			/** The detail as a core message (a batch's rule, an object's fields): worded here. */
			msg?: unknown;
		};
		/** The request as pasted. */
		input: string;
		mode: Mode;
		/** Reads another request (call data wrapped into a transaction). */
		onrequest?: (request: string) => void;
		/** Loads an example request (input that is not a request at all). */
		onexample?: () => void;
	} = $props();
	/** Call data alone: its first four bytes, the function number (read from the input as pasted). */
	const selector = $derived(/^"?(0x[0-9a-fA-F]{8})/.exec(input.trim())?.[1] ?? null);
	const m = $derived(simpleOf(i18n.code).failure);
	const known = $derived(m.known[error.title]);
	/** The detail as the core's message, worded in this interface's language. */
	const said = $derived(msgOf(error));
	const calldata = $derived(error.title === 'Calldata only');
	let to = $state('');
	let from = $state('');
	const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
	const valid = $derived(
		ADDRESS.test(to.trim()) && (from.trim() === '' || ADDRESS.test(from.trim()))
	);

	function wrap(e: SubmitEvent) {
		e.preventDefault();
		if (!valid) return;
		const data = input.trim().replace(/^"|"$/g, '');
		const tx: Record<string, string> = {
			...(from.trim() ? { from: from.trim() } : {}),
			to: to.trim(),
			data
		};
		onrequest?.(JSON.stringify(tx, null, 2));
	}
</script>

<section
	class="error"
	role="alert"
	aria-labelledby="{P}error-title"
	data-testid="failure"
	data-title={error.title}
>
	{#if known}
		<h2 id="{P}error-title">{known.title}</h2>
		{#if said}<p data-testid="failure-msg">
				<Msg msg={said} code={i18n.code} intl={i18n.locale.intl} />
			</p>
		{:else}<p>{known.body}</p>{/if}
	{:else}
		<h2 id="{P}error-title" lang="en">{error.title}</h2>
		<p lang="en">{error.detail}</p>
	{/if}

	{#if calldata && selector}<p>{m.selector(selector)}</p>{/if}
	{#if calldata && error.calldata}
		{@const st = (error.calldata.standing as { kind?: string } | null)?.kind ?? ''}
		<div class="decoded" data-testid="calldata-decoded">
			<p>
				{m.decoded(
					error.calldata.signature,
					m.standing[st as keyof typeof m.standing] ?? m.standing.Database
				)}
			</p>
			{#if error.calldata.rows.length}
				<dl>
					{#each error.calldata.rows as r, i (i)}<div style:padding-left="{r.depth}rem">
							<dt>
								{#if r.name}<span lang="en">{r.name}</span>{:else}{m.arg(i + 1)}{/if}
								<span class="ty" lang="en">{r.ty}</span>
							</dt>
							<dd lang="en">{r.value}</dd>
						</div>{/each}
				</dl>
			{/if}
		</div>
	{/if}
	{#if onexample && (error.title === 'Not valid JSON' || error.title === 'Not a request')}
		<button type="button" class="example" data-testid="failure-example" onclick={onexample}
			>{m.example}</button
		>
	{/if}

	{#if calldata && onrequest}
		<form class="wrap" onsubmit={wrap}>
			<label
				><span>{m.to}</span><input
					bind:value={to}
					spellcheck="false"
					autocomplete="off"
					placeholder="0x…"
					data-testid="calldata-to"
					aria-invalid={to !== '' && !ADDRESS.test(to.trim())}
				/></label
			>
			<label
				><span>{m.from}</span><input
					bind:value={from}
					spellcheck="false"
					autocomplete="off"
					placeholder="0x…"
					aria-invalid={from !== '' && !ADDRESS.test(from.trim())}
				/></label
			>
			<button type="submit" disabled={!valid}>{m.wrap}</button>
			{#if (to !== '' && !ADDRESS.test(to.trim())) || (from !== '' && !ADDRESS.test(from.trim()))}
				<p class="bad">{m.badAddress}</p>
			{/if}
		</form>
	{/if}

	<!-- Parameters that cannot be used: the core names the field; that is the point, in both modes.
	     A fixed detail the interface's words already say whole is not repeated in English. -->
	{#if known && !known.whole && !said && (mode === 'pro' || error.title === 'Malformed parameters')}
		<div class="core">
			<p class="core-h">
				<!-- The label says the detail is the core's own words (in English: "原文" in Chinese). -->
				{m.original}
			</p>
			<p lang="en">{error.detail}</p>
		</div>
	{/if}
</section>

<style>
	.error {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-5);
		border: 1px solid var(--line-strong);
		border-left: 4px solid var(--ink);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	h2 {
		font-size: var(--text-lg);
	}
	p {
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.wrap {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: var(--space-2) var(--space-3);
	}
	label {
		display: grid;
		gap: 0.2rem;
		flex: 1 1 14rem;
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	input {
		padding: 0.4rem 0.55rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: var(--bg);
		color: var(--ink);
		font-family: var(--font-mono, monospace);
		font-size: var(--text-sm);
	}
	button {
		padding: 0.45rem 0.9rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--accent);
		color: var(--accent-ink, #fff);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.example {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.bad {
		width: 100%;
		font-size: var(--text-xs);
	}
	.core {
		display: grid;
		gap: 0.2rem;
		padding-top: var(--space-3);
		border-top: 1px dashed var(--line);
		font-size: var(--text-sm);
	}
	.core-h {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-3);
	}
	.decoded dl {
		display: grid;
		gap: 0.2rem;
		margin: 0;
		font-size: var(--text-sm);
	}
	.decoded dl div {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.6rem;
		min-width: 0;
	}
	.decoded dt {
		color: var(--ink-2);
	}
	.decoded dd {
		margin: 0;
		font-family: var(--font-mono);
		overflow-wrap: anywhere;
	}
	.decoded .ty {
		color: var(--ink-3);
	}
</style>
