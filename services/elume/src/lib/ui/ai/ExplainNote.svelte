<!--
	@component
	The AI explanation under the card: ONE sentence (two at most), then one small line (what it is,
	and the charge), then two quiet controls: "Basis", which opens what the sentence rests on (each
	row names its source and opens the step that holds it; a source row shows its verified
	reading), and "Explain again" (the sentence, its line and Basis: `PlainNote`, as a recording
	shows them too). The model, and the automatic setting, sit in the Basis view's
	foot. Before and around it, each state is one line with at most one action (`outcome.ts`):
	nothing to say, nothing passed the check, the AI service did not answer or refused, no answer
	from Elume. None leaves the block empty. Always in the page's language.
-->
<script lang="ts">
	import { friendlyModel } from './models.ts';
	import { resolve } from '$app/paths';
	import PlainNote from './PlainNote.svelte';
	import NoticeLine from '../NoticeLine.svelte';
	import { SPACE } from '../sep.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { account, SESSION_NOTICES } from '#lib/account/session.svelte.ts';
	import { explainPoints, price, type Explainer } from './explainer.svelte.ts';
	import { overviewWordsOf } from '../result/words.ts';
	import { inPageLanguage } from './brief.ts';
	import { explains } from '#lib/explain/lang.ts';
	import { outcomeOfError, outcomeOfResult } from './outcome.ts';
	import type { Report } from '#lib/core/inspect.ts';

	// The block no longer repeats the card's counts (undetermined, worth noting): no handlers for them.
	let {
		explainer,
		reveal
	}: {
		explainer: Explainer;
		reveal: (id: string) => Promise<boolean>;
	} = $props();

	const t = $derived(i18n.t);
	/** A cited row's title (the core's) in the page's language where the titles table has it. */
	const ow = $derived(overviewWordsOf(i18n.code));
	const phase = $derived(explainer.phase);
	/**
	 * The explanation in the page's language only: a sentence in another (a stored or cached
	 * result made for another page) is never shown, whatever the result's label says.
	 */
	const brief = $derived(
		explainer.brief && explains(i18n.code) ? inPageLanguage(explainer.brief, i18n.code) : null
	);
	const result = $derived(phase.kind === 'done' ? phase.result : null);
	/** A run that failed or whose explanation did not pass the check (not a plan, a limit or a setting). */
	const failed = $derived(
		phase.kind === 'error' &&
			phase.error.status !== 402 &&
			phase.error.status !== 429 &&
			!(phase.error.status === 503 && phase.error.code === 'not_configured')
			? phase.error
			: null
	);
	/** The statements the server cited from this report, by id (what a Basis row may open). */
	const evidenceIds = $derived(
		new Set(
			(Array.isArray(result?.evidence) ? result.evidence : [])
				.map((e) => e?.id)
				.filter((i): i is string => typeof i === 'string')
		)
	);
	/** A failure's line, by the server's typed reason. */
	const failedSays = $derived.by(() => {
		if (!failed) return '';
		const o = outcomeOfError(failed);
		return o.kind === 'offline'
			? t.ai.noAnswer
			: o.kind === 'rejected'
				? ow.aiRejected
				: o.kind === 'service'
					? o.region
						? ow.aiRefused
						: ow.aiNoService
					: ow.aiUnverified;
	});
	/** No line in a finished run: nothing to add (and why), or nothing passed the check. */
	const emptyOutcome = $derived(result ? outcomeOfResult(result) : null);
	const empty = $derived(emptyOutcome?.kind ?? null);
	const nothingSays = $derived.by(() => {
		const o = emptyOutcome?.kind === 'nothing' ? emptyOutcome : null;
		const why = o?.why ?? 'said';
		return why === 'no_code'
			? ow.aiNoCode
			: why === 'no_source'
				? ow.aiNoSource(o?.contract ?? '')
				: why === 'nothing_new'
					? ow.aiNothingNew
					: ow.aiNothingToAdd;
	});
	/** A 429: the seconds until it may be asked again (Retry-After, else the body's `retryAfter`). */
	let wait = $state(0);
	$effect(() => {
		if (phase.kind !== 'error' || phase.error.status !== 429) {
			wait = 0;
			return;
		}
		const e = phase.error;
		const fromBody = Number(e.body?.retryAfter);
		const total = e.retryAfter ?? (Number.isFinite(fromBody) && fromBody > 0 ? fromBody : 0);
		const end = Date.now() + Math.ceil(total) * 1000;
		const tick = () => (wait = Math.max(0, Math.ceil((end - Date.now()) / 1000)));
		if (tick() === 0) return;
		const timer = setInterval(() => {
			if (tick() === 0) clearInterval(timer);
		}, 1000);
		return () => clearInterval(timer);
	});
	const config = $derived(explainer.config);
	/** The models as the server names them, friendly (the raw ids on hover). */
	const models = $derived(
		config?.ai
			? {
					provider: config.ai.provider,
					writer: friendlyModel(config.ai.writer),
					verifier: friendlyModel(config.ai.verifier)
				}
			: null
	);
	// Back from sub3: the confirmation stays a moment after the answer arrives, then goes.
	$effect(() => {
		if (phase.kind !== 'done' || !explainer.signedInViaSub3) return;
		const timer = setTimeout(() => explainer.forgetSub3(), 12_000);
		return () => clearTimeout(timer);
	});
	/** Seconds since it started running: said after five, so a slow answer does not look stuck. */
	let running = $state(0);
	$effect(() => {
		if (phase.kind !== 'loading') {
			running = 0;
			return;
		}
		const t0 = Date.now();
		const id = setInterval(() => (running = Math.floor((Date.now() - t0) / 1000)), 1000);
		return () => clearInterval(id);
	});
