<!--
	@component
	The plain-language explanation under the ticket, read like a short note
	from a friend: `what` a little larger, then a few plain sentences. Under
	it one quiet line, what the sentences leave out (opening the ticket's
	sheets), and a "Show sources" toggle with each sentence's basis and the
	rows it cites. A small "AI" tag holds the long text: what is sent, how it
	is checked, the model, the charge, the sandbox marker, the language.
	Before and around it, each state is one line with at most one action.
-->
<script lang="ts">
	import { friendlyModel } from './models.ts';
	import { resolve } from '$app/paths';
	import Addr from '../Addr.svelte';
	import NoticeLine from '../NoticeLine.svelte';
	import SandboxBadge from '../SandboxBadge.svelte';
	import { SPACE } from '../sep.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { account, SESSION_NOTICES } from '#lib/account/session.svelte.ts';
	import { explainPrice, price, type Explainer } from './explainer.svelte.ts';
	import { overviewWordsOf } from '../result/words.ts';
	import type { Sentence } from './brief.ts';
	import { codeSpans } from './code.ts';

	let {
		explainer,
		reveal,
		onnotes,
		onunknowns
	}: {
		explainer: Explainer;
		reveal: (id: string) => Promise<boolean>;
		onnotes: () => void;
		onunknowns: () => void;
	} = $props();

	const t = $derived(i18n.t);
	const ow = $derived(overviewWordsOf(i18n.code));
	const phase = $derived(explainer.phase);
	const brief = $derived(explainer.brief);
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
	const byId = $derived(
		new Map((Array.isArray(result?.evidence) ? result.evidence : []).map((e) => [e?.id, e]))
	);
	/** Asked for by the visitor and nothing to add: said in one quiet line (silent when automatic). */
	const asked = $derived(phase.kind === 'done' && phase.asked === true);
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
	let sources = $state(false);
	let about = $state(false);
	const id = $props.id();

	/** Splits a sentence around full addresses, which show short. */
	const pieces = (text: string) => text.split(/(0x[0-9a-fA-F]{40})(?![0-9a-fA-F])/);
	/** The core's own words, and a sentence the server left in English, read in English. */
	const langOf = (s: Sentence) => (s.verbatim || s.fallback ? 'en' : (brief?.locale ?? 'en'));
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

