<!--
	@component
	Contract 7: the numbered steps, each a row with its one-line conclusion,
	expanding in place (several may be open; `#facts`, `#simulation`… in the
	URL). Inside, first the step's digest — label left, value right, values
	that are things, each with the evidence grade of the datum it shows (from
	digest.ts, typed data only); then what this step could not establish,
	with its reason; then, collapsed, all of the step's statements as the core
	states them (wrapped, never cut), each with its grade and, on tap, its
	basis. While a step's parts are still checked, its head carries a small
	"checking" mark (◌); its headline reads "检查中…" only while it has nothing
	to show, and once it has content later refinements update it in place.
-->
<script lang="ts">
	import { stepText } from '../i18n/steps.ts';
	import { perspectiveOf } from './perspective.ts';
	import OriginalMark from '../OriginalMark.svelte';
	import { localTimeOf } from '#lib/format/time.ts';
	import { onMount, tick } from 'svelte';
	import type { ArgNote, Report } from '#lib/core/inspect.ts';
	import Provenance from '#lib/components/Provenance.svelte';
	import Identicon from '../identity/Identicon.svelte';
	import TokenDisc from '../identity/TokenDisc.svelte';
	import Third from '../text/Third.svelte';
	import Unbroken from '../text/Unbroken.svelte';
	import MsgText from '../msg/Msg.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { colon } from '#lib/locale/numbers.ts';
	import { CORE_LANGUAGE } from './source.ts';
	import { short4, tag } from '#lib/brief/index.ts';
	import { chainLabel, displayName } from '#lib/identity/name.ts';
	import { readable } from '#lib/format/amount.ts';
	import { localClock } from '#lib/format/time.ts';
	import { coreTitle } from '#lib/brief/titles/index.ts';
	import {
		LAYERS,
		callHeadingOf,
		layersOf,
		type Layer,
		type LayerKey,
		type Row
	} from './layers.ts';
	import {
		SteadyHeadlines,
		inspectionKey,
		layerFormatOf,
		layerWordsOf,
		stepHasContent
	} from './headlines.ts';
	import { amountShown } from '#lib/format/gist-amount.ts';
	import { gradeOf, overviewWordsOf, type Grade, type Mark } from './words.ts';
	import { markOfBasis, markOfProfileLine, markOfRow, undetermined } from './marks.ts';
	import Icon from '../Icon.svelte';
	import {
		argNoteOf,
		digestOf,
		inferredBecause,
		inferredText,
		partiesOf,
		pendingSteps,
		profileGroups,
		shownAmount,
		viewChoices,
		type CallViews,
		type DigestGroup,
		type DigestRow,
		type DigestValue,
		type PartyTag,
		type PartyView,
		type ProfileLine,
		type ProfileValue,
		type StepKey,
		type ViewKey
	} from './digest.ts';
	import { partyWordsOf, tagAnswered } from './party-words.ts';
	import { detailMore } from './details.ts';
	import { cleaningText } from './card.ts';
	import { GAPS, stepLayers, stepState, wordRow } from './rows.ts';
	import CopyButton from '../CopyButton.svelte';
	import Rendering from '#lib/components/Rendering.svelte';
	import { resolve } from '$app/paths';
	import ArgTable from '../summary/ArgTable.svelte';
	import { shownLogos, useChain } from '../identity/logos.svelte.ts';
	import { useReport } from '../report/context.svelte.ts';
	import { requestHasChain } from '../report/network.ts';
	import { positionText } from '../report/position.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import { copyText } from '../announce.svelte.ts';
	import { ETHEREUM_DATA } from '#lib/hosts.ts';
	import TermsLine from '../summary/TermsLine.svelte';
	import TapNote from '../text/TapNote.svelte';

	let {
		report,
		embedded = false,
		open = $bindable([]),
		highlight = [],
		ai,
		compare,
		compareHeadline = '',
		log = [],
		recorded = false
	}: {
		report: Report;
		embedded?: boolean;
		/** The open layers. */
		open?: (LayerKey | 'compare')[];
		/** The report statements (by title) the overview's line rests on: highlighted where they are. */
		highlight?: string[];
		/** Step ④'s AI block (always in sight under its head: one line before sign-in). */
		ai?: import('svelte').Snippet;
		/** Step ⑤, checking with the wallet: its body, and its one-line conclusion. */
		compare?: import('svelte').Snippet;
		compareHeadline?: string;
		/** The checks' log, with when: each step shows its own entries on asking. */
		log?: { at: number; section: string; step: string; panel?: string }[];
		/** A showcase recording: an answer that does not say its day was given when it was recorded. */
		recorded?: boolean;
	} = $props();

	/** The four checks, numbered; what is not known is stated inside the step it belongs to. */
	const STEPS = ['facts', 'simulation', 'declarations', 'interpretation'] as const;
	const NUM = ['①', '②', '③', '④', '⑤'];
	const SP = ' ';
	/** The data service, by its name ("ethereum-data"), as a row's label. */
	const DATA_HOST = new URL(ETHEREUM_DATA).host.split('.')[0];
	/** A log entry's step, by the panel that wrote it (typed: the gathered part's origin). */
	const stepOfLog = (e: { panel?: string }) =>
		e.panel === 'simulation'
			? 'simulation'
			: e.panel?.startsWith('contract-') || e.panel?.startsWith('readable-')
				? 'declarations'
				: 'facts';
	/** Whom the words address: the signer, or a reader of a transaction entered by its hash. */
	const perspective = $derived(perspectiveOf(report));
	const w = $derived(layerWordsOf(i18n.code, perspective));
	const dw = $derived(w.digest);
	const ow = $derived(overviewWordsOf(i18n.code, perspective));
	const sm = $derived(simpleOf(i18n.code));
	const intl = $derived(i18n.locale.intl);
	const chain = useChain();
	const ctx = useReport();
	/** Logos drawn on this page come from the data service's token list: a claim, said so. */
	const listed = $derived([...shownLogos].some((k) => k.startsWith(`${chain()}:`)));
	const layers = $derived(stepLayers(report, layersOf(report)));
	const digest = $derived.by(() => {
		const view = ctx?.view;
		return digestOf(report, {
			chainId: chain(),
			chosen: !!view && !!view.chain && !requestHasChain(view.input),
			chains: (view as { chains?: never[] } | undefined)?.chains ?? [],
			dataHost: DATA_HOST,
			listed,
			perspective
		});
	});
	const pending = $derived(pendingSteps(report));
	/** Each step's headline over this inspection's renders: never back to "checking" once shown. */
	const steady = new SteadyHeadlines();
	const inspection = $derived(
		inspectionKey(
			report,
			ctx?.view as { input?: string; chain?: string; at_block?: string } | undefined
		)
	);
	const pw = $derived(partyWordsOf(i18n.code));
	/** Every party with a card: the core's tags, its profile, what the lists say (step ①). */
	const parties = $derived.by(() =>
		partiesOf(report, {
			chainId: chain(),
			chains: (ctx?.view as { chains?: never[] } | undefined)?.chains ?? []
		})
	);
	const partyAt = (address: string | undefined) =>
		address ? parties.find((p) => p.address.toLowerCase() === address.toLowerCase()) : undefined;
	/** Parties step ① has no contract group for (accounts): a group of their own. */
	const otherParties = $derived(
		parties.filter(
			(p) =>
				(p.tags.length || p.profile || p.noProfile || p.lists) &&
				!digest.facts.some(
					(g) => g.kind === 'contract' && g.address?.toLowerCase() === p.address.toLowerCase()
				)
		)
	);
	/** The view chosen for each call (by its index in `Report.views`); else its first present. */
	let chosenView: Record<number, ViewKey> = $state({});
	const callViews = (k: number | null | undefined): CallViews | null =>
		k == null ? null : ((report as { views?: CallViews[] }).views?.[k] ?? null);
	/** The arguments of a call shown in its ABI view: the digest's (with their typed notes). */
	const argsOfView = (k: number) =>
		[...digest.facts, ...digest.interpretation]
			.flatMap((g) => g.rows)
			.find((r) => r.argsInView && r.view === k)?.args;
	let detail: string | null = $state(null);
	/** A long list's rest, opened in place. */
	let listOpen: Record<string, boolean> = $state({});
	/** Each step's "all statements", open or not. */
	let allOpen: Record<string, boolean> = $state({});
	/** The headlines' format: the chain's own native coin (the report's typed chain), not "ETH". */
	const format = $derived(
		layerFormatOf(
			report,
			chain(),
			(ctx?.view as { chains?: never[] } | undefined)?.chains ?? [],
			i18n.code,
			intl
		)
	);
	/** A step's state marks (a value's grade is GradeMark, on the card). */
	const MARKS = {
		established: '●',
		toRead: '◐',
		checking: '◌'
	} as const;

	onMount(() => {
		// `#facts`, `#simulation`…: open in the link.
		const wanted = location.hash
			.slice(1)
			.split('&')
			.filter((k) => [...LAYERS, 'compare'].includes(k));
		if (wanted.length) open = wanted as (LayerKey | 'compare')[];
	});
	$effect(() => {
		const keys = open;
		if (embedded) return;
		const rest = location.hash
			.slice(1)
			.split('&')
			.filter((k) => k && ![...LAYERS, 'compare'].includes(k));
		const next = [...rest, ...keys];
		const hash = next.length ? `#${next.join('&')}` : '';
		if (hash !== location.hash)
			history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
	});
	const toggle = (k: LayerKey | 'compare') => {
		open = open.includes(k) ? open.filter((x) => x !== k) : [...open, k];
	};
	/** Open a layer and bring the rows a line rests on into view. */
	export async function reveal(key: LayerKey) {
		// What is not known sits in its step now (Contract 7): the request's by default.
		const k = key === 'unknown' ? 'facts' : key;
		if (!open.includes(k)) open = [...open, k];
		await tick();
		const sel = `[data-layer="${k}"] [data-highlight="true"]`;
		let hit = document.querySelector(sel);
		// Only among the step's statements: open them.
		if (!hit && highlight.length && !allOpen[k]) {
			allOpen[k] = true;
			await tick();
			hit = document.querySelector(sel);
		}
		(hit ?? document.querySelector(`[data-layer="${k}"]`))?.scrollIntoView({
			block: 'nearest',
			behavior: 'smooth'
		});
	}

	/** A highlighted statement (by its title, or its key) is one a digest row summarises. */
	const lit = (keys: string[] | undefined) =>
		!!keys?.length &&
		highlight.some((h) => keys.includes(h) || keys.includes(h.split('\u0001')[1]));

	/** The core's typed note on an argument, said. */
	const argNote = (n: unknown): string | null => {
		if (!n || typeof n !== 'object') return typeof n === 'string' ? n : null;
		const v = argNoteOf(n as ArgNote);
		if (v.you) return dw.argYou;
		// An interpretation of the number: said with its grade.
		if (v.lowBitsSender) return `${dw.lowBitsSender} · ${ow.grade.interpretation}`;
		if (v.inferred)
			return `${inferredText(v.inferred, intl)} · ${ow.grade.interpretation}${colon(i18n.tag)}${inferredBecause(v.inferred, i18n.code, perspective)}`;
		return v.named ?? v.utc ?? (n as { short?: string }).short ?? null;
	};
	const subject = (s: string) => (w.subject as Record<string, string>)[s] ?? s;
	/**
	 * A group's heading: its contract's name; else, for a call the core titles "<kind>: 0x… on
	 * chain N", the kind of request, the short address and the chain's name in the page's language.
	 */
	const groupHeading = (g: Layer['groups'][number]): { text: string; lang: string } => {
		if (g.name) return { text: g.name, lang: 'en' };
		const h = callHeadingOf(g.headingMsg, i18n.code, intl);
		if (h) {
			const on = h.chain ? ` · ${chainLabel(h.chain, i18n.code)}` : '';
			return { text: `${h.what} · ${short4(h.address)}${on}`, lang: intl };
		}
		const m = /^(.+): (0x[0-9a-fA-F]{40})(?: on chain (\d+))?$/.exec(g.subject);
		if (!m) return { text: subject(g.subject), lang: intl };
		const kind = coreTitle(m[1], i18n.code, intl);
		const what = kind.original ? w.subject.call : kind.text;
		const on = m[3] ? ` · ${chainLabel(m[3], i18n.code)}` : '';
		return { text: `${what} · ${short4(m[2])}${on}`, lang: intl };
	};
	const nameOf = (text: string, identity: string | null | undefined) =>
		displayName(text, i18n.code, identity);
	const word = (v: Extract<DigestValue, { kind: 'word' }>) => {
		const x = dw.word[v.word];
		return typeof x === 'function' ? x(v.channel ?? null) : x;
	};
	const signed = (text: string) => {
		const v = readable(text, intl).full;
		return /^[+\-−]/.test(v) ? v.replace(/^-/, '−') : `+${v}`;
	};
	const network = (id: string, name: string | null) => (name ? `${name} · ${id}` : id);
	/** A mark's word (事实 · 模拟 · 声明 · 推断): marks.ts says which a row shows. */
	const markWord = (m: Mark | null | undefined) => (m ? ow.grade[m] : null);
	/** An undetermined statement's chip: the basis's short word, a capital first in English. */
	const notCertain = $derived(
		i18n.t.basis.short.Inconclusive.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase(intl))
	);
	/** A view's grade by its basis (an inconclusive one has none). */
	const gradeOfBasisLocal = (b: unknown): Grade | null =>
		b && (b as { kind?: string }).kind !== 'Inconclusive' ? gradeOf(b) : null;
	const VIEW_KEYS: ViewKey[] = ['descriptor', 'abi', 'raw'];
	/** A transaction hash, cut to its ends (copyable whole). */
	const shortHash = (h: string) => (h.length > 14 ? `${h.slice(0, 8)}…${h.slice(-6)}` : h);
	/**
	 * A registry descriptor's file and registry, typed (`DescriptorProvenance.file`, `.registry`), for
	 * the view whose path the core states as a sentence ("… in the official registry").
	 */
	const registryFile = (path: string) => {
		const d = (
			((report as { overview?: { what?: { slots?: unknown[] } } | null }).overview?.what?.slots ??
				[]) as { kind?: string; call?: { provenance?: Record<string, unknown> } }[]
		).find((x) => x.kind === 'Described' && x.call?.provenance?.path === path)?.call?.provenance;
		return typeof d?.file === 'string'
			? { file: d.file, official: tag(d.registry) === 'Official' }
			: null;
	};
	/**
	 * The file to show: the typed one, else the core's path only when it is a path (a sentence such
	 * as "… in the official registry" is never shown as a file name: nothing then).
	 */
	const registryFileName = (path: string) =>
		registryFile(path)?.file ??
		(/^[\w.@-]+(?:\/[\w.@-]+)+$/.test(path.trim()) ? path.trim() : null);
	/** Inside the steps, "answered then" is each step's one caption (`stepAnswered`), not per row. */
	const captioned = true;
	/** Each step's first "answered today, not at block N" (its parties' lines, its statements). */
	const stepAnswered = $derived.by(() => {
		const out: Partial<Record<LayerKey, NonNullable<Row['answered']>>> = {};
		for (const k of STEPS) {
			const L = layers[k];
			const rows = [...L.groups.flatMap((g) => g.rows), ...L.generic];
			const fromParties =
				k === 'facts'
					? parties.flatMap((p) => [
							p.lists?.answered,
							...(p.profile?.lines.map((l) => l.answered) ?? []),
							...(p.profile?.deployer?.lines.map((l) => l.answered) ?? [])
						])
					: [];
			const a = [...fromParties, ...rows.map((r) => r.answered)].find((x) => !!x);
			if (a) out[k] = a;
		}
		return out;
	});