</script>

<div class="note" data-testid="ai" aria-live="polite">
	{#if phase.kind === 'confirm'}
		<!-- Signed in already: what is sent and to whom, then the button. -->
		<div class="signin" data-testid="ai-consent">
			<p>{t.ai.sent(models)}</p>
			<span class="acts">
				<button type="button" class="go" onclick={() => explainer.confirm()}>{t.ai.sendGo}</button>
				<button type="button" class="link" onclick={() => explainer.cancel()}>{t.ai.cancel}</button>
			</span>
		</div>
	{:else if phase.kind === 'signin'}
		<!-- One panel, in order: what it costs and that sub3 signs you in; what is sent; the button. -->
		<div class="signin" data-testid="sub3-explain">
			{#if config && config.billing !== 'off'}<p>
					{t.ai.signin.cost(explainPoints(config) ?? 1)}
				</p>{/if}
			<p>{t.ai.signin.what}</p>
			<p>{t.ai.sent(models)}</p>
			<p class="quiet">{t.ai.signin.window} {t.ai.signin.free}</p>
			<span class="acts">
				<button type="button" class="go" data-testid="sub3-go" onclick={() => explainer.signIn()}
					>{t.ai.signin.go}</button
				>
				<button type="button" class="link" onclick={() => explainer.cancel()}>{t.ai.cancel}</button>
			</span>
		</div>
	{:else if phase.kind === 'waiting' || phase.kind === 'loading'}
		<!-- Running: one quiet line (back from sub3, the line that says so). -->
		<p
			class="line quiet"
			role="status"
			data-testid={explainer.signedInViaSub3 ? 'sub3-back' : 'ai-running'}
		>
			{explainer.signedInViaSub3
				? t.ai.signin.back
				: phase.kind === 'waiting'
					? t.ai.waiting
					: running >= 5
						? ow.aiRunningFor(running)
						: ow.aiRunning}
		</p>
	{:else if failed}
		<!-- Failed or unfaithful: ONE line. The server never charges a failed run; with no answer at
		     all (status 0) whether it ran is not known, so that is all it says. -->
		<p class="line" role="alert" data-testid="ai-failed" data-outcome={outcomeOfError(failed).kind}>
			<span>{failedSays}</span>{SPACE}<button
				type="button"
				class="link"
				onclick={() => explainer.again()}>{t.ai.retry}</button
			>
		</p>
	{:else if phase.kind === 'error'}
		{@const e = phase.error}
		<p class="row" role="alert">
			{#if e.status === 402}
				<span data-testid="ai-shortfall" data-reason={explainer.shortfall?.reason}
					>{explainer.shortfall?.reason === 'no_points'
						? t.ai.noPoints
						: t.ai.noPlan(explainer.shortfall?.frozen ?? 0)}</span
				>
				{#if explainer.offer}
					{@const o = explainer.offer}
					<button type="button" class="link strong" onclick={() => explainer.buy(o.url)}
						>{o.kind === 'plan' ? t.ai.subscribe(price(o.price)) : t.ai.buy(price(o.price))}</button
					>
				{:else}
					<a class="link strong" href={i18n.href(resolve('/account'))}>{t.ai.yourAccount}</a>
				{/if}
			{:else if e.status === 429}
				<!-- Counts down from the server's Retry-After; the button comes on at 0. -->
				<span data-testid="ai-too-many" aria-live="off">{t.ai.tooMany(wait || undefined)}</span>
				<button
					type="button"
					class="link"
					data-testid="ai-retry"
					disabled={wait > 0}
					onclick={() => explainer.again()}>{t.ai.retry}</button
				>
			{:else if e.status === 503 && e.code === 'not_configured'}
				<span>{t.ai.notConfigured}</span>
			{/if}
		</p>
	{:else if brief && result && !brief.plain}
		{#if result.exhausted}
			<!-- The day's bound on runs that made nothing: the stored outcome, no retry until tomorrow. -->
			<p class="line quiet" role="status" data-testid="ai-exhausted">{ow.aiExhausted}</p>
		{:else if empty === 'rejected'}
			<!-- Written, and nothing passed the check: said so, with a retry (not charged). -->
			<p class="line" role="alert" data-testid="ai-failed" data-outcome="rejected">
				<span>{ow.aiRejected}</span>{SPACE}<button
					type="button"
					class="link"
					onclick={() => explainer.again()}>{t.ai.retry}</button
				>
			</p>
		{:else}
			<!-- Nothing to say: one quiet line that stays (not charged). -->
			<p
				class="line quiet"
				role="status"
				data-testid="ai-nothing"
				data-why={emptyOutcome?.kind === 'nothing' ? emptyOutcome.why : undefined}
			>
				{nothingSays}
			</p>
		{/if}
	{:else if brief && result && brief.plain}
		<PlainNote
			brief={{ ...brief, plain: brief.plain }}
			report={explainer.report as Report | undefined}
			cited={evidenceIds}
			{reveal}
		>
			{#snippet small()}{#if result.charged && t.ai.charged(result.charged)}<span
						data-testid={result.charged.reason === 'already_counted' ? 'ai-counted' : 'ai-charged'}
						>{SPACE}·{SPACE}{t.ai.charged(result.charged)}</span
					>{/if}{/snippet}
			{#snippet again()}{#if explainer.canAgain}<span aria-hidden="true">{SPACE}·{SPACE}</span
					><button
						type="button"
						class="link quiet-link"
						data-testid="ai-again"
						title={ow.aiAgainTitle}
						onclick={() => explainer.again()}>{ow.aiAgain(explainer.againPoints)}</button
					>{/if}{/snippet}
		</PlainNote>
	{/if}
	{#if explainer.autoNotice}
		<!-- Beside the first automatic result(s): it ran by itself, what it costs; "ask me each
		     time" or dismiss (both kept). -->
		<p class="line quiet auto-notice" data-testid="ai-auto-notice">
			<span>{t.ai.firstAuto(explainer.autoPoints, explainer.billed, !!brief?.plain)}</span
			>{SPACE}·{SPACE}<button
				type="button"
				class="link"
				data-testid="ai-ask-each-time"
				onclick={() => explainer.answerAutoNotice(false)}>{t.ai.askEachTime}</button
			>{SPACE}<button
				type="button"
				class="link dismiss"
				data-testid="ai-auto-dismiss"
				aria-label={t.ai.dismiss}
				title={t.ai.dismiss}
				onclick={() => explainer.answerAutoNotice(true)}>×</button
			>
		</p>
	{/if}
	<!-- A session notice is said once, above, by the AI block; the others here. -->
	{#if account.notice && phase.kind !== 'done' && !SESSION_NOTICES.includes(account.notice.key)}<NoticeLine
			notice={account.notice}
		/>{/if}
</div>

<style>
	.note {
		display: grid;
		gap: var(--space-2);
		text-align: left;
	}
	.note:empty {
		display: none;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 0.25rem 0.75rem;
		font-size: var(--text-sm);
		color: var(--ink-2);
		text-align: center;
	}
	/* A state of the explanation as one plain line (running, failed). */
	.line {
		margin: 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
		line-height: 1.55;
	}
	.line.quiet {
		color: var(--ink-3);
	}
	.signin {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: var(--text-sm);
		line-height: 1.55;
		text-align: left;
	}
	.signin .quiet {
		color: var(--ink-3);
	}
	.go {
		padding: 0.4rem 0.9rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--accent);
		color: var(--accent-ink, #fff);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.acts {
		display: inline-flex;
		gap: 0.75rem;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-color: var(--accent-line);
		text-underline-offset: 0.2em;
	}
	.link:disabled {
		color: var(--ink-3);
		text-decoration: none;
		cursor: default;
	}
	.link.strong {
		font-weight: 650;
	}
	.dismiss {
		text-decoration: none;
		color: var(--ink-3);
	}
	.quiet-link {
		color: var(--ink-3);
	}
</style>