{#snippet line(s: Sentence)}{#each pieces(s.text) as part, i (i)}{#if i % 2 === 1}<Addr
				value={part}
			/>{:else}{#each codeSpans(part) as c, k (k)}{#if c.code}<code lang="en">{c.text}</code
					>{:else}{c.text}{/if}{/each}{/if}{/each}{#if s.verbatim}{SPACE}<span
			class="own"
			lang={i18n.locale.intl}>{t.ai.ownWording}</span
		>{:else if s.fallback && brief?.locale !== 'en'}{SPACE}<span
			class="own"
			data-testid="ai-english"
			lang={i18n.locale.intl}>{ow.aiEnglish}</span
		>{/if}{/snippet}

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
					{t.ai.signin.cost(explainPrice(config) ?? '')}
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
		<p class="line" role="alert" data-testid="ai-failed">
			<span>{failed.status === 0 ? t.ai.noAnswer : ow.aiUnverified}</span>{SPACE}<button
				type="button"
				class="link"
				onclick={() => explainer.again()}>{t.ai.retry}</button
			>
		</p>
	{:else if phase.kind === 'error'}
		{@const e = phase.error}
		<p class="row" role="alert">
			{#if e.status === 402}
				<span>{t.ai.needsPlan}</span>
				{#if explainer.offer}
					{@const o = explainer.offer}
					<button type="button" class="link strong" onclick={() => explainer.buy(o.url)}
						>{o.kind === 'plan' ? t.ai.subscribe(price(o.price)) : t.ai.buy(price(o.price))}</button
					>
				{:else}
					<a class="link strong" href={resolve('/account')}>{t.ai.yourAccount}</a>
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
	{:else if brief && result && !brief.sentences.length}
		<!-- `nothing_to_add`: the reading already says it all. Asked for, one quiet line says so
		     (not charged); run by itself, nothing is shown at all. -->
		{#if asked}<p class="line quiet" role="status" data-testid="ai-nothing">
				{ow.aiNothingToAdd}
			</p>{/if}
	{:else if brief && result}
		<div class="msg" lang={brief.locale}>
			{#each brief.sentences as s, i (i)}
				<p class:what={i === 0} lang={langOf(s)}>
					{@render line(s)}{#each s.cites as cite, k (`${k}:${cite}`)}{@const item =
							byId.get(cite)}<button
							type="button"
							class="cite-chip"
							title={item ? item.label : cite}
							aria-label={item ? item.label : cite}
							onclick={() => reveal(cite)}>{k + 1}</button
						>{/each}
				</p>
			{/each}
		</div>

		<p class="foot">
			{#if brief.more && brief.more.unknowns + brief.more.risks > 0}
				<span class="also"
					>{t.ai.also}{SPACE}{#if brief.more.unknowns > 0}<button
							type="button"
							class="link"
							onclick={onunknowns}>{t.ticket.notKnown(brief.more.unknowns)}</button
						>{/if}{#if brief.more.unknowns > 0 && brief.more.risks > 0}<span aria-hidden="true"
							>{SPACE}·{SPACE}</span
						>{/if}{#if brief.more.risks > 0}<button type="button" class="link" onclick={onnotes}
							>{t.ticket.toNote(brief.more.risks)}</button
						>{/if}</span
				>
			{/if}
			<button
				type="button"
				class="link"
				aria-expanded={sources}
				aria-controls="{id}-sources"
				onclick={() => (sources = !sources)}>{sources ? t.ai.hideSources : t.ai.showSources}</button
			>
			<button
				type="button"
				class="tag"
				aria-expanded={about}
				aria-controls="{id}-about"
				title={t.ai.about}
				onclick={() => (about = !about)}
				><span aria-hidden="true">{t.ai.tag}</span><span class="sr-only">{t.ai.about}</span></button
			>
		</p>

		{#if explainer.offerAuto}
			<p class="row offer">
				<span>{t.ai.autoOffer}</span>
				<span class="acts">
					<button type="button" class="link strong" onclick={() => explainer.setAuto(true)}
						>{t.ai.yes}</button
					>
					<button type="button" class="link" onclick={() => explainer.setAuto(false)}
						>{t.ai.no}</button
					>
				</span>
			</p>
		{/if}

		{#if sources}
			<ol class="sources" id="{id}-sources">
				{#each brief.sentences as s, i (i)}
					<li>
						<span class="num" aria-hidden="true">{i + 1}</span>
						<span class="basis" data-basis={s.basis}>{t.basis.short[s.basis]}</span>
						{#each s.cites as cite, k (`${k}:${cite}`)}
							{@const item = byId.get(cite)}
							<button
								type="button"
								class="cite"
								title={item ? `${item.section} · ${item.label}` : cite}
								onclick={() => reveal(cite)}
								><span lang="en">{item ? item.label : cite}</span></button
							>
						{/each}
					</li>
				{/each}
			</ol>
		{/if}

		{#if about}
			<div class="about" id="{id}-about">
				<p>{t.ai.aboutText}</p>
				{#if brief.degraded}<p>{t.ai.degraded}</p>{/if}
				<p>
					{#if brief.model}{t.ai.writtenBy(
							brief.model
						)}{SPACE}{/if}{#if result.charged && result.charged.kind !== 'free'}{t.ai.charged(
							result.charged.amount,
							result.charged.kind,
							result.charged.remaining
						)}{SPACE}{/if}{#if config && config.billing !== 'off'}{t.ai.cost(
							config.prices.explain
						)}{/if}
				</p>
				{#if explainer.view.stale}<p><strong>{t.ai.staleNote}</strong></p>{/if}
				<div class="about-row">
					{#if config?.billing === 'sandbox'}<SandboxBadge />{/if}
					{#if explainer.offered.length > 1}
						<label class="locale">
							<span>{t.ai.language}</span>
							<select
								class="select"
								value={explainer.locale}
								onchange={(e) => (explainer.picked = e.currentTarget.value)}
							>
								{#each explainer.offered as l (l.code)}
									<option value={l.code} lang={l.intl}>{l.name}</option>
								{/each}
							</select>
						</label>
					{/if}
					{#if explainer.canAuto}
						<label class="locale">
							<input
								type="checkbox"
								checked={explainer.autoSetting === '1'}
								onchange={(e) => explainer.setAuto(e.currentTarget.checked)}
							/>
							<span>{t.ai.auto}</span>
						</label>
					{/if}
					<button type="button" class="link" onclick={() => explainer.again()}>{t.ai.again}</button>
				</div>
			</div>
		{/if}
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
	/* Never larger than the deterministic sentence it explains: the reading leads, this follows. */
	.msg {
		display: grid;
		gap: 0.35rem;
		font-size: var(--text-sm);
		line-height: 1.6;
		color: var(--ink-2);
	}
	.msg {
		padding-top: var(--space-3);
		border-top: 1px solid var(--line);
	}
	.msg .what {
		font-size: inherit;
		font-weight: 400;
		line-height: 1.5;
	}
	.own {
		font-size: var(--text-xs);
		color: var(--ink-3);
		white-space: nowrap;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.9rem;
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.tag {
		margin-left: auto;
		padding: 0 0.4rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: none;
		color: var(--ink-3);
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		cursor: pointer;
	}
	.tag[aria-expanded='true'],
	.tag:hover {
		border-color: var(--accent-line);
		color: var(--accent);
	}
	.num {
		min-width: 1rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink-3);
	}
	.sources {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.3rem;
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.sources li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.5rem;
	}
	.basis {
		font-weight: 600;
		color: var(--ink-2);
	}
	/* A sentence's cites: small chips at its end, each opening and scrolling to the row it rests on. */
	.cite-chip {
		margin-left: 0.25em;
		padding: 0 0.3em;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: 0.7em;
		vertical-align: 0.25em;
		cursor: pointer;
	}
	.cite {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-align: left;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-color: var(--accent-line);
		text-underline-offset: 0.2em;
	}
	.about {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.about-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-4);
	}
	.locale {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.locale .select {
		padding-block: 0.15rem;
		font-size: var(--text-sm);
	}
	.row.offer {
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
</style>