</script>

<!-- A party: its identicon and name on one line, the short address after them in muted mono
     (a tap copies it when `copy`), wrapping only when the line is full. -->
{#snippet who(
	address: string,
	name: string | null | undefined,
	identity: string | null | undefined,
	copy = false,
	cls = ''
)}
	<span class="addr who" title={address}
		><span class="who-head"
			><Identicon {address} size={16} />{#if name}<span
					class="pname {cls}"
					lang={identity === 'KnownProtocol' ? intl : 'en'}
					><Third
						text={nameOf(name, identity)}
						max={48}
						lang={identity === 'KnownProtocol' ? intl : 'en'}
					/></span
				>{:else if copy}<button
					type="button"
					class="mono copy"
					lang="en"
					title={dw.copy}
					onclick={() => copyText(address, short4(address))}>{short4(address)}</button
				>{:else}<span class="mono" lang="en"><Unbroken text={short4(address)} /></span>{/if}</span
		>{#if name}{#if copy}<button
					type="button"
					class="mono copy muted"
					lang="en"
					title={dw.copy}
					onclick={() => copyText(address, short4(address))}>{short4(address)}</button
				>{:else}<span class="mono muted" lang="en"><Unbroken text={short4(address)} /></span
				>{/if}{/if}</span
	>
{/snippet}

{#snippet value(v: DigestValue)}
	{#if v.kind === 'word'}<span class="w" class:glued={v.joined && /^[’']/.test(word(v))}
			><Unbroken text={word(v)} /></span
		>
	{:else if v.kind === 'eventDiff'}<span class="amt"
			>{#if v.symbol}<TokenDisc address={v.token} symbol={v.symbol} size={16} />{/if}<span
				><Unbroken text={dw.eventDiff(v)} /></span
			>{#if v.claim}<TapNote
					label={pw.claimMark}
					note={pw.claimTitle}
					cls="claim"
					testid="symbol-claim"
				/>{/if}</span
		>
	{:else if v.kind === 'quote'}<code class="quote" lang="en"
			>“<Third text={v.text} max={160} />”</code
		>
	{:else if v.kind === 'code'}<code lang="en"
			>{#each v.text.split(/(?<=[,(])/) as part, i (i)}{part}<wbr />{/each}</code
		>
	{:else if v.kind === 'name'}<span lang={v.identity === 'KnownProtocol' ? intl : 'en'}
			><Third
				text={nameOf(v.text, v.identity)}
				max={48}
				lang={v.identity === 'KnownProtocol' ? intl : 'en'}
			/></span
		>
	{:else if v.kind === 'address'}{@render who(v.address, v.name, v.identity)}{#if v.you}<span
				class="you">{dw.you}</span
			>{/if}
	{:else if v.kind === 'amount'}<span class="amt"
			>{#if v.symbol}<TokenDisc
					address={v.token}
					symbol={v.symbol}
					size={16}
				/>{/if}{#if v.amount}<span
					class="num"
					class:long={v.text.length > 24}
					title={readable(v.text, intl).full}>{shownAmount(v, intl, i18n.code)}</span
				>{:else if v.text}<!-- In the steps an amount is exact: every significant decimal. --><span
					class="num"
					class:long={v.text.length > 24}
					>{v.signed ? signed(v.text) : readable(v.text, intl).full}</span
				>{/if}{#if v.symbol}<Third text={v.symbol} cls="sym" />{/if}{#if v.claim}<TapNote
					label={pw.claimMark}
					note={pw.claimTitle}
					cls="claim"
					testid="symbol-claim"
				/>{/if}{#if v.cleaning && cleaningText(v.cleaning, i18n.code, intl)}<span
					class="cleaned"
					data-testid="symbol-cleaning">{cleaningText(v.cleaning, i18n.code, intl)}</span
				>{/if}</span
		>
	{:else if v.kind === 'number'}<span class="num">{readable(v.text, intl).full}</span>
	{:else if v.kind === 'block'}<span title={v.position.hash || undefined}
			><Unbroken text={positionText(v.position, sm, intl)} /></span
		>
	{:else if v.kind === 'network'}<span lang="en">{network(v.id, v.name)}</span>
	{:else if v.kind === 'count'}<span>{v.of === 'items' ? dw.items(v.n) : dw.statements(v.n)}</span>
	{:else if v.kind === 'list'}{@const key =
			JSON.stringify(v.items.length) + (v.items[0] as { token?: string })?.token}<span class="list"
			>{#each listOpen[key] ? v.items : v.items.slice(0, v.shown) as x, k (k)}{#if k < (listOpen[key] ? v.items.length : Math.min(v.items.length, v.shown)) - 1}<span
						class="item">{@render value(x)}<span class="sep" aria-hidden="true">·</span></span
					>{:else}{@render value(x)}{/if}{/each}{#if v.items.length > v.shown}<button
					type="button"
					class="more"
					data-testid="list-more"
					aria-expanded={!!listOpen[key]}
					onclick={() => (listOpen[key] = !listOpen[key])}
					>{listOpen[key] ? dw.less : dw.moreItems(v.items.length - v.shown)}</button
				>{/if}</span
		>
	{:else if v.kind === 'created'}<span
			><Unbroken text={dw.created(v.block ? readable(v.block, intl).full : null, v.at)} /></span
		>
	{:else if v.kind === 'creator'}<span class="addr" title={v.address}
			><span>{dw.creator}</span><Identicon address={v.address} size={16} /><span
				class="mono"
				lang="en"><Unbroken text={short4(v.address)} /></span
			></span
		>
	{:else if v.kind === 'txs'}<span>{dw.txs(Number(v.n))}</span>
	{/if}
{/snippet}

{#snippet digestRow(r: DigestRow, inClaims = false)}
	{@const m = markOfRow(r, inClaims)}
	{@const g = markWord(m)}
	<div
		class="d-row"
		class:pending={r.pending}
		data-digest={r.id}
		data-highlight={lit(r.keys) ? 'true' : undefined}
	>
		<span class="dk" lang={'party' in r.label ? 'en' : intl}>
			{#if 'owner' in r.label}{@const o = r.label.owner}<span class="owner" title={o.address}
					><Unbroken text={dw.assetsOf(o.safe, short4(o.address))} /></span
				>{:else}{'party' in r.label
					? r.label.party
					: 'claimant' in r.label
						? pw.claimant(r.label.claimant)
						: dw.label[r.label.word]}{/if}
		</span>
		<span class="dv">
			<span class="vals">
				<!-- Each value with the separator after it: a separator never lands alone on a line. -->
				{#each r.values as v, i (i)}{@const next =
						r.values[i + 1]}{#if next && !(next.kind === 'word' && next.joined)}<span class="item"
							>{@render value(v)}<span class="sep" aria-hidden="true">·</span></span
						>{:else}{@render value(v)}{/if}{/each}
			</span>
			{#if g && r.grade}<span
					class="g"
					data-grade={r.grade}
					data-mark={m}
					title={r.asRpc ? w.asRpc : undefined}>{g}</span
				>{/if}
		</span>
		{#if r.args?.length && !r.argsInView}
			<div class="d-args">
				<ArgTable
					full
					args={r.args.map((a) => ({
						name: a.name,
						ty: a.ty,
						value: a.value,
						you: a.you,
						lowBitsSender: a.lowBitsSender,
						named: a.named ?? null,
						note:
							a.utc ??
							(a.inferred
								? `${inferredText(a.inferred, intl)} · ${ow.grade.interpretation}${colon(i18n.tag)}${inferredBecause(a.inferred, i18n.code, perspective)}`
								: null)
					}))}
				/>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet digestGroup(gr: DigestGroup)}
	<div class="d-group" data-group={gr.kind}>
		{#if gr.kind === 'request'}
			<p class="subject">{dw.group.request}</p>
		{:else if gr.kind === 'contract' && gr.address}
			<p class="subject d-head">
				<span>{dw.group.contract}</span>
				{@render who(gr.address, gr.name, gr.identity, true, 'cname')}
			</p>
			{#if gr.proxyName && gr.name}
				<!-- A generic proxy named by its implementation: both names, whose claim each is. -->
				<p class="proxy-names quiet" data-testid="proxy-names">
					{pw.proxyNames(gr.name, gr.proxyName)}
				</p>
			{/if}
		{/if}
		{#if gr.kind === 'contract'}
			{@const party = partyAt(gr.address)}
			{#if party?.tags.length}{@render tags(party)}{/if}
		{/if}
		{#if gr.rows.length}
			<div class="d-rows">
				{#each gr.rows as r (r.id)}{@render digestRow(r, gr.kind === 'claims')}{/each}
			</div>
		{/if}
		{#if gr.kind === 'function' && gr.view != null}
			{@const v = callViews(gr.view)}
			{#if v}{@render views(
					v,
					gr.view,
					gr.rows.some((r) => 'word' in r.label && r.label.word === 'function')
				)}{/if}
		{/if}
		{#if gr.kind === 'contract'}
			{@const party = partyAt(gr.address)}
			{#if party}{@render profile(party)}{/if}
		{/if}
	</div>
{/snippet}

<!-- The core's tags for a party; one a list or a provider gave on an inspection of a past block
     says so in its detail (from the party's rows). -->
{#snippet tags(p: PartyView)}
	{@const list: PartyTag[] = p.tags}
	{@const answered = p.answered}
	{@const c = { pinned: recorded || p.pinned, recorded, asked: p.asked }}
	<ul class="tags" data-testid="party-tags">
		{#each list as t, i (i)}{@const asked = tagAnswered(t, answered)}
			<li data-answered={asked ? 'today' : undefined}>
				<!-- Its meaning on tap, not only on hover (u23 D7). -->
				<TapNote
					label={pw.tag(t, c)}
					note={[pw.tagTitle(t), asked ? pw.answered(asked, intl, recorded) : null]
						.filter(Boolean)
						.join(' · ') || undefined}
					cls={t.kind === 'OnBlockList' || t.kind === 'ProviderFlag' ? 'tag block' : 'tag'}
					tag={t.kind}
				/>
			</li>{/each}
	</ul>
{/snippet}

{#snippet pvalue(v: ProfileValue, pinned = false)}
	{#if v.kind === 'word'}<span>{pw.word[v.word]}</span>
	{:else if v.kind === 'address'}<span class="addr" title={v.address}
			><Identicon address={v.address} size={16} /><span class="mono" lang="en"
				><Unbroken text={short4(v.address)} /></span
			><CopyButton value={v.address} what={short4(v.address)} /></span
		>
	{:else if v.kind === 'bytes'}<span>{pw.bytes(readable(v.n, intl).full)}</span>
	{:else if v.kind === 'days'}<span title={pw.daysTitle(readable(v.block, intl).full)}
			>{pw.days(v.days, pinned)}</span
		>
	{:else if v.kind === 'block'}<span>{pw.block(readable(v.n, intl).full)}</span>
	{:else if v.kind === 'time'}<span>{localTimeOf(v.utc, intl)}</span>
	{:else if v.kind === 'tx'}<span class="addr" title={v.hash}
			><span class="mono" lang="en">{shortHash(v.hash)}</span><CopyButton
				value={v.hash}
				what={shortHash(v.hash)}
			/></span
		>
	{:else if v.kind === 'nonce'}<span lang="en">{pw.nonce(readable(v.n, intl).full)}</span>
	{:else if v.kind === 'txs'}<span>{pw.txs(Number(v.n), v.atLeast)}</span>
	{:else if v.kind === 'firstSeen'}<span class="addr" title={v.hash}
			><span>{pw.firstSeen}</span>{#if v.block}<span>{pw.block(readable(v.block, intl).full)}</span
				>{/if}{#if v.time}<span>{localTimeOf(v.time, intl)}</span>{/if}<span class="mono" lang="en"
				>{shortHash(v.hash)}</span
			><CopyButton value={v.hash} what={shortHash(v.hash)} /></span
		>
	{:else if v.kind === 'amount'}<span class="amt"
			>{#if v.token && v.symbol}<TokenDisc
					address={v.token}
					symbol={v.symbol}
					size={16}
				/>{/if}<span class="num" class:long={v.text.length > 24} title={readable(v.text, intl).full}
				>{v.raw
					? amountShown({ value: v.text, raw: true }, intl, i18n.code)
					: readable(v.text, intl).full}</span
			>{#if v.symbol}<Third text={v.symbol} cls="sym" />{:else if v.token}<span
					class="mono"
					lang="en"><Unbroken text={short4(v.token)} /></span
				>{/if}{#if v.like}<span class="hit" data-testid="like-listed">{pw.likeListed(v.like)}</span
				>{/if}</span
		>
	{:else if v.kind === 'unlisted'}<details class="nl" data-testid="unlisted-tokens">
			<summary><span>{pw.unlisted(v.tokens.length)}</span></summary>
			<span class="vals"
				>{#each v.tokens as t, k (k)}{#if k < v.tokens.length - 1}<span class="item"
							>{@render pvalue(t, pinned)}<span class="sep" aria-hidden="true">·</span></span
						>{:else}{@render pvalue(t, pinned)}{/if}{/each}</span
			>
		</details>
	{:else if v.kind === 'flag'}{#if !v.flag}<span data-flag={v.field}
				>{pw.goplusCreated(readable(v.answer, intl).full)}</span
			>{:else if v.flag.kind !== 'Other'}<span data-flag={v.flag.kind}
				>{pw.goplusFlag[v.flag.kind]}{#if v.answer !== '1'}<span lang="en">: {v.answer}</span
					>{/if}</span
			>{:else}<!-- A flag the core does not know: GoPlus's own name, as it is. --><code
				lang="en"
				data-flag="Other"
				>{v.flag.name}{#if v.answer !== '1'}: {v.answer}{/if}</code
			>{/if}
	{:else if v.kind === 'list'}<span class="hit" class:block={v.list === 'BlockList'}
			>{pw.list(v.list, v.title, v.publisher, v.label)}</span
		>
	{:else if v.kind === 'notLoaded'}<details class="nl">
			<summary
				><span class="gap">{pw.notLoaded(v.lists.map((x) => x.title).join(pw.listSep))}</span><span
					class="quiet why-ask">{pw.why}</span
				></summary
			>
			<ul class="nl-list">
				{#each v.lists as x, i (i)}<li>
						<span lang="en">{x.title}</span><span class="why" lang="en">{x.why}</span>
					</li>{/each}
			</ul>
		</details>
	{:else if v.kind === 'disagree'}<span>{pw.disagree(v.list, v.field, v.listed, v.elume)}</span>
	{:else if v.kind === 'core'}<span lang="en">{v.text}</span>
	{/if}
{/snippet}

<!-- A profile line; in a provider's group (`grouped`) who says it and when are its head's, not its own. -->
{#snippet pline(l: ProfileLine, pinned = false, grouped = false)}
	<!-- A provider's, an explorer's or a list's answer is a claim when not a fact (marks.ts). -->
	{@const m = markOfProfileLine(l)}
	{@const g = markWord(m)}
	<div class="d-row p-row" data-profile={l.key}>
		<span class="dk">{pw.label[l.key]}</span>
		<span class="dv">
			<span class="vals">
				{#if l.values.some((v) => v.kind === 'flag')}<span class="says">{pw.goplusSays}</span
					>{/if}{#each l.values as v, i (i)}{#if i < l.values.length - 1}<span class="item"
							>{@render pvalue(v, pinned)}<span class="sep" aria-hidden="true">·</span></span
						>{:else}{@render pvalue(v, pinned)}{/if}{/each}
				<!-- Not determined: why, by its typed reason. -->
				{#if l.gap}<span class="gap">{pw.gapLine(l.gap)}</span>{/if}
				{#if l.claimBy && !grouped}<span class="by"
						>{pw.claimBy(l.claimBy, l.claimHost ?? null)}</span
					>{/if}
				{#if l.answered && !grouped && !captioned}<span class="by answered" data-testid="answered"
						>{pw.answered(l.answered, intl, recorded)}</span
					>{/if}
			</span>
			{#if g && l.grade}<span class="g" data-grade={l.grade} data-mark={m}>{g}</span>{/if}
		</span>
	</div>
{/snippet}

{#snippet profile(p: PartyView)}
	{#if p.profile || p.noProfile || p.lists}
		{@const pinned = recorded || p.pinned}
		<!-- The long evidence (D8, round u23): folded under its head, so a step reads its result and
		     the request first; one tap (or Enter) opens it in place. -->
		<details class="profile" data-testid="party-profile">
			<summary class="p-head">
				<span>{pw.profile}</span>{#if p.profile?.atBlock}<span class="quiet"
						>{pw.atBlock(readable(p.profile.atBlock, intl).full)}</span
					>{/if}
			</summary>
			{#if p.profile}
				{@render pgroups(p.profile.lines, pinned)}
			{:else if p.noProfile}
				<div class="d-rows">
					<div class="d-row p-row" data-profile="none">
						<span class="dk">{pw.noProfile}</span>
						<span class="dv"
							><span class="vals"
								>{#if p.noProfile.pending}<span>{w.checking}</span>{:else if p.noProfile.why}<span
										class="quiet">{pw.gapLine(p.noProfile.why)}</span
									>{/if}</span
							></span
						>
					</div>
				</div>
			{/if}
			{#if p.lists}<div class="d-rows">{@render pline(p.lists, pinned)}</div>{/if}
			{#if p.profile?.deployer?.lines.length}
				{@const d = p.profile.deployer}
				<p class="p-head sub">
					<span>{pw.deployerOf}</span><span class="addr" title={d.address}
						><Identicon address={d.address} size={14} /><span class="mono" lang="en"
							>{short4(d.address)}</span
						></span
					>
				</p>
				{@render pgroups(d.lines, pinned)}
			{/if}
		</details>
	{/if}
{/snippet}

<!-- A profile's lines by who says them: its own, then each provider's under one head that says
     who and, on a past block, when it answered (once, not on every line). -->
{#snippet pgroups(lines: ProfileLine[], pinned: boolean)}
	{#each profileGroups(lines) as gr, i (i)}
		{#if gr.by}<p class="p-head by-head" data-testid="provider-head">
				<span class="by">{pw.claimBy(gr.by, gr.host)}</span>{#if gr.answered && !captioned}<span
						class="by answered"
						data-testid="answered">{pw.answered(gr.answered, intl, recorded)}</span
					>{/if}
			</p>{/if}
		<div class="d-rows">
			{#each gr.lines as l, j (j)}{@render pline(l, pinned, !!gr.by)}{/each}
		</div>
	{/each}
{/snippet}

{#snippet views(v: CallViews, k: number, signed = false)}
	{@const c = viewChoices(v)}
	{@const on = chosenView[k] && c.present[chosenView[k]] ? chosenView[k] : c.first}
	{@const fnArgs = argsOfView(k)}
	<div class="views" data-testid="call-views">
		<div class="seg" role="radiogroup" aria-label={pw.views.label}>
			{#each VIEW_KEYS as key (key)}
				<button
					type="button"
					role="radio"
					aria-checked={on === key}
					disabled={!c.present[key]}
					title={c.present[key]
						? undefined
						: key === 'descriptor' && v.descriptor.kind === 'NoDescriptor' && v.descriptor.reason
							? pw.views.noDescriptor[v.descriptor.reason.kind]
							: pw.views.absent[key]}
					data-view={key}
					onclick={() => (chosenView[k] = key)}>{pw.views.key[key]}</button
				>
			{/each}
		</div>
		<div class="view-body" data-testid="view-{on}">
			{#if on === 'descriptor'}
				{@const d = v.descriptor}
				{#if d.kind === 'Registry' || d.kind === 'SelectorTemplate'}
					{@const section = report.readable[Number(d.section)]}
					<p class="vline">
						<span>{d.kind === 'Registry' ? pw.views.registry : pw.views.template}</span
						>{#if d.kind === 'Registry'}{@const file = d.path
								? registryFileName(d.path)
								: null}{#if file}<span class="sep" aria-hidden="true">·</span><code lang="en"
									>{file}</code
								>{/if}{#if d.path && registryFile(d.path)?.official}<span
									class="sep"
									aria-hidden="true">·</span
								><span>{pw.views.official}</span>{/if}<span class="sep" aria-hidden="true">·</span
							><span>{d.attested ? pw.views.attested : pw.views.unattested}</span>{/if}
					</p>
					{#if section?.display}<Rendering display={section.display} section={section.title} />{/if}
				{:else if d.kind === 'ListedToken'}
					{@const r = d.rendering}
					{@const by = r.listed.by}
					{@const g = gradeOfBasisLocal(r.basis)}
					{@const m = g && markOfBasis(g, r.basis)}
					<p class="vline">
						<span>{pw.views.listed(by.kind === 'TokenList' ? by.title : by.issuer)}</span
						>{#if g}<span class="g" data-grade={g} data-mark={m}>{markWord(m)}</span>{/if}
					</p>
					<dl class="vrows">
						{#each r.rows as row, i (i)}<div>
								<dt lang="en">{row.label}</dt>
								<dd lang="en">
									{#if row.address}<span class="addr"
											><Identicon address={row.address} size={14} />{row.text}</span
										>{:else}{row.text}{/if}
								</dd>
							</div>{/each}
					</dl>
					{#if r.sentence_msg}<p class="core" lang={intl}>
							<MsgText msg={r.sentence_msg} code={i18n.code} {intl} />
						</p>{:else}<p class="core" lang="en">{r.sentence}</p>{/if}
				{/if}
			{:else if on === 'abi' && v.abi.decoded}
				{@const dec = v.abi.decoded}
				{@const g = gradeOfBasisLocal(v.abi.basis)}
				{@const m = g && markOfBasis(g, v.abi.basis)}
				<!-- The signature once: here unless the row above already states it. -->
				{#if !signed}<p class="vline">
						<code lang="en"
							>{#each dec.signature.split(/(?<=[,(])/) as part, i (i)}{part}<wbr />{/each}</code
						>{#if g}<span class="g" data-grade={g} data-mark={m}>{markWord(m)}</span>{/if}
					</p>{/if}
				<ArgTable
					full
					args={fnArgs?.length
						? fnArgs.map((a) => ({
								name: a.name,
								ty: a.ty,
								value: a.value,
								you: a.you,
								lowBitsSender: a.lowBitsSender,
								note:
									a.named ??
									a.utc ??
									(a.inferred
										? `${inferredText(a.inferred, intl)} · ${ow.grade.interpretation}${colon(i18n.tag)}${inferredBecause(a.inferred, i18n.code, perspective)}`
										: null)
							}))
						: dec.rows
								.filter((r) => r.depth === 0)
								.map((r) => ({ name: r.name, ty: r.ty, value: r.value, note: argNote(r.note) }))}
				/>
			{:else if on === 'raw'}
				{@const raw = v.raw}
				{@const n = Number(raw.length)}
				<dl class="vrows">
					{#if raw.selector}<div>
							<dt>{pw.views.selector}</dt>
							<dd><code lang="en">{raw.selector}</code><CopyButton value={raw.selector} /></dd>
						</div>{/if}
					<div>
						<dt>{pw.views.length}</dt>
						<dd>{pw.bytes(readable(String(n), intl).full)}</dd>
					</div>
					{#if raw.calldata_digest}<div>
							<dt>{pw.views.digest}</dt>
							<dd>
								<code lang="en">{raw.calldata_digest}</code><CopyButton
									value={raw.calldata_digest}
								/>
							</dd>
						</div>{/if}
					<div>
						<dt>{pw.views.hex}</dt>
						<dd>
							{#if n > 128}
								<details class="hex">
									<summary
										><code lang="en">{raw.hex.slice(0, 2 + 2 * 36)}…</code>
										<span>{pw.views.showAll(n)}</span></summary
									>
									<code lang="en">{raw.hex}</code>
								</details>
							{:else}<code lang="en">{raw.hex}</code>{/if}
							<CopyButton value={raw.hex} />
						</dd>
					</div>
				</dl>
			{/if}
		</div>
		<!-- Where the names come from, worded from the view's typed provenance. -->
		<p class="core provenance">
			<span>{pw.views.provenance}</span><span
				>{pw.views.from({
					from: tag(v.names_from ?? v.abi.provenance.from),
					channel:
						(v.names_from as { channel?: string | null } | undefined)?.channel ??
						v.abi.provenance.channel ??
						null,
					via: v.abi.provenance.via_implementation
						? short4(v.abi.provenance.via_implementation)
						: null
				})}</span
			>
		</p>
	</div>
{/snippet}

<!-- A sentence with `code` in it: the quoted part as code, never with its backticks. -->
{#snippet ticked(text: string)}
	{#each text.split('`') as part, i (i)}{#if i % 2}<code lang="en">{part}</code
			>{:else}{part}{/if}{/each}
{/snippet}

{#snippet row(r: Row)}
	<!-- Typed (core round 21), fixed text or the request's own values: in this locale's words; what
	     is left of a value is the core's English, marked "原文" outside English. A label is always
	     the locale's (its message or the titles' tables: core-titles.spec and the language gate
	     hold every label of every case to it), so it has no such mark. -->
	{@const wr = wordRow(r, i18n.code, intl, report)}
	{@const l = wr.label}
	{@const worded =
		wr.value && !wr.value.original && wr.value.lang !== CORE_LANGUAGE ? wr.value.text : null}
	{@const grade = r.grade ?? gradeOf(r.basis)}
	{@const m = markOfBasis(grade, r.basis)}
	{@const unsure = undetermined(r.grade, r.basis)}
	<li
		class="row"
		class:notable={r.notable}
		data-highlight={highlight.includes(r.title) ? 'true' : undefined}
		data-title={r.title}
	>
		<div class="r">
			<button
				type="button"
				class="k"
				lang={l.lang}
				aria-expanded={detail === r.id}
				onclick={() => (detail = detail === r.id ? null : r.id)}
				>{#if r.notable}<span class="mark" title={w.notable} aria-label={w.notable}>●</span
					>{/if}{l.text}</button
			>
			<!-- Not determined: the basis's own words and icon, never a grade it does not have. -->
			{#if unsure}<span class="g unsure" data-mark="inconclusive"
					><Icon name="inconclusive" size={11} />{notCertain}</span
				>{:else}<span
					class="g"
					data-grade={grade}
					data-mark={m}
					title={r.asRpc ? w.asRpc : undefined}>{ow.grade[m]}</span
				>{/if}
			<!-- What could not be determined is the core's own prose: marked as such outside English. -->
			{#if r.msg}<p class="v" lang={intl} data-testid="msg-value">
					<MsgText msg={r.msg} code={i18n.code} {intl} />
				</p>
			{:else if worded}<p class="v" lang={intl} data-testid="typed-detail">{worded}</p>
			{:else if wr.value}<p class="v" lang={wr.value.lang}>
					{#if wr.value.original}<OriginalMark compact />{/if}{@render ticked(wr.value.text)}
				</p>{/if}
			{#if r.answered && !captioned}<p class="answered" data-testid="answered">
					{pw.answered(r.answered, intl, recorded)}
				</p>{/if}
		</div>
		{#if detail === r.id}
			<div class="detail">
				{#if r.detail && !worded}<p lang="en">{r.detail}</p>{/if}
				{#if r.typed}{#each detailMore(r.typed, i18n.code) as m, i (i)}<p
							class="quoted"
							data-testid="provider-message"
						>
							{m}
						</p>{/each}{/if}
				{#if r.args?.length}<ArgTable
						args={r.args.map((a) => ({ ...a, note: argNote(a.note) }))}
					/>{/if}
				<Provenance basis={r.basis} />
			</div>
		{/if}
	</li>
{/snippet}

<section class="layers" data-testid="layers">
	{#each STEPS as key, n (key)}
		{@const L = layers[key]}
		{@const isOpen = open.includes(key)}
		{@const checking = pending.has(key as StepKey)}
		{@const gaps = L.groups.find((g) => g.subject === GAPS)}
		<!-- Every statement of the step, what was not determined among them (its own group, last):
		     the list holds what the step's count counts, the same number. -->
		{@const stated = L.groups}
		{@const d = digest[key as StepKey]}
		{@const st = stepState(key, L, d, checking, i18n.code, intl, w)}
		{@const total = L.count}
		{@const said = steady.of(inspection, key, L, d, checking, report, w, format)}
		{@const headline = said.text}
		{@const content = stepHasContent(key, L, d) || !said.placeholder}
		<!-- No digest of its own (nothing summarised, nothing not established): its statements at once. -->
		{@const rawOnly = !d.length && !gaps && total > 0}
		<div class="layer" data-layer={key} class:open={isOpen} class:checking={checking && !content}>
			<button
				type="button"
				class="head"
				aria-expanded={isOpen}
				aria-busy={checking}
				data-testid="layer-{key}"
				onclick={() => toggle(key)}
			>
				<span class="num" aria-hidden="true">{NUM[n]}</span>
				<span class="name">{w.steps[key]}</span>
				<!-- Neutral ink: established, or something not established / worth reading. -->
				<!-- Still checked: a small mark (its content, when it has some, stays and updates in place). -->
				<!-- The dot alone says done; ◐ says what was not determined, in a few words. -->
				<span class="state" class:busy={checking} data-state={st.state} aria-hidden="true"
					>{MARKS[st.state]}</span
				>
				<span class="headline" title={headline}
					><Unbroken text={headline} />{#if st.what}<span
							class="state-what"
							data-testid="state-what">{MARKS.toRead}{SP}<Unbroken text={st.what} /></span
						>{:else if checking}<span class="sr-only">{w.checking}</span>{/if}</span
				>
				<span class="count">{L.count}</span>
				<span class="chev" aria-hidden="true">›</span>
			</button>
			{#if isOpen}
				<div class="body">
					<!-- The headline's jargon, explained on tap (u23 D7). -->
					<TermsLine text={headline} />
					<!-- When the lists and providers answered (a recording, a past block): said once for
					     the step, over the rows it applies to, not on each of them. -->
					{#if stepAnswered[key]}<p class="answered step-answered" data-testid="step-answered">
							{pw.answered(stepAnswered[key]!, intl, recorded)}
						</p>{/if}
					{#if d.length}
						<div class="digest" data-testid="digest-{key}">
							{#each d as gr (gr.id)}{@render digestGroup(gr)}{/each}
							{#if key === 'facts'}
								{#each otherParties as p (p.address)}
									<div class="d-group" data-group="party">
										<p class="subject d-head">
											{@render who(p.address, p.name, p.identity, true, 'cname')}
										</p>
										{#if p.tags.length}{@render tags(p)}{/if}
										{@render profile(p)}
									</div>
								{/each}
							{/if}
						</div>
					{:else if checking}
						<p class="none">{w.checking}</p>
					{/if}
					{#if gaps}
						<div class="group">
							<p class="subject">{subject(GAPS)}</p>
							<ul>
								{#each gaps.rows as r (r.id)}{@render row(r)}{/each}
							</ul>
						</div>
					{/if}
					{#if rawOnly}
						<!-- Nothing to summarise: the statements themselves, open (never a click into nothing). -->
						<div class="all" data-testid="all-{key}" data-raw-only="true">
							<p class="raw-head">{w.noDigest(total)}</p>
							{@render statements(L, stated)}
						</div>
					{:else if total}
						<details class="all" bind:open={allOpen[key]} data-testid="all-{key}">
							<summary>{w.all(total)}</summary>
							{#if allOpen[key]}{@render statements(L, stated)}{/if}
						</details>
					{/if}
					{#if !L.count && !d.length && !checking}<p class="none">{w.none}</p>{/if}
					{#if key === 'declarations'}
						<!-- The one settings entry on the result page: which lists and sources are asked. -->
						<p class="settings-link">
							<a href="{i18n.href(resolve('/privacy'))}#lists" data-testid="lists-link"
								>{pw.listsLink}</a
							>
						</p>
					{/if}
					{@render logOf(key)}
				</div>
			{/if}
			{#if key === 'interpretation' && ai}<div class="ai-step">{@render ai()}</div>{/if}
		</div>
	{/each}
	{#if compare}
		{@const isOpen = open.includes('compare')}
		<div class="layer" data-layer="compare" class:open={isOpen}>
			<button
				type="button"
				class="head"
				aria-expanded={isOpen}
				data-testid="layer-compare"
				onclick={() => toggle('compare')}
			>
				<span class="num" aria-hidden="true">{NUM[4]}</span>
				<span class="name">{w.steps.compare}</span>
				<span class="state" data-state="established" aria-hidden="true">●</span>
				<span class="headline">{compareHeadline}</span>
				<span class="count"></span>
				<span class="chev" aria-hidden="true">›</span>
			</button>
			<div class="body" hidden={!isOpen}>{@render compare()}{@render logOf('compare')}</div>
		</div>
	{/if}
</section>

<!-- A step's statements as the core states them, by subject, then the every-run limits. -->
{#snippet statements(L: Layer, stated: Layer['groups'])}
	<div class="all-body">
		{#each stated as g (g.subject)}
			{@const head = groupHeading(g)}
			<div class="group">
				<p class="subject" lang={head.lang}>
					{head.text}
				</p>
				<ul>
					{#each g.rows as r (r.id)}{@render row(r)}{/each}
				</ul>
			</div>
		{/each}
		{#if L.generic.length}
			<div class="group generic">
				<p class="subject">{w.generic(L.generic.length)}</p>
				<ul>
					{#each L.generic as r (r.id)}{@render row(r)}{/each}
				</ul>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet logOf(key: string)}
	{@const mine = log.filter((e) => stepOfLog(e) === key)}
	{#if mine.length}
		<details class="log">
			<summary>{w.log}</summary>
			<ol>
				{#each mine as e, i (i)}{@const sec = coreTitle(e.section, i18n.code, intl)}
					{@const said = i18n.foreign ? stepText(e.step, i18n.code) : null}
					<li>
						<time datetime={new Date(e.at).toISOString()}>{localClock(e.at, intl)}</time>
						<span lang={sec.lang}>{sec.text}</span> ·
						{#if said}<span lang={intl}>{said}</span>{:else}{#if i18n.foreign}<OriginalMark
									compact
								/>{/if}<span lang="en">{e.step}</span>{/if}
					</li>{/each}
			</ol>
		</details>
	{/if}
{/snippet}

<style>
	.layers {
		display: grid;
		gap: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		overflow: hidden;
	}
	.layer + .layer {
		border-top: 1px solid var(--line);
	}
	.head {
		display: grid;
		grid-template-columns: auto auto auto minmax(0, 1fr) auto auto;
		align-items: baseline;
		gap: var(--space-3);
		width: 100%;
		padding: var(--space-3) var(--space-4);
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.head:hover {
		background: var(--surface-2);
	}
	.name {
		font-weight: 650;
		white-space: nowrap;
	}
	.num {
		color: var(--ink-3);
		font-variant-numeric: tabular-nums;
	}
	.state {
		color: var(--ink-2);
		font-size: 0.65rem;
	}
	/* Still checked: the mark alone says so (the step's content stays, refined in place). */
	.state.busy {
		color: var(--ink-3);
	}
	.ai-step {
		padding: 0 var(--space-4) var(--space-3);
	}
	.log {
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.log summary {
		cursor: pointer;
	}
	.log ol {
		margin: var(--space-1, 0.25rem) 0 0;
		padding-left: 1.1rem;
	}
	.log time {
		margin-right: 0.5em;
		font-variant-numeric: tabular-nums;
	}
	.headline {
		--head-lh: 1.45em;
		line-height: var(--head-lh);
		color: var(--ink-2);
		overflow-wrap: anywhere;
		transition: color var(--dur, 0.15s);
	}
	/* ◐'s what, under the headline: a few words, quiet. */
	.state-what {
		display: block;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.checking .headline {
		color: var(--ink-3);
	}
	/* Collapsed: at most two lines, wrapped (never cut mid-line); open: the whole line. */
	.layer:not(.open) .headline {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.count {
		color: var(--ink-3);
		font-size: var(--text-sm);
		font-variant-numeric: tabular-nums;
	}
	.checking .count {
		visibility: hidden;
	}
	.chev {
		color: var(--ink-3);
		transition: transform var(--dur, 0.15s);
	}
	.open .chev {
		transform: rotate(90deg);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
		padding: 0 var(--space-4) var(--space-4);
		min-width: 0;
	}
	/*
	 * No value is ever cut: every box in a step is as wide as the step at most (grid and flex
	 * children may shrink), long hex and numbers wrap anywhere; a table that cannot wrap scrolls
	 * in its own box, with its scrollbar shown.
	 */
	.body :global(:is(div, p, dl, dd, dt, ul, li, details, summary, section)) {
		min-width: 0;
	}
	.body :global(:is(code, pre, .mono, .num, dd, td, .core, .vline, .v, .addr, .amt)) {
		overflow-wrap: anywhere;
	}
	.body :global(table) {
		display: block;
		max-width: 100%;
		overflow-x: auto;
		scrollbar-width: thin;
	}
	.subject {
		margin: 0 0 0.2rem;
		color: var(--ink-3);
		font-size: var(--text-sm);
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	/* The digest: label left, value right. */
	.digest {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
	}
	/* One label column for a group's rows (subgrid): as wide as its longest label line needs, up to
	   --dk-max, and never narrower than its longest word (u24: "Your acc|ount runs",
	   "eth.blocksc|out.com" in a fixed 4.5rem column on a phone). */
	.d-rows {
		--dk-max: 9rem;
		display: grid;
		grid-template-columns: fit-content(var(--dk-max)) minmax(0, 1fr);
		gap: 0 var(--space-3);
	}
	.d-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem var(--space-2);
	}
	.cname {
		color: var(--ink);
		font-weight: 600;
	}
	.d-row {
		display: grid;
		grid-template-columns: 5.5rem minmax(0, 1fr);
		align-items: baseline;
		gap: 0 var(--space-3);
		padding: 0.3rem 0;
		border-top: 1px solid var(--line);
		font-size: var(--text-sm);
	}
	.d-rows > .d-row {
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
	}
	.d-row:first-child {
		border-top: 0;
	}
	.dk {
		min-width: 0;
		color: var(--ink-3);
		/* A word is never broken while the column can still widen for it (a host name, "attempted");
		   long compounds (German, Russian…) break at the language's hyphenation points first. */
		hyphens: manual;
		overflow-wrap: break-word;
	}
	.dk:is(:lang(de), :lang(ru), :lang(fr), :lang(it), :lang(es), :lang(pt), :lang(tr), :lang(id)) {
		hyphens: auto;
	}
	.dv {
		display: flex;
		/* A value that cannot break (an address with its icon) wider than what the grade chip
		   leaves: the chip moves under it instead of over it (a long grade word: "Dichiarazione"). */
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0 var(--space-2);
		margin: 0;
		min-width: 0;
	}
	.dv > .vals {
		flex: 1 1 0;
		min-width: min-content;
	}
	.dv > .g {
		margin-left: auto;
	}
	.d-row.pending .dv {
		color: var(--ink-3);
	}
	.vals {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.4rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.list {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.4rem;
		min-width: 0;
	}
	.more {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	/* A possessive read on with the address before it ("0x63c0…E32B’s code"): no gap. */
	.glued {
		margin-left: -0.4rem;
	}
	.sep {
		color: var(--ink-3);
	}
	.item {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
	}
	.d-args {
		grid-column: 1 / -1;
		margin-top: 0.3rem;
	}
	code {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
	}
	.addr,
	.amt {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
		min-width: 0;
	}
	/* A party cell: identicon and name together (the name wraps beside the identicon), the short
	   address after them, on the same line while it fits. */
	.who {
		column-gap: 0.45rem;
		row-gap: 0;
	}
	.who-head {
		display: inline-flex;
		align-items: flex-start;
		gap: 0.3rem;
		min-width: 0;
		line-height: 1.5;
	}
	/* Beside the name's first line when the name wraps. */
	.who-head > :global(.identicon) {
		margin-top: calc((1.5em - 16px) / 2);
	}
	.pname {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.mono {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
	}
	.mono.muted {
		color: var(--ink-3);
		white-space: nowrap;
	}
	/* "GoPlus 称：" / "GoPlus says:" reads into its first flag. */
	.says {
		margin-right: -0.25rem;
	}
	.copy {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		cursor: copy;
	}
	/* A number never splits (its sign stays with it); only a very long one may break, to fit. */
	.num {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.num.long {
		white-space: normal;
		overflow-wrap: anywhere;
	}
	.vals :global(.sym) {
		overflow-wrap: break-word;
		word-break: normal;
	}
	.you {
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-2);
		font-size: var(--text-xs);
	}

	/* All the step's statements, as the core states them. */
	.all > summary {
		color: var(--ink-3);
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.all-body {
		display: grid;
		gap: var(--space-3);
		margin-top: var(--space-2);
	}
	ul {
		display: grid;
		gap: 0.1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.r {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: baseline;
		gap: 0.1rem var(--space-2);
		padding: 0.3rem 0;
		font-size: var(--text-sm);
	}
	.mark {
		margin-right: 0.3em;
		color: var(--ink);
		font-size: 0.6rem;
	}
	.k {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
		overflow-wrap: anywhere;
	}
	.notable .k {
		font-weight: 600;
	}
	.v {
		grid-column: 1 / -1;
		margin: 0;
		color: var(--ink-2);
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
		white-space: normal;
	}
	/* A provider's or a list's answer on a past block: asked today, said under its value. */
	.proxy-names {
		margin: 0;
		font-size: var(--text-xs);
	}
	.answered {
		grid-column: 1 / -1;
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.g {
		flex: none;
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-3);
		font-size: var(--text-xs);
		white-space: nowrap;
	}
	.g[data-grade='simulation'] {
		border-style: dashed;
	}
	.g[data-grade='interpretation'],
	.g.unsure {
		border-style: dotted;
	}
	.g.unsure {
		display: inline-flex;
		gap: 0.2em;
		align-items: center;
	}
	[data-highlight='true'] {
		background: var(--accent-soft, var(--surface-2));
		border-radius: var(--radius-sm);
	}
	.detail {
		display: grid;
		gap: 0.3rem;
		padding: 0.2rem 0 0.5rem;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.detail p {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.none {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	/* The core's tags for a party: small neutral chips; a block list's with a heavier outline. */
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin: 0.1rem 0 0.35rem;
		padding: 0;
		list-style: none;
	}
	/* A pill wraps inside its own box (a long list of lists), never past it. */
	.layers :global(.tag) {
		display: inline-block;
		max-width: 100%;
		min-width: 0;
		padding: 0.05rem 0.45rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.7rem;
		overflow-wrap: anywhere;
		color: var(--ink-2);
		font-size: var(--text-xs);
		line-height: 1.5;
	}
	.hit {
		display: inline-block;
		max-width: 100%;
		overflow-wrap: anywhere;
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
	}
	.hit.block {
		border: 2px solid var(--ink-2);
		color: var(--ink);
		font-weight: 600;
	}
	.layers :global(.tag.block) {
		border: 2px solid var(--ink-2);
		color: var(--ink);
		font-weight: 600;
	}
	/* A party's address profile: compact rows. */
	.profile {
		margin-top: var(--space-2);
		padding: var(--space-2) 0 0 var(--space-3);
		border-left: 2px solid var(--line);
	}
	summary.p-head {
		list-style: none;
		cursor: pointer;
	}
	summary.p-head::-webkit-details-marker {
		display: none;
	}
	summary.p-head::before {
		content: '▸';
		color: var(--ink-3);
	}
	details[open] > summary.p-head::before {
		content: '▾';
	}
	summary.p-head:focus-visible {
		outline: none;
		box-shadow: var(--focus);
	}
	.p-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem var(--space-2);
		margin: 0 0 0.1rem;
		color: var(--ink-3);
		font-size: var(--text-xs);
		font-weight: 600;
	}
	.p-head.sub {
		margin-top: var(--space-2);
	}
	/* A provider's group: who says its lines and, on a past block, when (once). */
	.p-head.by-head {
		margin-top: var(--space-2);
		font-weight: 400;
	}
	.raw-head {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.quiet {
		color: var(--ink-3);
		font-weight: 400;
	}
	.p-row {
		padding: 0.2rem 0;
		font-size: var(--text-xs);
	}
	.gap,
	.by {
		color: var(--ink-3);
	}
	.why {
		margin-left: 0.4em;
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	/* A call's three views, one shown at a time, in place. */
	.views {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-2);
		margin-top: var(--space-2);
	}
	.seg {
		display: inline-flex;
		justify-self: start;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		overflow: hidden;
	}
	.seg button {
		padding: 0.2rem 0.7rem;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: var(--text-xs);
		cursor: pointer;
	}
	.seg button + button {
		border-left: 1px solid var(--line-strong);
	}
	.seg button[aria-checked='true'] {
		background: var(--surface-2);
		color: var(--ink);
		font-weight: 600;
	}
	.seg button:disabled {
		color: var(--ink-3);
		cursor: not-allowed;
		text-decoration: line-through;
		text-decoration-color: var(--line-strong);
	}
	.view-body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-2);
		min-width: 0;
		font-size: var(--text-sm);
	}
	.vline {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.2rem var(--space-2);
		margin: 0;
	}
	.vrows {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.25rem var(--space-3);
		margin: 0;
	}
	.vrows div {
		display: contents;
	}
	.vrows dt {
		color: var(--ink-3);
	}
	.vrows dd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem;
		margin: 0;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.hex summary {
		color: var(--ink-3);
		cursor: pointer;
	}
	.core {
		margin: 0;
		color: var(--ink-2);
		font-size: var(--text-xs);
		line-height: 1.5;
	}
	.provenance > span:first-child {
		color: var(--ink-3);
	}
	.nl summary {
		cursor: pointer;
	}
	/* A symbol that is the token's own claim: a quiet outlined word. */
	.amt .cleaned {
		margin-left: 0.3rem;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.layers :global(.claim) {
		flex: none;
		white-space: nowrap;
		margin-left: 0.25rem;
		padding: 0 0.25rem;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.why-ask {
		margin-left: 0.5em;
	}
	.nl-list {
		margin: 0.2rem 0 0;
		gap: 0.15rem;
	}
	.settings-link {
		margin: 0;
		font-size: var(--text-sm);
	}
	.settings-link a {
		color: var(--ink-3);
	}
	@media (max-width: 40rem) {
		.head {
			grid-template-columns: auto auto auto minmax(0, 1fr) auto;
			row-gap: 0.15rem;
		}
		/* A step's name may be longer than a phone's row in some languages ("Сверка с тем, что
		   показывает кошелёк"): it wraps between words rather than running off the screen. */
		.name {
			white-space: normal;
			overflow-wrap: break-word;
		}
		/*
		 * The line on a row of its own, the step's full width: it wraps (two lines at most when
		 * closed) instead of being cut, and a step lighting up (检查中… → its line) rarely needs a
		 * second line, so the rows below seldom move.
		 */
		.headline {
			grid-column: 2 / 5;
			grid-row: 2;
			overflow-wrap: break-word;
		}
		.chev {
			grid-column: 5;
			grid-row: 1;
		}
		.count {
			display: none;
		}
		.d-row {
			grid-template-columns: 4.5rem minmax(0, 1fr);
			gap: 0 var(--space-2);
		}
		.d-rows {
			--dk-max: 6.5rem;
			gap: 0 var(--space-2);
		}
	}
</style>
