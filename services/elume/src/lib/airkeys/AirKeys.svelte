<!--
	@component
	An AirKeys `evm-sign` request (#lib/airkeys/read.ts), shown above Elume's report of what it
	does. First the 8 digits the phone shows, large, and one line: they must be the same. Then what
	is signed and by which account. The rest (what the digits prove, the full digest, what the
	engine is given and that it checks) behind disclosures. Every statement carries its grade, as
	in the SignThis panel (Grade.svelte); no verdict.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import Addr from '#lib/ui/Addr.svelte';
	import { copyText } from '#lib/ui/announce.svelte.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { colonOf } from '#lib/ui/sep.ts';
	import Grade from '#lib/signthis/Grade.svelte';
	import { networkText } from '#lib/signthis/facts.ts';
	import { airkeysOf } from './i18n/index.ts';
	import type { AirKeysRead } from './read.ts';
	import type { AirKeysDerivation } from './derive.ts';

	let { read, derivation }: { read: AirKeysRead; derivation: AirKeysDerivation } = $props();

	const s = $derived(airkeysOf(i18n.code));
	const colon = $derived(colonOf(i18n.code));
	const d = $derived(derivation.kind === 'derived' ? derivation : null);
	const chainId = $derived(read.domain?.chainId ?? null);
	const method = $derived(read.kind === 'message' ? 'personal_sign' : 'eth_signTypedData_v4');
	let copied = $state(false);
	async function copyDigest() {
		if (read.digest && (await copyText(read.digest, s.details.copy))) {
			copied = true;
			setTimeout(() => (copied = false), 1400);
		}
	}
</script>

{#snippet privacy()}
	<p class="privacy" data-testid="airkeys-privacy">
		{s.privacy}
		<a href={i18n.href(resolve('/privacy'))}>{s.privacyLink}</a>
	</p>
{/snippet}

<section class="airkeys" data-testid="airkeys" aria-labelledby="airkeys-title">
	<h2 id="airkeys-title">{s.title}</h2>

	{#if read.stopped}
		<div class="stopped" role="alert" data-testid="airkeys-stopped">
			<p class="head">{s.stopped.head}</p>
			<p>
				<span class="name">{s.stopped.reason}</span>{colon}<code
					class="mono"
					data-testid="airkeys-reason">{read.stopped.reason}</code
				>{#if read.stopped.detail}<span class="mono detail">{` (${read.stopped.detail})`}</span
					>{/if}
			</p>
			{#if s.stopped.why[read.stopped.reason]}<p>{s.stopped.why[read.stopped.reason]}</p>{/if}
			<p class="quiet">{s.stopped.rule} <Grade basis="Verified" /></p>
		</div>
	{:else if read.digits && read.digest && read.from}
		<div class="compare" data-testid="airkeys-compare">
			<p class="label">{s.digits.label}</p>
			<p class="digits mono"><strong data-testid="airkeys-digits">{read.digits}</strong></p>
			<p class="line">{s.digits.compare}</p>
			<Grade basis="Verified" detail={s.digits.how} />
		</div>

		<div class="what" data-testid="airkeys-what" data-kind={read.safeTx ? 'safe-tx' : read.kind}>
			{#if read.safeTx}
				<p class="lead">{s.what.safeTx}</p>
				<p class="kv">
					<span class="name">{s.what.safe}</span>{colon}<span data-testid="airkeys-safe"
						><Addr value={read.safeTx.safe} /></span
					>
				</p>
			{:else if read.kind === 'typed' && read.primaryType}
				<p class="lead">{s.what.typed(read.primaryType)}</p>
				{#if read.domain?.verifyingContract}<p class="kv">
						<span class="name">{s.what.contract}</span>{colon}<Addr
							value={read.domain.verifyingContract}
						/>
					</p>{/if}
			{:else}
				<p class="lead">{read.messageText === null ? s.what.messageHex : s.what.message}</p>
				{#if read.messageText !== null}<pre
						class="message"
						data-testid="airkeys-message">{read.messageText}</pre>
				{:else}<code class="mono hex" data-testid="airkeys-message">{read.message}</code>{/if}
			{/if}
			{#if chainId}
				<p class="kv">
					<span class="name">{s.what.chain}</span>{colon}<span data-testid="airkeys-chain"
						>{read.network ? networkText(read.network, chainId) : chainId}</span
					>
					{#if read.network}<Grade basis="Verified" detail={s.what.chainHow} />{/if}
				</p>
			{/if}
			{#if read.safeTx}
				<p class="kv" data-testid="airkeys-safetxhash">
					{s.what.safeTxHash}
					<Grade basis="Inference" detail={s.what.safeTxHashHow} />
				</p>
			{/if}
			<p class="kv" data-testid="airkeys-signer">
				<span class="name">{s.signer.label(read.from.index)}</span>{colon}<Addr
					value={read.from.address}
				/> · {s.signer.eoa}
				<Grade basis="Claim" detail={s.signer.how} />
			</p>
		</div>

		{#if d && !d.checks}
			<p class="failed" role="alert" data-testid="airkeys-checks-failed">
				{s.details.checksFailed}
				<Grade basis="Inconclusive" />
			</p>
		{/if}

		<details class="more" data-testid="airkeys-proves">
			<summary>{s.proves.title}</summary>
			<ul class="statements">
				<li>{s.proves.yes} <Grade basis="Inference" /></li>
				<li>{s.proves.no} <Grade basis="Inconclusive" /></li>
				<li>{s.proves.not}</li>
			</ul>
		</details>

		<details class="more" data-testid="airkeys-details">
			<summary>{s.details.title}</summary>
			<div class="inside">
				<p class="label">{s.details.digest}</p>
				<p class="hex mono" data-testid="airkeys-digest">{read.digest}</p>
				<p class="row">
					<Grade
						basis="Verified"
						detail={read.kind === 'message' ? s.details.messageHow : s.details.typedHow}
					/>
					<button type="button" class="text-btn" onclick={copyDigest}
						>{copied ? '✓' : s.details.copy}</button
					>
				</p>
				{#if read.id}<p class="kv">
						<span class="name">{s.details.id}</span>{colon}<code class="mono">{read.id}</code>
					</p>{/if}
				{#if d?.checks}
					<ul class="statements" data-testid="airkeys-derived" data-shape={d.shape}>
						<li data-testid="airkeys-checks">
							{s.details.checks(method)}
							<Grade basis="Verified" detail={s.details.checksHow} />
						</li>
						{#if d.shape === 'safe-tx'}<li data-testid="airkeys-threshold">
								{s.details.threshold}
								<Grade basis="Inference" />
							</li>{/if}
					</ul>
					<details class="engine" data-testid="airkeys-engine-request">
						<summary>{s.details.request}</summary>
						<pre class="mono">{d.request}</pre>
					</details>
					<p class="quiet">{s.details.below}</p>
				{/if}
				{@render privacy()}
			</div>
		</details>
	{/if}

	{#if read.stopped}{@render privacy()}{/if}
</section>

<style>
	.airkeys {
		display: grid;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
		padding: var(--space-5);
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--surface);
		min-width: 0;
	}
	h2 {
		margin: 0;
		font-size: var(--text-md);
		font-weight: 650;
		color: var(--ink-2);
	}
	p {
		margin: 0;
		line-height: 1.5;
	}
	.compare,
	.what,
	.stopped,
	.inside {
		display: grid;
		gap: var(--space-2);
		min-width: 0;
	}
	.label {
		font-weight: 600;
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.digits {
		font-size: clamp(2.2rem, 9vw, 3.4rem);
		line-height: 1.1;
		letter-spacing: 0.12em;
	}
	.digits strong {
		font-weight: 800;
		color: var(--ink);
		background: var(--surface-3);
		border-radius: var(--radius-sm);
		padding: 0 0.2em;
	}
	.line {
		font-weight: 560;
	}
	.lead {
		font-weight: 650;
	}
	.stopped .head {
		font-weight: 600;
	}
	.kv {
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
	}
	.name {
		color: var(--ink-2);
		font-weight: 560;
	}
	.mono {
		font-family: var(--font-mono);
	}
	.hex {
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
		word-break: break-all;
	}
	.message {
		margin: 0;
		padding: var(--space-2);
		max-height: 14rem;
		overflow: auto;
		background: var(--surface-2);
		border-radius: var(--radius-sm);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}
	.failed {
		padding: var(--space-2) var(--space-3);
		border-left: 3px solid var(--ink);
		font-size: var(--text-sm);
	}
	.quiet,
	.privacy {
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.privacy {
		color: var(--ink-3);
	}
	.more summary,
	.engine summary {
		cursor: pointer;
		font-size: var(--text-sm);
		font-weight: 600;
		width: fit-content;
	}
	.more > ul,
	.more > .inside {
		margin-top: var(--space-2);
	}
	.statements {
		margin: 0;
		padding-left: var(--space-4);
		display: grid;
		gap: var(--space-2);
		font-size: var(--text-sm);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}
	.text-btn {
		padding: 0.2rem 0.1rem;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.engine pre {
		max-height: 18rem;
		overflow: auto;
		padding: var(--space-2);
		background: var(--bg);
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
	}
</style>
