<!--
	@component
	The report on one page (Contract 6; no modes): the overview card (three
	answers with their evidence grade, the picture, the AI's own block), the
	numbered steps, and in step ⑤ (compare with the wallet) a collapsed
	"Raw data" row: the request as pasted, indented, and for typed data its
	message expanded, each with a copy button; nothing else. Nothing
	navigates away. `#details` (and `?view=details`) opens step ⑤ with its
	raw data. `?view=full`, `#full` and `?view=evidence` (older links, and
	the e2e tests that read the core's report) also render the full report
	as the core states it, under the raw data. Used through Result.svelte.
-->
<script lang="ts" module>
	/** How much is open: the ticket alone, the details, or everything. */
	export type ReportOpen = 'ticket' | 'details' | 'full';
</script>

<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { colonOf, SEP } from '#lib/ui/sep.ts';
	import Findings from '#lib/components/Findings.svelte';
	import Provenance from '#lib/components/Provenance.svelte';
	import Rendering from '#lib/components/Rendering.svelte';
	import Signature from '#lib/components/Signature.svelte';
	import Simulation from '#lib/components/Simulation.svelte';
	import Icon from '../Icon.svelte';
	import OriginalMark from '../OriginalMark.svelte';
	import Text from '../Text.svelte';
	import Value from '../Value.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import Overview from '../result/Overview.svelte';
	import Layers from '../result/Layers.svelte';
	import AiBlock from '../result/AiBlock.svelte';
	import { compareOf } from '../details/model.ts';
	import CompareDigests from '../result/CompareDigests.svelte';
	import { partyWordsOf } from '../result/party-words.ts';
	import { layerWordsOf } from '../result/headlines.ts';
	import { perspectiveOf } from '../result/perspective.ts';
	import { nonceText, reportStatus } from '../result/rows.ts';
	import { pendingSteps } from '../result/digest.ts';
	import type { LayerKey } from '../result/layers.ts';
	import NetworkPicker from './NetworkPicker.svelte';
	import Third from '../text/Third.svelte';
	import { rowOfKey } from '#lib/locale/registry.ts';
	import MomentSwitch from './MomentSwitch.svelte';
	import TxLookup from './TxLookup.svelte';
	import { minedOf } from '../result/mined.ts';
	import Failure from './Failure.svelte';
	import { idPrefix } from './ids.ts';
	import { stepText } from '../i18n/steps.ts';
	import { requestHasChain, type ChainChoice, type ChainOrigin } from './network.ts';
	import RawRequest from './RawRequest.svelte';
	import type { Explainer } from '../ai/explainer.svelte.ts';
	import { notRunText, sectionName } from '../summary/notrun.ts';
	import ContractPanel from './ContractPanel.svelte';
	import FactList from './FactList.svelte';
	import FindingList from './FindingList.svelte';
	import Panel from './Panel.svelte';
	import Pending from './Pending.svelte';
	import ReadablePanel from './ReadablePanel.svelte';
	import SimSummary from './SimSummary.svelte';
	import { provideReport } from './context.svelte.ts';
	import { chainIdOfFacts, provideChain } from '../identity/logos.svelte.ts';
	import { gather, PANEL } from './gather.ts';
	import type { InspectView } from '#lib/core/inspect.ts';

	let {
		view,
		explainer,
		initial = null,
		embedded = false,
		onchain,
		onrequest,
		chainOrigin,
		recordedNote = null,
		example = false,
		at,
		onat,
		onmoment,
		onexample
	}: {
		view: InspectView;
		/** The plain-language explanation, where the page offers it. */
		explainer?: Explainer;
		/** What opens first; `null`: read from the URL. */
		initial?: ReportOpen | null;
		embedded?: boolean;
		/** Runs the request again on a chosen network (a live view only). */
		onchain?: (choice: ChainChoice) => void;
		/** Reads another request (call data wrapped into a transaction). */
		onrequest?: (request: string) => void;
		/** Where a network the request does not name came from. */
		chainOrigin?: ChainOrigin;
		/** An explanation recorded with a showcase case: shown without sign-in. */
		recordedNote?: { explanation: unknown; at: string | null } | null;
		/** A made-up showcase example (its snapshot's `meta.constructed`): the card says so (u23 D9). */
		example?: boolean;
		/** Loads an example (from an input that is not a request). */
		onexample?: () => void;
		/** The historical state the result was read at, with `onat` to drop it (a live view only). */
		at?: string;
		onat?: () => void;
		/** A transaction entered by its hash: runs it again at the other moment (a live view only). */
		onmoment?: (moment: 'BeforeMined' | 'Now') => void;
	} = $props();
	const P = idPrefix();
	/** The layers open, the layer view, and the rows the overview's line rests on. */
	let openLayers: (LayerKey | 'compare')[] = $state([]);
	let layersView: ReturnType<typeof Layers> | undefined = $state();
	let highlight: string[] = $state([]);
	/** Step ⑤'s "Raw data": the request as pasted, collapsed. */
	let rawRowOpen = $state(false);
	/** A link asked for the core's full report (`?view=full`): rendered under the raw data. */
	let fullAsked = $state(false);
	/**
	 * The legacy full report exists only in the e2e build (PUBLIC_ELUME_LEGACY_VIEW=1) and on the
	 * dev server; a production bundle compiles it out (a build-time constant).
	 */
	const LEGACY = __ELUME_LEGACY_VIEW__ || import.meta.env.DEV;

	// Development only: the current report, for inspecting the view model in the browser.
	$effect(() => {
		if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__elumeReport = report;
	});
	/** What the checks said while they ran, with when: a quiet log under the steps. */
	let log: { at: number; section: string; step: string; panel: string }[] = $state([]);
	const lastOf: Record<string, string> = {};
	$effect(() => {
		for (const p of g?.pending ?? []) {
			const key = p.origin.panel + p.section;
			const text = `${p.section}: ${p.evText}`;
			if (lastOf[key] === text) continue;
			lastOf[key] = text;
			untrack(() =>
				log.push({ at: Date.now(), section: p.section, step: p.evText, panel: p.origin.panel })
			);
		}
	});

	const t = $derived(i18n.t);
	const ctx = provideReport(() => view);
	const report = $derived(view.result.kind === 'Classified' ? view.result.value : undefined);
	/** A transaction entered by its hash: its receipt, its moment, the re-run's comparison. */
	const mined = $derived(minedOf(report));
	/** The historical state in effect, said: a block number, or "just before" a transaction. */
	const atText = $derived(at ? (/^\d+$/.test(at) ? t.report.atBlock(at) : t.report.atTx(at)) : '');
	/** The chain the report is on: the request's own, else the one chosen or recorded. */
	/** Compare rows whose value is the request's own words, not a number or hex (u23 F4). */
	const THIRD_KEYS: ReadonlySet<string> = new Set(['domain', 'primaryType', 'data']);
	/** The card as shown (Overview binds it): step ⑤ leads with what a wallet shows of it. */
	let shownCard: import('../result/card.ts').Card | null = $state(null);
	const compareRows = $derived(
		report
			? compareOf(
					report,
					view.chain && !requestHasChain(view.input) ? view.chain : null,
					// The core's chain list: each chain's name and native coin (ChainOption).
					(view as { chains?: { id: bigint; name: string; native_symbol?: string | null }[] })
						.chains ?? []
				)
			: []
	);
	const chainOf = $derived(
		(report ? chainIdOfFacts(report.facts) : '') || String(view.chain ?? '')
	);
	// A recording's logos are this site's copies: a case page asks no third party.
	provideChain(
		() => chainOf,
		() => chainOrigin === 'recorded'
	);
	const g = $derived(report ? gather(report) : undefined);
	const sig = $derived(report?.signature);
	const chainFindings = $derived(
		sig?.chain && !sig.chain.skipped && sig.chain.status.kind === 'Done' ? sig.chain.findings : []
	);
	const hooks = $derived(
		sig?.app_data && sig.app_data.status.kind === 'Done' ? sig.app_data.hooks : []
	);
	const renderings = $derived(
		report?.readable
			.map((section, index) => ({ section, index }))
			.filter(({ section }) => section.status.kind !== 'NoChain') ?? []
	);
	const nowEmpty = $derived(!!report && g!.effects.length === 0 && !report.simulation);
	const unfinished = $derived(g ? g.pending.length + g.notRun.length : 0);
	const panelIds = $derived(
		report
			? [
					'request',
					...(report.signature ? ['signature'] : []),
					...(report.simulation ? ['simulation'] : []),
					...report.contracts.map((_, i) => `contract-${i}`),
					...report.readable.map((_, i) => `readable-${i}`)
				]
			: []
	);
	const allOpen = $derived(panelIds.length > 0 && panelIds.every((id) => ctx.isOpen(id)));
	let root: HTMLElement | undefined = $state();
	const hint = $derived(embedded ? t.report.notRun.hintEmbed : t.report.notRun.hint);

	/** What the URL (or the embedding page) asks to open. */
	function asked(): ReportOpen {
		if (initial) return initial;
		const url = new URL(location.href);
		const hash = new URLSearchParams(url.hash.slice(1));
		const view = url.searchParams.get('view') ?? hash.get('view');
		let saved: string | null = null;
		try {
			// Tests (and older links) ask for the full report this way.
			saved = sessionStorage.getItem('elume.view');
		} catch {
			// Nothing saved.
		}
		if (view === 'evidence' || view === 'full' || hash.has('full') || saved === 'full') {
			return 'full';
		}
		if (view === 'details' || hash.has('details')) return 'details';
		return 'ticket';
	}
	onMount(() => {
		const open = asked();
		// A link may ask for the raw data (`#details`) or the full report (`view=full`): step ⑤ opens.
		if (open !== 'ticket') {
			rawRowOpen = true;
			openLayers = [...openLayers, 'compare'];
		}
		fullAsked = LEGACY && open === 'full';
	});
	// The URL says whether the raw data is open, so the state can be linked.
	$effect(() => {
		// Closed, the URL drops `#details`.
		const open = rawRowOpen;
		if (embedded) return;
		untrack(() => {
			const parts = location.hash.slice(1).split('&').filter(Boolean);
			const has = parts.some((p) => p === 'details' || p.startsWith('details='));
			if (open === has) return;
			const next = open
				? [...parts, 'details']
				: parts.filter((p) => p !== 'details' && !p.startsWith('details='));
			history.replaceState(
				history.state,
				'',
				next.length ? `#${next.join('&')}` : location.pathname + location.search
			);
		});
	});
	// A row revealed inside a step opens that step first.
	ctx.beforeReveal = (element) => {
		const layer = element.closest('[data-layer]')?.getAttribute('data-layer') as
			LayerKey | 'compare' | null | undefined;
		if (layer && !openLayers.includes(layer)) openLayers = [...openLayers, layer];
	};

	const ev = (section: string, label: string, text: string) => ctx.id({ section }, label, text);
	/**
	 * An evidence id cited elsewhere (the explanation): its row on the page, its step
	 * opened; false where no row carries it (the full report only renders when a link asks).
	 */
	export async function revealEvidence(id: string) {
		await tick();
		if (!root) return false;
		return ctx.revealEvidence(root, id, 'full');
	}
</script>

{#snippet noRisks()}
	{#if g && unfinished > 0}
		<p class="none">
			{t.report.noRisksYet(
				g.pending.map((p) => sectionName(p.section, t)),
				g.notRun.map((n) => sectionName(n.section, t))
			)}
		</p>
	{:else}
		<p class="none">{t.report.noRisks}</p>
	{/if}
{/snippet}

<div class="report-root" data-report bind:this={root}>
	{#if view.stale}
		<p class="stale" role="status">
			<Icon name="info" />
			<span>{t.report.stale}</span>
		</p>
	{/if}

	{#if view.result.kind === 'Failed'}
		<Failure error={view.result.value} input={view.input} mode="pro" {onrequest} {onexample} />
	{:else if view.result.kind === 'Transaction'}
		<TxLookup lookup={view.result.value as never} {onchain} />
	{:else if report && g}
		<!-- The parts still checked as the steps count them (◌), and what waits on the reader. -->
		<p class="sr-only" aria-live="polite" data-testid="report-status">
			{layerWordsOf(i18n.code, perspectiveOf(report)).status(
				reportStatus(report, pendingSteps(report))
			)}
		</p>

		{#snippet picker()}
			{#if mined}
				<!-- A transaction entered by its hash: the moment owns the state (no "state at" chip). -->
				<MomentSwitch {mined} {onmoment} />
			{:else if at && onat}
				<!-- A historical state in effect: said, and dropped in one press (the form's field sets it). -->
				<p class="at-chip" data-testid="at-chip">
					<span>{atText}</span>
					<button
						type="button"
						onclick={onat}
						title={t.report.atClear}
						aria-label={t.report.atClear}><Icon name="close" size={13} /></button
					>
				</p>
			{/if}
			<NetworkPicker {report} {view} {onchain} />
		{/snippet}
		<!-- Contract 6: one page. The overview, then the four layers, then the raw data and checks. -->
		<Overview
			{report}
			{g}
			recorded={chainOrigin === 'recorded'}
			chainId={chainOf}
			chainTag={view.chain && !requestHasChain(view.input) ? chainOrigin : null}
			onnetwork={onchain && chainOrigin !== 'recorded' ? () => onchain({ chain: '' }) : undefined}
			onlayer={(k, sources) => {
				highlight = sources;
				void layersView?.reveal(k);
			}}
			below={picker}
			bind:shown={shownCard}
			{example}
		/>
		<!-- The AI's reading: right under the card, on its own surface, apart from what was checked. -->
		<AiBlock {report} {explainer} reveal={revealEvidence} {recordedNote} />
		<!-- Contract 7: the card, then the numbered steps; nothing else on the page. -->
		<Layers
			bind:this={layersView}
			{report}
			{embedded}
			bind:open={openLayers}
			{highlight}
			{log}
			recorded={chainOrigin === 'recorded'}
			compareHeadline={layerWordsOf(i18n.code, perspectiveOf(report)).compareHead(
				compareRows.length
			)}
		>
			{#snippet compare()}
				<!-- ⑤ What your wallet should show, value by value; then the raw request. -->
				<p class="compare-lede" data-testid="compare-lede">{t.details.compareLede}</p>
				<!-- First what a wallet's confirmation screen shows (D8): whom, how much, which token. -->
				{#if shownCard?.wallet.length}
					<dl class="compare-rows" data-testid="compare-wallet">
						{#each shownCard.wallet as row, i (i)}<div>
								<dt>{row.label}</dt>
								<dd lang="en" class:mono={!!row.address}>{row.value}</dd>
							</div>{/each}
					</dl>
					{#if compareRows.length}<p class="compare-lede" data-testid="compare-technical">
							{t.details.compareTechnical}
						</p>{/if}
				{/if}
				{#if compareRows.length}
					<dl class="compare-rows" data-testid="compare-rows">
						{#each compareRows as row (row.n ? `${row.key}-${row.n}` : row.key)}<div>
								<dt>
									{row.n ? `${t.details.compareCall(row.n)} · ` : ''}{t.details.compareKey[row.key]}
								</dt>
								{#if row.bytes != null}<dd>{partyWordsOf(i18n.code).compare.bytes(row.bytes)}</dd>
								{:else if row.value !== 'not set' && THIRD_KEYS.has(row.key)}{@const q = rowOfKey(
										i18n.code
									).quotes}<dd>
										<!-- The request's own words (a domain's name, a type, a message): framed as
										     a third party's, escapes for hidden characters (u23 F4). -->
										{q[0]}<Third
											text={row.value}
											max={240}
											collapse
										/>{q[1]}
									</dd>{:else}<dd lang="en" class:mono={/^0x/.test(row.value)}>
										{row.value === 'not set'
											? t.details.notSet
											: row.key === 'nonce'
												? nonceText(row.value, i18n.code)
												: row.value}
									</dd>{/if}
							</div>{/each}
					</dl>
				{/if}
				{#if compareRows.some((r) => r.key === 'callTo')}<p
						class="compare-lede"
						data-testid="compare-upgrade"
					>
						{t.details.compareUpgrade}
					</p>{/if}
				<!-- The request's digests (ERC-8213), each with what to compare it with on the wallet. -->
				<CompareDigests {report} />
				<details class="raw-row" data-testid="raw-row" bind:open={rawRowOpen}>
					<summary>{layerWordsOf(i18n.code).raw}</summary>
					{#if rawRowOpen && view.input.trim()}
						<div class="raw-body" id="{P}details"><RawRequest request={view.input} /></div>
					{/if}
				</details>
				<!-- Only for a link that asks for it (`?view=full`): the core's report, as it states it. -->
				{#if LEGACY && fullAsked}{@render fullReport()}{/if}
			{/snippet}
		</Layers>
	{/if}
</div>

{#snippet fullReport()}
	{#if report && g}
		<article
			class="report"
			data-view="full"
			aria-labelledby="{P}classification"
			data-testid="report"
		>
			<header class="head">
				<p class="eyebrow" aria-hidden="true">{t.report.classification}</p>
				<div class="title-row">
					<h2
						id="{P}classification"
						class="kind"
						data-ev={ev('Request', 'Kind of request', report.kind)}
					>
						<span class="sr-only">{t.report.classificationPrefix}</span><span lang="en"
							>{report.kind}</span
						>
					</h2>
				</div>
				<p class="method"><code>{report.method}</code></p>
				<div class="scope-wrap">
					<OriginalMark />
					<p
						class="scope"
						lang="en"
						data-testid="scope"
						data-ev={ev('Request', 'Scope', report.scope)}
					>
						{report.scope}
					</p>
				</div>
				{#if g.pending.length > 0}
					<div class="progress" aria-hidden="true">
						<span class="bar"></span>
						<span class="label"
							>{t.report.stillChecking(g.pending.map((p) => sectionName(p.section, t)))}</span
						>
					</div>
				{/if}
				<nav class="toc" aria-label={t.report.sections}>
					<a href="#{P}s-signing"
						><span>1</span>{perspectiveOf(report) === 'observer'
							? t.report.part.sent
							: t.report.part.signing}</a
					>
					<a href="#{P}s-now"><span>2</span>{t.report.part.now}</a>
					<a href="#{P}s-later"><span>3</span>{t.report.part.later}</a>
					<a href="#{P}s-unknown"><span>4</span>{t.report.part.unknown}</a>
					<a href="#{P}s-evidence"><span>5</span>{t.report.part.evidence}</a>
				</nav>
			</header>

			<!-- 1 · What you are signing -->
			<section class="part" id="{P}s-signing" aria-labelledby="{P}h-signing">
				<h2 id="{P}h-signing" class="part-h">
					<span class="num">1</span>{perspectiveOf(report) === 'observer'
						? t.report.part.sent
						: t.report.part.signing}
				</h2>

				<div class="group">
					<h3 class="group-h">{t.report.factsFromRequest}</h3>
					<FactList facts={report.facts} at={{ section: 'Request' }} />
				</div>

				{#if sig}
					<div class="group">
						<h3 class="group-h">{t.report.whatIsSigned}</h3>
						{#if sig.facts.length === 0}
							<p class="none">{t.report.notComputed}</p>
						{:else}
							<FactList facts={sig.facts} at={{ section: 'Signature' }} />
						{/if}
					</div>
				{/if}

				{#each renderings as { section, index } (index)}
					<div class="group">
						<h3 class="group-h">
							{t.report.descriptorSays} <span class="where" lang="en">· {section.title}</span>
						</h3>
						{#if section.status.kind === 'Pending'}
							<Pending step={section.status.step} lines={2} />
						{:else if section.display}
							<Rendering display={section.display} section={section.title} />
						{:else}
							<p class="none">
								{t.report.noRendering}
								<button
									type="button"
									class="link"
									onclick={() => root && ctx.revealPanel(root, `readable-${index}`)}
									>{t.report.seeWhy}</button
								>
							</p>
						{/if}
					</div>
				{/each}

				{#if report.inferences.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.inferences}</h3>
						<FindingList items={report.inferences} at={{ section: 'Request' }} />
					</div>
				{/if}
			</section>

			<!-- 2 · What it does now -->
			<section class="part" id="{P}s-now" aria-labelledby="{P}h-now">
				<h2 id="{P}h-now" class="part-h"><span class="num">2</span>{t.report.part.now}</h2>
				{#if g.effects.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.effects}</h3>
						<FindingList
							items={g.effects}
							at={g.effects.map((e) => e.at)}
							origins={g.effects.map((e) => e.origin)}
							tone="effect"
						/>
					</div>
				{/if}
				{#if report.simulation}
					<div class="group">
						<h3 class="group-h">{t.report.simulation}</h3>
						<SimSummary section={report.simulation} />
					</div>
				{/if}
				{#if nowEmpty}
					<p class="none">{t.report.nowEmpty}</p>
				{/if}
			</section>

			<!-- 3 · What it lets others do later -->
			<section class="part" id="{P}s-later" aria-labelledby="{P}h-later">
				<h2 id="{P}h-later" class="part-h"><span class="num">3</span>{t.report.part.later}</h2>
				{#if sig}
					<div class="group">
						<h3 class="group-h">{t.report.permissions}</h3>
						{#if sig.grants.length === 0}
							<p class="none">{t.report.noneInterpreted}</p>
						{:else}
							<div class="grants">
								{#each sig.grants as grant, i (i)}
									{@const at = { section: `Signature: ${grant.title}` }}
									<article class="grant">
										<h4 lang="en">{grant.title}</h4>
										<FactList facts={grant.rows} {at} />
										<p
											class="meaning"
											lang="en"
											data-ev={ctx.id(at, grant.meaning.title, grant.meaning.detail)}
										>
											<strong>{grant.meaning.title}</strong><span class="sr-only">{SEP}</span>
											<span class="detail"><Text text={grant.meaning.detail} /></span>
											<Provenance basis={grant.meaning.basis} />
										</p>
									</article>
								{/each}
							</div>
						{/if}
					</div>
				{/if}

				{#if chainFindings.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.chainShows}</h3>
						<FindingList
							items={chainFindings}
							at={{ section: 'Read from the chain' }}
							origins={chainFindings.map(() => PANEL.chain)}
						/>
					</div>
				{/if}

				{#if hooks.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.hooks}</h3>
						<ul class="hooks">
							{#each hooks as hook, i (i)}
								{@const label = `Hook ${hook.phase === 'pre' ? 'before the trades' : hook.phase === 'post' ? 'after the trades' : hook.phase}`}
								<li
									data-ev={ev(
										'App data',
										label,
										`target ${hook.target}; gas limit ${hook.gas_limit}; call data ${hook.data}${hook.dapp_id ? `; from ${hook.dapp_id}` : ''}`
									)}
								>
									<p class="hook-h">
										<strong
											>{hook.phase === 'pre' ? t.report.hookBefore : t.report.hookAfter}</strong
										>
										<Value value={hook.target} what={t.common.hookTarget} />
									</p>
									<p class="hook-d">
										{t.report.hookLine(hook.gas_limit)}
										<Value
											value={hook.data}
											what={t.common.callData}
										/>{#if hook.dapp_id}{t.report.hookFrom(hook.dapp_id)}{/if}
									</p>
									{#if hook.findings.length > 0}
										<FindingList
											items={hook.findings}
											at={{ section: 'App data', prefix: `${label}: ` }}
											origins={hook.findings.map(() => PANEL.appData)}
										/>
									{/if}
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				<div class="group">
					<h3 class="group-h">{t.report.risks}</h3>
					{#if g.risks.length === 0}
						{@render noRisks()}
					{:else}
						<FindingList
							items={g.risks}
							at={g.risks.map((r) => r.at)}
							origins={g.risks.map((r) => r.origin)}
							tone="risk"
						/>
					{/if}
				</div>
			</section>

			<!-- 4 · What remains unknown -->
			<section class="part unknown" id="{P}s-unknown" aria-labelledby="{P}h-unknown">
				<h2 id="{P}h-unknown" class="part-h"><span class="num">4</span>{t.report.part.unknown}</h2>
				<p class="lede">{t.report.unknownLede}</p>

				{#if g.pending.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.notFinished}</h3>
						<ul class="notrun">
							{#each g.pending as p (p.origin.panel + p.section)}
								<li data-ev={ev(p.section, p.label, p.evText)}>
									<span class="dot" aria-hidden="true"></span>
									<span
										><strong>{sectionName(p.section, t)}</strong>{colonOf(i18n.code)}
										{#if stepText(p.evText, i18n.code)}{stepText(p.evText, i18n.code)}{:else}<span
												lang="en">{p.evText}</span
											>{/if}</span
									>
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				{#if g.notRun.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.notCheckedHeading}</h3>
						<ul class="notrun">
							{#each g.notRun as n (n.origin.panel + n.section)}
								<li data-ev={ev(n.section, n.label, n.evText)}>
									<Icon name="inconclusive" size={14} />
									<span
										><strong>{sectionName(n.section, t)}</strong>{colonOf(i18n.code)}{notRunText(
											n,
											t
										)}
										{#if n.reason === 'noChain'}<span class="muted">{hint}</span>{/if}</span
									>
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				{#if g.unknowns.length > 0}
					<div class="group">
						<h3 class="group-h">{t.report.undetermined}</h3>
						<FindingList
							items={g.unknowns}
							at={g.unknowns.map((u) => u.at)}
							origins={g.unknowns.map((u) => u.origin)}
							tone="unknown"
						/>
					</div>
				{/if}

				{#if g.unknowns.length + g.notRun.length + g.pending.length === 0}
					<p class="none">{t.report.nothingUnknown}</p>
				{/if}
			</section>

			<!-- 5 · Evidence -->
			<section class="part evidence" id="{P}s-evidence" aria-labelledby="{P}h-evidence">
				<div class="ev-head">
					<h2 id="{P}h-evidence" class="part-h">
						<span class="num">5</span>{t.report.part.evidence}
					</h2>
					<button
						type="button"
						class="btn small quiet"
						onclick={() => panelIds.forEach((id) => ctx.setOpen(id, !allOpen))}
						>{allOpen ? t.report.collapseAll : t.report.expandAll}</button
					>
				</div>
				<p class="lede">{t.report.evidenceLede}</p>

				<div class="panels">
					<Panel id="request" title={t.report.request}>
						{#snippet meta()}
							{t.report.requestMeta(
								report.facts.length,
								report.risks.length,
								report.effects.length,
								report.inferences.length
							)}
						{/snippet}
						<div data-testid="request">
							<Findings
								facts={report.facts}
								risks={report.risks}
								effects={report.effects}
								inferences={report.inferences}
								factsTitle={t.report.factsFromRequest}
								level={4}
								section="Request"
							/>
						</div>
					</Panel>

					{#if report.signature}
						<Signature section={report.signature} />
					{/if}

					{#if report.simulation}
						<Simulation section={report.simulation} />
					{/if}

					{#each report.contracts as contract, i (i)}
						<ContractPanel {contract} index={i} />
					{/each}

					{#each report.readable as section, i (i)}
						<ReadablePanel {section} index={i} />
					{/each}
				</div>
			</section>
		</article>
	{/if}
{/snippet}

<style>
	.scope-wrap {
		display: grid;
		justify-items: start;
	}
	.report-root {
		display: grid;
		gap: var(--space-5);
		min-width: 0;
	}
	.stale {
		display: flex;
		gap: 0.6rem;
		align-items: flex-start;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--basis-claim-line);
		border-radius: var(--radius);
		background: var(--basis-claim-bg);
		color: var(--basis-claim);
		font-size: var(--text-sm);
		font-weight: 560;
	}
	.stale :global(.icon) {
		margin-top: 0.15rem;
	}
	.at-chip {
		display: inline-flex;
		align-items: center;
		justify-self: start;
		gap: 0.25rem;
		max-width: 100%;
		margin: 0;
		padding: 0.1rem 0.15rem 0.1rem 0.6rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
	}
	.at-chip button {
		display: inline-grid;
		flex: none;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--ink-3);
		cursor: pointer;
	}
	.at-chip button:hover {
		background: var(--surface);
		color: var(--ink);
	}

	.report {
		display: grid;
		gap: var(--space-7);
		min-width: 0;
	}
	.head {
		display: grid;
		gap: var(--space-3);
	}
	.title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-3) var(--space-5);
	}
	.kind {
		font-size: var(--text-2xl);
		font-weight: 680;
		letter-spacing: -0.022em;
	}
	.method code {
		display: inline-block;
		padding: 0.1rem 0.5rem;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.scope {
		max-width: var(--measure);
		padding: var(--space-3) var(--space-4);
		border-left: 3px solid var(--line-strong);
		background: var(--surface);
		border-radius: 0 var(--radius) var(--radius) 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
		line-height: 1.6;
	}
	.progress {
		display: grid;
		gap: 0.45rem;
	}
	.progress .bar {
		display: block;
		height: 3px;
		border-radius: 999px;
		background: linear-gradient(90deg, var(--accent) 0 30%, var(--accent-soft) 30% 100%);
		background-size: 200% 100%;
		animation: sweep 1.4s linear infinite;
	}
	@keyframes sweep {
		from {
			background-position: 100% 0;
		}
		to {
			background-position: -100% 0;
		}
	}
	.progress .label {
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.toc {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin-bottom: calc(-1 * var(--space-4));
	}
	.toc a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.25rem 0.65rem 0.25rem 0.3rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 600;
		text-decoration: none;
	}
	.toc a:hover {
		border-color: var(--line-strong);
		color: var(--ink);
	}
	.toc span,
	.num {
		display: inline-grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: var(--surface-2);
		color: var(--ink-3);
		font-size: var(--text-xs);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.part {
		display: grid;
		gap: 0;
		min-width: 0;
		scroll-margin-top: 5rem;
	}
	.part-h {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		font-size: var(--text-xl);
		font-weight: 660;
		letter-spacing: -0.018em;
		padding-bottom: var(--space-3);
		border-bottom: 1px solid var(--line);
	}
	.num {
		width: 1.75rem;
		height: 1.75rem;
		font-size: var(--text-sm);
		background: var(--ink);
		color: var(--ink-inverse);
	}
	.lede {
		margin-top: var(--space-3);
		color: var(--ink-3);
		font-size: var(--text-sm);
		max-width: var(--measure);
	}
	.part > .none {
		margin-top: var(--space-4);
	}
	.where {
		font-weight: 500;
		color: var(--ink-3);
		overflow-wrap: anywhere;
	}

	.grants {
		display: grid;
		gap: var(--space-4);
	}
	.grant {
		padding: var(--space-4) var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-sm);
	}
	.grant h4 {
		margin-bottom: var(--space-3);
		font-size: var(--text-md);
	}
	.meaning {
		display: grid;
		gap: 0.3rem;
		margin-top: var(--space-3);
		padding-top: var(--space-3);
		border-top: 1px dashed var(--line-strong);
	}
	.meaning .detail {
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}

	.hooks {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-3);
	}
	.hooks > li {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.hook-h {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
	}
	.hook-d {
		color: var(--ink-2);
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
	}

	.unknown {
		padding: var(--space-5);
		border: 1.5px dotted var(--basis-inconclusive-line);
		border-radius: var(--radius-lg);
		background: color-mix(in oklab, var(--basis-inconclusive-bg) 35%, var(--bg));
	}
	.notrun {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}
	.notrun li {
		display: flex;
		gap: 0.6rem;
		align-items: baseline;
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.notrun :global(.icon) {
		color: var(--basis-inconclusive);
		transform: translateY(0.15rem);
	}
	.notrun .muted {
		display: block;
		font-size: var(--text-sm);
	}
	.dot {
		flex: none;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--accent);
		animation: pulse 1.2s ease-in-out infinite;
	}
	@keyframes pulse {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 1;
		}
	}

	.ev-head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4);
		border-bottom: 1px solid var(--line);
	}
	.ev-head .part-h {
		border-bottom: 0;
	}
	.ev-head .btn {
		margin-bottom: var(--space-2);
	}
	.panels > :global(*),
	.report > :global(*) {
		min-width: 0;
	}
	.panels {
		display: grid;
		gap: var(--space-3);
		margin-top: var(--space-4);
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	@media (max-width: 40rem) {
		.report {
			gap: var(--space-6);
		}
		.kind {
			font-size: var(--text-xl);
		}
		.unknown {
			padding: var(--space-4);
			margin: 0 calc(-1 * var(--space-2));
		}
	}
	.compare-lede {
		margin: 0 0 var(--space-3);
		color: var(--ink-2);
		font-size: var(--text-sm);
		line-height: 1.5;
		max-width: var(--measure);
	}
	.compare-rows {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.3rem var(--space-4);
		margin: 0 0 var(--space-3);
		font-size: var(--text-sm);
	}
	.compare-rows div {
		display: contents;
	}
	.compare-rows dt {
		color: var(--ink-3);
	}
	.compare-rows dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.compare-rows .mono {
		font-family: var(--font-mono);
	}
	.raw-row {
		margin-top: var(--space-3);
	}
	.raw-row > summary {
		cursor: pointer;
		color: var(--ink-2);
		font-size: var(--text-sm);
		font-weight: 600;
	}
	.raw-body {
		margin-top: var(--space-3);
		min-width: 0;
	}
	/* Given the room (Result.svelte widens on a wide screen): the card and the steps
	   in the main column, the AI's block beside them, kept in view. */
	@container result (min-width: 60rem) {
		.report-root {
			grid-template-columns: minmax(0, 40rem) minmax(16rem, 1fr);
			column-gap: var(--space-6);
			align-items: start;
		}
		.report-root > :global(*) {
			grid-column: 1;
		}
		.report-root > :global([data-testid='ai-block']) {
			grid-column: 2;
			grid-row: 1 / span 2;
			position: sticky;
			top: 5rem;
		}
	}
</style>
