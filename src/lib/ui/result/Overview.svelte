<!--
	@component
	Contract 6 (amended): the overview, understood in one second. Three answers
	under three fixed questions — what you are signing, what this simulation
	shows, what it makes possible later — each with its evidence grade (which
	opens its layer), the fourth question declined. The picture under them,
	compact. The AI's words in their own block, labelled as interpretation,
	never next to the simulation's answer.
-->
<script lang="ts">
	import { perspectiveOf } from './perspective.ts';
	import Msg from '../msg/Msg.svelte';
	import { minedOf, minedWordsOf } from './mined.ts';
	import {
		groupedNumber,
		minedCardOf,
		minedCardWordsOf,
		timeText,
		type MinedCard
	} from './mined-card.ts';
	import { SPACE } from '../sep.ts';
	import { CHAIN_NAMES } from '../chains.ts';
	import { chainLabel } from '#lib/identity/name.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import { checksOf, gistOf } from '../gist/types.ts';
	import type { Gathered } from '../report/gather.ts';
	import type { Report } from '#lib/core/inspect.ts';
	import { provideGlossSeen } from '../summary/glossSeen.ts';
	import Identicon from '../identity/Identicon.svelte';
	import ChainLogo from '../identity/ChainLogo.svelte';
	import { chainIdOfFacts } from '../identity/logos.svelte.ts';
	import { NATIVE_SYMBOL } from '../summary/simple.ts';
	import { messageOf } from '../details/model.ts';
	import { assetOfBrief, briefOf, tag } from '#lib/brief/index.ts';
	import { overviewOf, type Answer } from './overview.ts';
	import {
		cardOf,
		cardWordsOf,
		type AssetThing,
		type CardRow,
		type PartyThing,
		type Thing,
		type WritePart,
		glue,
		type Glued
	} from './card.ts';
	import type { PartyTag } from './digest.ts';
	import { short4 } from '#lib/brief/index.ts';
	import TokenDisc from '../identity/TokenDisc.svelte';
	import Third from '../text/Third.svelte';
	import Unbroken from '../text/Unbroken.svelte';
	import { overviewWordsOf, type Grade, type Mark } from './words.ts';
	import {
		basesOf,
		layerOfMark,
		markOf,
		markOfCardRow,
		markOfPoint,
		markWorded,
		MARKS
	} from './marks.ts';
	import GradeMark from './GradeMark.svelte';
	import { partyWordsOf, tagAnswered } from './party-words.ts';
	import type { LayerKey } from './layers.ts';
	import { layerWordsOf } from './headlines.ts';
	import { attentionOf } from './attention.ts';
	import { hasHidden } from './claims.ts';
	import TapNote from '../text/TapNote.svelte';
	import Glossed from '../summary/Glossed.svelte';
	import { resolve } from '$app/paths';
	import { caseOfTx } from '../showcase/case-tx.ts';
	import { JARGON } from '../i18n/glossary/index.ts';

	let {
		report,
		g,
		onlayer,
		below,
		recorded = false,
		chainId: chosenChain = '',
		chainTag = null,
		onnetwork,
		shown = $bindable(null),
		example = false
	}: {
		report: Report;
		g: Gathered;
		/** A grade or an answer: open its layer, the rows it rests on highlighted. */
		onlayer: (layer: LayerKey, sources: string[]) => void;
		/** Lines right under the caption (the network picker). */
		below?: import('svelte').Snippet;
		/** A showcase recording: the network is the recording's ("录制" in the caption). */
		recorded?: boolean;
		/** The chain the report is on, when the request does not name it (chosen or recorded). */
		chainId?: string;
		/** The network is not the request's own: where it came from (a short tag on the chip). */
		chainTag?: 'chosen' | 'link' | 'recorded' | 'request' | null;
		/** The chip opens the network picker (a live view). */
		onnetwork?: () => void;
		/** The card as shown (bound: step ⑤ leads with what a wallet shows of it). */
		shown?: import('./card.ts').Card | null;
		/** A made-up showcase example: tagged "example", not "recorded" (u23 D9). */
		example?: boolean;
	} = $props();

	provideGlossSeen();
	let legendOpen: Mark | null = $state(null);
	/** The grade mark whose meaning is open (its call site's key), one at a time. */
	let markOpen: string | null = $state(null);
	$effect(() => {
		if (!markOpen) return;
		const away = (e: PointerEvent) => {
			const el = e.target as Element | null;
			if (!el?.closest?.('.mark, .mark-note')) markOpen = null;
		};
		const esc = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			const key = markOpen;
			markOpen = null;
			document.querySelector<HTMLButtonElement>(`button.mark[data-mark-key="${key}"]`)?.focus();
		};
		document.addEventListener('pointerdown', away);
		document.addEventListener('keydown', esc);
		return () => {
			document.removeEventListener('pointerdown', away);
			document.removeEventListener('keydown', esc);
		};
	});
	const t = $derived(i18n.t);
	const m = $derived(simpleOf(i18n.code));
	/** Whom the words address: the signer, or a reader of a transaction entered by its hash. */
	const perspective = $derived(perspectiveOf(report));
	const w = $derived(overviewWordsOf(i18n.code, perspective));
	const lw = $derived(layerWordsOf(i18n.code, perspective));
	const intl = $derived(i18n.locale.intl);
	const gist = $derived(gistOf(report));
	const brief = $derived(briefOf(report));
	const checking = $derived((checksOf(gist?.pending) ?? g.pending.length) > 0);
	const chainId = $derived(chainIdOfFacts(report.facts) || chosenChain);
	// A chain the interface does not name: the core's name for it (a chain directory's claim).
	/** The report's typed chain (`Report.chain`): its name, whose claim it is, its native coin. */
	const typedChain = $derived(
		(
			report as {
				chain?: {
					id?: unknown;
					name?: string | null;
					source?: unknown;
					native?: { symbol?: string | null } | null;
				} | null;
			}
		).chain ?? null
	);
	// The chain in the reader's language where the locale names it ("以太坊", u23 D10).
	const chain = $derived(
		chainId
			? CHAIN_NAMES[chainId]
				? chainLabel(chainId, i18n.code)
				: (typedChain?.name ?? t.chain(chainId))
			: ''
	);
	/** A name the interface does not know comes from a chain directory: said as its claim. */
	const chainClaim = $derived(
		!!chainId && !CHAIN_NAMES[chainId] && !!typedChain?.name && tag(typedChain.source) !== 'Elume'
	);
	const native = $derived(NATIVE_SYMBOL[chainId] ?? typedChain?.native?.symbol ?? m.native(null));
	const format = $derived.by(() => {
		const base = {
			code: i18n.code,
			intl,
			native,
			checking,
			nativeUnset: !chainId,
			nativeAlone: simpleOf(i18n.code).nativeAlone,
			perspective
		};
		return { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
	});
	const ov = $derived(overviewOf(report, format, w));
	const text = $derived(
		brief?.lead && tag(brief.lead.id) === 'SignMessage' ? messageOf(report) : null
	);
	const cw = $derived(cardWordsOf(i18n.code, perspective));
	/** A transaction entered by its hash: its receipt's facts and the re-run's comparison. */
	const mined = $derived(minedOf(report));
	const mw = $derived(minedWordsOf(i18n.code));
	/** A mined transaction as a card: what it says in one line each (the rest is in the steps). */
	const mc = $derived(mined ? minedCardOf(mined, intl) : null);
	const mcw = $derived(minedCardWordsOf(i18n.code));
	/** The one line under the re-run; the attention style when the re-run is not the chain's. */
	const rerunText = (x: NonNullable<MinedCard['rerun']>) => {
		switch (x.kind) {
			case 'gasDiffers':
				return mcw.rerun.gasDiffers(groupedNumber(x.run, intl), groupedNumber(x.chain, intl));
			case 'original':
				return mcw.rerun.original({ kind: x.status, label: mcw.status[x.status] });
			default:
				return mcw.rerun[x.kind];
		}
	};
	const rerunAttention = (x: NonNullable<MinedCard['rerun']>) =>
		x.kind === 'notReproduced' ||
		x.kind === 'gasDiffers' ||
		x.kind === 'blockStart' ||
		x.kind === 'notCompared';
	const pw = $derived(partyWordsOf(i18n.code));
	/** The card (Contract 7): its title, point line and rows, from the core's overview alone. */
	const card = $derived(
		ov
			? cardOf(report, ov, {
					code: i18n.code,
					intl,
					native,
					checking,
					kindName: m.kindPlain[report.kind] ?? t.kind[report.kind] ?? report.kind,
					now: Date.now(),
					noNetwork: !chainId,
					notReduced: t.ticket.notReduced
				})
			: null
	);
	const what = $derived(ov?.what ?? null);
	$effect(() => {
		shown = card;
	});
	/** The one attention level (attention.ts): which lines take it, and why. */
	const att = $derived(card ? attentionOf(card) : null);
	/** The statements' bases, by the keys answers cite: what each mark rests on (marks.ts). */
	const basesFor = $derived(basesOf(report));
	/** The attribution's mark (a descriptor's reading of the call: a claim when only that). */
	const attributionMark = $derived(
		card?.attribution?.grade
			? markOf(card.attribution.grade, basesFor(card.attribution.sources))
			: null
	);
	/** The legend: fact, simulation and inference always; claim when the card shows one. */
	const legendMarks = $derived.by((): readonly Mark[] => {
		if (!card) return MARKS;
		const shown = [
			...card.rows.map((r) => markOfCardRow(r, basesFor)),
			...card.points.map((p) => markOfPoint(p, basesFor)),
			attributionMark
		];
		return MARKS.filter((m) => m !== 'claim' || shown.includes('claim'));
	});
	/** A row on the amber attention line (attention.ts): the 以后 row with a standing power. */
	const amberRow = (r: CardRow) => r.key === 'later' && !!att?.later;
	/** Groups shown before "+N" (the largest), the rest opened in place. */
	const SHOWN = 3;
	let opened = $state<Record<string, boolean>>({});
	const toggle = (k: string) => (opened = { ...opened, [k]: !opened[k] });
	/** A batch of allowances' own open state (each row its own list). */
	const allowKey = (x: { members: { asset: { address: string | null } }[] }) =>
		`allow:${x.members.length}:${x.members[0]?.asset.address ?? ''}`;
	/**
	 * A tag's detail (on hover): what it rests on, its full words when the card shortens them, and —
	 * a list's or a provider's on an inspection of a past block — that it was answered today.
	 */
	const tagDetail = (tg: PartyTag, answered: PartyThing['answered']) => {
		const asked = tagAnswered(tg, answered);
		return (
			[
				pw.tagTitle(tg) ?? (pw.cardTag(tg) !== pw.tag(tg) ? pw.tag(tg) : null),
				asked ? pw.answered(asked, intl, recorded) : null
			]
				.filter(Boolean)
				.join(' · ') || undefined
		);
	};

	/**
	 * An amount as one unit: a line wraps between an amount and its neighbours, not inside it. Its
	 * only break is before the number, after a word ("at least" / "12.5"): never inside the
	 * number; that, only when the number alone is wider than the column (CSS, a last resort).
	 * A text with no digit is words, not an amount ("amount pending: which token it is depends on
	 * the network"): it keeps its spaces, so it wraps between words (u24: "de|pends").
	 */
	const whole = (s: string) =>
		/\d/.test(s) ? s.replace(/ /g, '\u00a0').replace(/(?<=\p{L})\u00a0(?=\d)/gu, ' ') : s;

	/** An answer's text in pieces: its short addresses with their identicon. */
	const pieces = (a: Answer) => {
		// Longest first: a widened form ("0x9Eb5F…8881≠") is matched before any shorter one.
		const keys = Object.keys(a.addresses).sort((x, y) => y.length - x.length);
		if (!keys.length) return [{ text: a.text, address: null as string | null }];
		const re = new RegExp(
			`(${keys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`
		);
		return a.text
			.split(re)
			.filter(Boolean)
			.map((x) => ({ text: x, address: a.addresses[x] ?? null }));
	};

	/**
	 * A row label too wide to sit beside its value on a phone: more than nine Latin letters, or a
	 * label of full-width characters (a CJK character takes about two) wider than eleven
	 * ("シミュレーション": the value column would be left too narrow for an amount).
	 */
	const longLabel = (label: string) =>
		[...label].length > 9 ||
		[...label].reduce(
			(n, c) =>
				n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/.test(c) ? 2 : 1),
			0
		) > 11;
</script>

<!-- A value's evidence grade: a small pictogram (a tick observed, a play mark simulated, a
     speech bubble claimed, a bulb inferred: marks.ts), its word on hover and to a screen reader.
     A tap (or Enter) opens what the grade means in place, with a button to the step the value comes
     from (u24: a first-time reader on a phone has no hover, and the legend is below the card);
     closed by a second tap, Escape, or a tap elsewhere. `amber`: the line takes the attention level;
     a fact's mark there is its word, never the tick (`markWorded`, the one rule for points and rows). -->
{#snippet gradeButton(
	m: Mark,
	grade: Grade,
	layer: LayerKey,
	sources: string[],
	amber: boolean,
	key: string
)}
	{@const worded = markWorded(m, amber)}
	{@const step = layerOfMark(m, layer)}
	<button
		type="button"
		class="mark"
		class:worded
		data-grade={grade}
		data-mark={m}
		data-mark-key={key}
		title={w.grade[m]}
		aria-label={w.grade[m]}
		aria-expanded={markOpen === key}
		onclick={() => (markOpen = markOpen === key ? null : key)}
		>{#if worded}{w.grade[m]}{:else}<GradeMark grade={m} />{/if}</button
	>{#if markOpen === key}<span class="mark-note" role="note" data-testid="mark-note"
			>{lw.legend[m]}<button
				type="button"
				class="mark-step"
				data-testid="mark-step"
				onclick={() => {
					markOpen = null;
					onlayer(step, sources);
				}}>↓ {lw.steps[step]}</button
			></span
		>{/if}
{/snippet}

<!-- Under the re-run: at most one line, quiet when it agrees with the chain, else what differs,
     in the attention style (what the reader must not miss). -->
{#snippet rerunLine(x: NonNullable<MinedCard['rerun']>)}
	<span
		class="rerun-line"
		class:mined-attn={rerunAttention(x)}
		data-testid="card-rerun"
		data-kind={x.kind}>{rerunText(x)}</span
	>
{/snippet}

{#snippet mark(r: CardRow)}
	{@const a = r.answer}
	{@const m = markOfCardRow(r, basesFor)}
	{#if a.grade && m}{@render gradeButton(
			m,
			a.grade,
			a.layer,
			a.sources,
			amberRow(r),
			`row-${r.key}`
		)}{/if}
{/snippet}

{#snippet asset(x: AssetThing)}
	<!-- The disc on the first line; beside it the sign, amount and symbol ("−0.0002 ETH"), then
	     the claim label, wrapping between those parts only: under the amount, never past the card.
	     Its token's address on hover, as an address chip gives its own. -->
	<span class="thing asset" title={x.address ?? undefined} data-token={x.address ?? undefined}
		>{@render disc(x.address, x.symbol)}<span class="abody"
			><span class="atext"
				>{#if x.sign || x.amount}<span class="signed" class:long={whole(x.amount ?? '').length > 24}
						>{#if x.sign}<span class="sign">{x.sign}{x.amount ? '\u2060' : ' '}</span
							>{/if}{#if x.amount}<span class="amt">{whole(x.amount)}</span>{/if}</span
					>{/if}<Third text={x.symbol} cls="sym" /></span
			>{#if x.claim}{@render claimed()}{/if}</span
		></span
	>
{/snippet}

<!-- A token's disc, centred on the first line of the text beside it (however many lines). -->
{#snippet disc(address: string | null, symbol: string)}
	<span class="dline"><TokenDisc {address} {symbol} size={18} /></span>
{/snippet}

<!-- A symbol that is the token's own claim (its symbol()): a quiet mark, what it means on hover. -->
{#snippet claimed()}
	<!-- Its meaning on tap, in place (D7): not only on hover. -->
	<TapNote label={cw.claimMark} note={cw.claimSay} cls="claim" testid="symbol-claim" />
{/snippet}

<!-- An address on the card: its identicon and short form (the full one on hover). -->
{#snippet at(address: string)}
	{#if /^0x[0-9a-fA-F]{40}$/.test(address)}<span class="addr" title={address}
			><Identicon {address} size={16} /><span lang="en">{short4(address)}</span></span
		>{:else}<span class="paddr" lang="en">{address}</span>{/if}
{/snippet}

<!-- A change or a said line: its words, and its addresses (identicon, short form) inside. -->
{#snippet parts(list: WritePart[])}
	{@render glued(
		glue(
			list.map((p) =>
				'address' in p
					? { text: short4(p.address), address: p.address, label: p.label }
					: { text: p.text, address: null }
			),
			i18n.code
		)
	)}
{/snippet}

<!-- Words and address chips, joined by one rule (`glue`): a possessive or a closing mark inside
     its chip, Chinese spaced from Latin. -->
{#snippet glued(list: Glued[])}
	{#each list as p, k (k)}{#if p.address !== null}<span class="addr" title={p.address}
				>{#if p.label}<span class="you-of">{p.label}</span>{/if}<Identicon
					address={p.address}
					size={16}
				/><span lang="en">{p.text}</span>{#if p.suffix}<span class="suffix">{p.suffix}</span
					>{/if}</span
			>{:else}<span><Glossed text={p.text} only={JARGON} /></span>{/if}{/each}
{/snippet}

{#snippet things(list: Thing[])}
	{#each list as x, i (i)}
		{#if x.kind === 'asset'}{@render asset(x)}{:else if x.kind === 'payments'}<span
				class="thing cgroup"
				data-testid="card-payments"
				><span class="glead"
					><span>{cw.payments(x.count)}</span>{#if x.total}<span class="k">{cw.total}</span
						>{@render asset(x.total)}{/if}</span
				><!-- Who gets what, in sight: the first three, then "另有 N 个" opening the rest. -->
				<ul class="members" data-testid="card-members">
					{#each opened.pays ? x.items : x.items.slice(0, SHOWN) as p, k (k)}<li>
							<span class="amt">{whole(p.amount)}</span><Third
								text={p.symbol}
								cls="sym"
							/>{#if p.claim}{@render claimed()}{/if}<span class="arrow" aria-hidden="true">→</span
							>{#if p.to}<span class="addr" title={p.to}
									><Identicon address={p.to} size={16} /><span
										class={p.name ? 'pname' : 'paddr'}
										lang="en">{p.name ?? p.short}</span
									></span
								>{/if}{#if p.you}<span class="you">{cw.you}</span>{/if}{#if p.unconfirmed}<span
									class="unconfirmed"
									data-testid="unconfirmed">{p.unconfirmed}</span
								>{/if}
						</li>{/each}
					{#if x.items.length > SHOWN}<li>
							<button
								type="button"
								class="more"
								data-testid="card-more"
								aria-expanded={!!opened.pays}
								onclick={() => toggle('pays')}
								>{opened.pays ? cw.less : cw.moreMembers(x.items.length - SHOWN)}</button
							>
						</li>{/if}
				</ul></span
			>{:else if x.kind === 'gives'}<span class="thing cgroup" data-testid="card-gives"
				><span class="glead"
					><span class="k">{cw.gives(x.items)}</span
					>{#each opened.gives ? x.groups : x.groups.slice(0, SHOWN) as gr, k (k)}<span
							class="thing asset"
							>{@render disc(gr.address, gr.symbol)}<span class="abody"
								><span class="atext gi"
									>{#if gr.amount}<span class="amt">{whole(gr.amount)}</span>{/if}<Third
										text={gr.symbol}
										cls="sym"
									/></span
								>{#if gr.claim}{@render claimed()}{/if}{#if gr.aside}<span class="paddr" lang="en"
										>{gr.aside}</span
									>{/if}{#if !gr.amount && gr.count > 1}<span class="amt">×{gr.count}</span
									>{/if}{#if gr.unconfirmed}<span class="unconfirmed" data-testid="unconfirmed"
										>{gr.unconfirmed}</span
									>{/if}</span
							></span
						>{/each}{#if x.groups.length > SHOWN}<button
							type="button"
							class="more"
							data-testid="card-more"
							aria-expanded={!!opened.gives}
							onclick={() => toggle('gives')}
							>{opened.gives
								? cw.less
								: cw.moreGroups(
										x.groups.length - SHOWN,
										x.groups.slice(SHOWN).some((g) => g.amount)
									)}</button
						>{/if}</span
				></span
			>{:else if x.kind === 'labelled'}<span class="thing cgroup"
				><span class="glead"
					><span class="k">{x.label}</span>{#each x.assets as a, k (k)}{@render asset(
							a
						)}{/each}</span
				></span
			>{:else if x.kind === 'write'}<span class="thing write" data-testid="card-write"
				><span>{x.what}</span>{@render parts(x.parts)}</span
			>{:else if x.kind === 'said'}<span class="thing write said" data-testid="card-{x.id}"
				>{@render parts(x.parts)}</span
			>{:else if x.kind === 'fields'}<span class="thing cgroup" data-testid="card-fields"
				>{#if x.fn}<code class="fn" lang="en">{x.fn}</code>{/if}
				<ul class="members">
					{#each x.rows as fr, k (k)}<li data-testid="card-field">
							<span class="k authored" lang="en" data-authored="descriptor" title={cw.authored}
								><Third text={fr.label} /></span
							>{#if fr.value.kind === 'asset'}{@render asset(
									fr.value.asset
								)}{:else if fr.value.kind === 'address'}{#if fr.value.you}<span class="you"
										>{cw.you}</span
									>{/if}{@render at(fr.value.address)}{:else if fr.value.kind === 'raw'}<span
									class="raw"
									data-testid="card-raw">{cw.unresolved(fr.value.raw)}</span
								>{:else}<Third text={fr.value.text} />{/if}{#if fr.warning}<span class="unconfirmed"
									>{fr.warning}</span
								>{/if}
						</li>{/each}
				</ul></span
			>{:else if x.kind === 'allowances'}<ul
				class="thing cgroup members"
				data-testid="card-allowances"
			>
				<!-- A long list: the first three, then "另有 N 个" opening the rest in place. -->
				{#each opened[allowKey(x)] ? x.members : x.members.slice(0, SHOWN) as mb, k (k)}<li
						data-testid="card-allowance"
					>
						{@render asset(mb.asset)}{#if mb.expiry}<span
								class="expiry"
								class:expired={mb.expired}
								data-testid="card-expiry">{mb.expiry}</span
							>{/if}
					</li>{/each}
				{#if x.members.length > SHOWN}<li>
						<button
							type="button"
							class="more"
							data-testid="card-more"
							aria-expanded={!!opened[allowKey(x)]}
							onclick={() => toggle(allowKey(x))}
							>{opened[allowKey(x)] ? cw.less : cw.moreMembers(x.members.length - SHOWN)}</button
						>
					</li>{/if}
			</ul>{:else if x.kind === 'party'}<span class="thing party"
				><span class="who" title={x.address ?? undefined}
					><!-- Its role in words with its identicon and name: one unit, never apart. --><span
						class="head"
						>{#if x.roleWord}<span class="role" data-testid="card-role" data-role={x.role}
								>{x.roleWord}</span
							>{/if}{#if x.address}<Identicon address={x.address} size={18} />{/if}{#if x.name}<span
								class="pname"
								lang="en"><Third text={x.name} max={40} /></span
							>{:else}<span class="paddr" lang="en">{x.short}</span>{/if}</span
					>{#if x.name && x.short}<span class="paddr" lang="en">{x.short}</span>{/if}</span
				>{#if x.tags.length || x.firstSeen}<span class="tags" data-testid="card-tags"
						>{#each x.tags as tg, k (k)}<TapNote
								label={pw.cardTag(tg, { recorded, pinned: x.pinned })}
								note={tagDetail(tg, x.answered)}
								cls={[
									'tag',
									tg.kind === 'OnBlockList' || tg.kind === 'ProviderFlag' ? 'block' : '',
									att?.tags.has(tg.kind) ? 'attn' : ''
								]
									.filter(Boolean)
									.join(' ')}
								tag={tg.kind}
							/>{/each}{#if x.firstSeen}<span class="tag" data-tag="FirstSeen"
								>{cw.firstSeen(x.firstSeen)}</span
							>{/if}</span
					>{/if}</span
			>{:else if x.kind === 'arg'}<span class="thing arg"
				><span class="k" lang="en">{x.name}</span>{#if x.address && x.symbol}<TokenDisc
						address={x.address}
						symbol={x.symbol}
						size={16}
					/><Third text={x.symbol} cls="sym" />{:else if x.address}<Identicon
						address={x.address}
						size={16}
					/>{/if}{#if x.long}<button
						type="button"
						class="arglink"
						data-testid="card-long-int"
						onclick={() => what && onlayer('facts', what.sources)}>{x.value}</button
					>{:else}<span
						class:paddr={!!x.symbol}
						lang={x.value === cw.you || x.you || x.inferred ? undefined : 'en'}>{x.value}</span
					>{#if x.symbolClaim}{@render claimed()}{/if}{#if x.inferred}<span
							class="imark"
							data-testid="card-inferred"
							title={w.grade.interpretation}
							aria-label={w.grade.interpretation}><GradeMark grade="interpretation" compact /></span
						>{/if}{/if}</span
			>{:else if x.kind === 'link'}<button
				type="button"
				class="thing arglink"
				data-testid="card-args"
				onclick={() => what && onlayer('facts', what.sources)}>{x.text}</button
			>{:else if x.kind === 'text'}<span class="thing" class:mono={x.mono} lang={x.lang}
				>{x.text}</span
			>{:else}{@const never: never = x}{void never}{/if}
	{/each}
{/snippet}

<!-- One row of the card: a short label left, things right, the grade mark at the end. -->
{#snippet row(r: CardRow)}
	{@const a = r.answer}
	<div
		class="row"
		class:attn={amberRow(r)}
		data-attention={amberRow(r) ? 'standing' : undefined}
		data-testid="answer-{r.key}"
	>
		<dt>{r.label}</dt>
		<dd>
			<span class="vals"
				>{#if r.things && r.things.length}{@render things(r.things)}{:else}<span
						class="sentence"
						lang={a.verbatim ? 'en' : undefined}>{@render glued(glue(pieces(a), i18n.code))}</span
					>{/if}{#if r.extra.length}{@render things(r.extra)}{/if}</span
			>{@render mark(r)}
			{#if r.key === 'later' && card && card.laterTokens.length > SHOWN}
				<!-- Several tokens the sentence names three of: all of them, opened in place. -->
				<span class="thing cgroup"
					><span class="glead"
						>{#if opened.later}{#each card.laterTokens as t, k (k)}{@render asset(
									t
								)}{/each}{/if}<button
							type="button"
							class="more"
							data-testid="card-more"
							aria-expanded={!!opened.later}
							onclick={() => toggle('later')}
							>{opened.later ? cw.less : cw.moreTokens(card.laterTokens.length - SHOWN)}</button
						></span
					></span
				>
			{/if}
			{#if r.notes.length}<span class="notes"><Unbroken text={r.notes.join(' · ')} /></span>{/if}
			{#if r.key === 'now' && mc?.rerun}{@render rerunLine(mc.rerun)}{/if}
			{#if r.key === 'later' && mc?.later}<span class="notes" data-testid="card-later-unchecked"
					><Msg msg={mc.later.msg} code={i18n.code} {intl} /></span
				><span class="notes" data-testid="card-later-next">{mw.nextStep}</span>{/if}
		</dd>
	</div>
{/snippet}

<!-- No overview from the core: the caption and the network chip only, no card guessed. -->
<section
	class="card"
	class:bare={!ov}
	data-testid="overview"
	aria-label={w.what}
	aria-busy={checking}
>
	{#if checking}<span class="progress" aria-hidden="true"></span>{/if}
	<p class="caption">
		<span>{m.kindPlain[report.kind] ?? t.kind[report.kind] ?? report.kind}</span
		>{#if chain}<!-- The separator stays with the chain it introduces; the tag after it may wrap on its own. --><span
				class="on"
				><span aria-hidden="true">{SPACE}·{SPACE}</span
				>{#if onnetwork && chainTag && chainTag !== 'request'}<button
						type="button"
						class="chain chip-btn"
						data-testid="network-chosen"
						title={w.changeNetwork}
						onclick={onnetwork}
						><ChainLogo {chainId} size={14} />{chain}<span class="rec">{w.chainTag[chainTag]}</span
						></button
					>{:else}<span
						class="chain"
						data-testid={chainTag ? 'network-chosen' : undefined}
						title={chainClaim ? w.chainClaim : undefined}
						><ChainLogo {chainId} size={14} />{chain}</span
					>{/if}</span
			>{#if !(onnetwork && chainTag && chainTag !== 'request')}{#if chainTag && chainTag !== 'request'}<span
						class="rec tag">{w.chainTag[chainTag]}</span
					>{:else if recorded}<span class="rec tag" data-testid="card-rec-tag"
						>{example ? w.example : w.recorded}</span
					>{/if}{/if}{/if}
	</p>
	{#if below}{@render below()}{/if}

	{#if ov && card}
		<div class="answers" data-testid="simple">
			<!-- The action word (the showcase's checks find the title by its class). -->
			<!-- A descriptor's own words are shown as they are (untranslated), with whose they are. -->
			<h2 class="intent title" lang={card.attribution ? 'en' : undefined}>
				{#if card.attribution}<Third text={card.title} max={120} />{:else}<Unbroken
						text={card.title}
					/>{/if}
			</h2>
			{#if card.attribution}{@const at = card.attribution}
				<p class="attribution" data-testid="card-attribution">
					<span>{at.caption}</span>{#if at.grade && attributionMark}{@render gradeButton(
							attributionMark,
							at.grade,
							at.layer,
							at.sources,
							false,
							'attribution'
						)}{/if}
				</p>{/if}
			<!-- The account that acts, once, by the kind of request (签名者 / 智能账户);
			     when the request names none, that, never nothing. -->
			{#if card.sender}{@const s = card.sender}
				<p class="sender" data-testid="card-sender" data-role={s.role}>
					{#if s.address}<span class="k">{cw.sender[s.role]}</span><span
							class="addr"
							title={s.address}
							><Identicon address={s.address} size={16} />{#if s.name}<span class="pname" lang="en"
									><Third text={s.name} max={40} /></span
								>{/if}<span class:paddr={!!s.name} lang="en"
								><Unbroken text={short4(s.address)} /></span
							></span
						>{:else}<span data-testid="card-no-sender">{cw.noSender[s.role]}</span>{/if}
				</p>{/if}
			<!-- A transaction entered by its hash: what the chain recorded (the receipt's facts, one
			     RPC's answer), as the card's first row, apart from the re-run below. -->
			{#if mc}{@const c = mc.chain}
				<!-- 链上 / On chain: the receipt in one line (status · time · fee); its block, place,
				     exact fee and confirmations are step ①'s. -->
				<div class="onchain" data-testid="card-onchain">
					<span class="k">{mw.onChain}</span>
					<p class="chips">
						<span class="st" data-testid="onchain-status" data-status={c.status}
							>{mcw.status[c.status]}</span
						>{#if c.time != null}<span class="sep" aria-hidden="true">·</span><span
								data-testid="onchain-time">{timeText(c.time, intl)}</span
							>{/if}{#if c.fee}<span class="sep" aria-hidden="true">·</span><span
								data-testid="onchain-fee"
								title={c.fee.exact}>{mcw.fee(c.fee.text)}</span
							>{/if}
					</p>
				</div>
				<!-- One of Elume's recorded cases is built from this transaction: a link to it (u23 D9). -->
				{#if caseOfTx(mined?.hash) && !recorded}<p class="case-link" data-testid="card-case-link">
						{mw.recordedCase}
						<a href={i18n.href(resolve('/cases/[id]', { id: caseOfTx(mined?.hash)! }))}
							>{mw.openCase}</a
						>
					</p>{/if}
			{/if}
			<!-- What the core says to read first (a block-list hit, where proceeds go…): right under
			     the title, above the rows, with its grade mark; the rows support it. On the amber line a
			     fact's mark is its word: a tick after a warning would read as "this is fine". -->
			<!-- The lead (D2): the request's one sentence, first, with its grade mark and captions; the
			     rows below support it (a row that would only repeat it is left out). -->
			{#if card.lead}{@const L = card.lead}
				{@const lr = { key: 'what', answer: L.answer, things: null, extra: [] }}
				{@const lm = markOfCardRow(lr, basesFor)}
				<p class="lead" data-testid="card-lead">
					<span class="sentence" lang={L.answer.verbatim ? 'en' : undefined}
						>{@render glued(glue(pieces(L.answer), i18n.code))}</span
					>{#if L.answer.grade && lm}{@render gradeButton(
							lm,
							L.answer.grade,
							L.answer.layer,
							L.answer.sources,
							false,
							'lead'
						)}{/if}
					{#if L.notes.length}<span class="notes" data-testid="card-lead-notes"
							><Unbroken text={L.notes.join(' · ')} /></span
						>{/if}
				</p>
			{/if}
			{#each card.points as pt, i (i)}
				<p class="point" class:attn={att?.points} data-testid="card-point">
					<span lang={pt.verbatim ? 'en' : undefined}><Unbroken text={pt.text} /></span
					>{#if pt.notes.length}<span class="notes"
							>{SPACE}·{SPACE}<Unbroken text={pt.notes.join(' · ')} /></span
						>{/if}{#if pt.grade}{@render gradeButton(
							markOfPoint(pt, basesFor) ?? pt.grade,
							pt.grade,
							pt.layer,
							pt.sources,
							!!att?.points,
							`point-${i}`
						)}{/if}
				</p>{/each}
			<!-- The message to sign is the request's words, never Elume's (u23 F4): framed and captioned
			     as such, hidden and direction-changing characters as escapes, long blank runs collapsed
			     with a mark saying how much; when it has such characters, the card says so first. -->
			{#if text}
				{#if hasHidden(text)}<p class="point attn" data-testid="card-hidden-chars">
						{cw.hiddenChars}
					</p>{/if}
				<figure class="quoted" data-testid="message">
					<figcaption>{cw.messageFrame}</figcaption>
					<blockquote class="message">
						<Third {text} max={4000} lang="" collapse />
					</blockquote>
				</figure>
			{/if}
			<!-- Labels longer than a phone's label column holds beside a whole amount ("Содержание",
			     "Simulação"): on a phone each label goes above its value, as at 360 px. -->
			<dl class="rows" class:long-labels={card.rows.some((r) => longLabel(r.label))}>
				{#each card.rows as r (r.key === 'call' ? `call-${r.n}` : r.key)}{@render row(r)}{/each}
			</dl>
			{#if mc?.rerun && !card.rows.some((r) => r.key === 'now')}{@render rerunLine(mc.rerun)}{/if}
			{#if card.failNote}<p class="fail-note" data-testid="card-fail-note">{card.failNote}</p>{/if}
			{#if card.precompile}<p class="fail-note" data-testid="card-precompile">
					{card.precompile}
				</p>{/if}
			{#if card.signerDelegate}{@const sd = card.signerDelegate}
				<!-- The signer's own account runs a delegate's code (EIP-7702): attached to "你". -->
				<p class="signer-note" data-testid="card-signer-delegated">
					{@render glued(
						glue(
							[
								{ text: cw.signerDelegated[0], address: null },
								{ text: sd.name ?? short4(sd.address), address: sd.address },
								{ text: cw.signerDelegated[1], address: null }
							],
							i18n.code
						)
					)}{#if sd.grade}{@render gradeButton(
							sd.grade,
							sd.grade,
							'facts',
							["The signer's account is delegated (EIP-7702)"],
							false,
							'signer-delegated'
						)}{/if}
				</p>
			{/if}
			<!-- What the marks mean: one quiet line, always in sight; each in plain words on tap. -->
			<div class="legend" data-testid="legend">
				{#each legendMarks as k (k)}<button
						type="button"
						class="lg-key"
						data-mark={k}
						aria-expanded={legendOpen === k}
						onclick={() => (legendOpen = legendOpen === k ? null : k)}
						><span class="lg-mark"><GradeMark grade={k} compact /></span>{w.grade[k]}</button
					>{/each}
				{#if legendOpen}<p class="lg-say" data-testid="legend-say">
						{lw.legend[legendOpen]}
					</p>{/if}
			</div>
		</div>
	{/if}
</section>

<style>
	.card {
		position: relative;
		overflow: hidden;
		display: grid;
		gap: var(--space-4);
		padding: var(--space-5) var(--space-6);
		border: 1px solid var(--line-strong);
		border-radius: calc(var(--radius-lg) + 0.25rem);
		background: var(--surface);
		box-shadow: var(--shadow);
	}
	.progress {
		position: absolute;
		inset: 0 0 auto;
		height: 2px;
		background: linear-gradient(90deg, transparent, var(--accent), transparent);
		background-size: 50% 100%;
		animation: slide 1.2s linear infinite;
	}
	@keyframes slide {
		from {
			background-position: -50% 0;
		}
		to {
			background-position: 150% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.progress {
			animation: none;
		}
	}
	.title {
		margin: 0;
		font-size: clamp(1.15rem, 3.8vw, 1.45rem);
		font-weight: 650;
		line-height: 1.3;
	}
	/* Attention (attention.ts): an amber rule, a faint tint and heavier weight; never red, no icon. */
	.point.attn {
		padding: var(--space-2) var(--space-3);
		border-left: 3px solid var(--attention);
		border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
		background: var(--attention-bg);
		color: var(--ink);
		font-weight: 600;
	}
	.row.attn dd {
		padding-left: var(--space-2);
		border-left: 3px solid var(--attention);
		font-weight: 600;
	}
	.row.attn dt {
		color: var(--attention-ink);
		font-weight: 600;
	}
	.card :global(.tag.attn),
	.card :global(.tag.block.attn) {
		border: 1px solid var(--attention);
		background: var(--attention-bg);
		color: var(--attention-ink);
		font-weight: 600;
	}
	.fail-note {
		margin: calc(-1 * var(--space-2)) 0 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.signer-note {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.3rem;
		margin: calc(-1 * var(--space-2)) 0 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--space-3);
		align-items: baseline;
		margin-top: calc(-1 * var(--space-2));
		color: var(--ink-3);
		font-size: var(--text-xs);
		line-height: 1.5;
	}
	.lg-key {
		display: inline-flex;
		gap: 0.3em;
		align-items: baseline;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	/* The mark at the word's size, centred on its line. */
	.lg-mark {
		align-self: center;
		font-size: 1em;
	}
	.lg-key[aria-expanded='true'] {
		color: var(--ink);
	}
	.lg-say {
		flex-basis: 100%;
		margin: 0.15rem 0 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	/* Label left, things right (Rabby's shape). */
	.rows {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: var(--space-2) var(--space-4);
		margin: 0;
	}
	.row {
		display: contents;
	}
	.row dt {
		color: var(--ink-3);
		font-size: var(--text-sm);
		line-height: 1.9;
		white-space: nowrap;
	}
	.row dd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem var(--space-2);
		margin: 0;
		min-width: 0;
		line-height: 1.6;
	}
	/* The things take the row; the grade mark stays at the end of its first line. */
	.vals {
		display: inline-flex;
		flex: 1 1 0;
		flex-wrap: wrap;
		align-items: center;
		align-content: flex-start;
		gap: 0.25rem 0.9rem;
		min-width: 0;
	}
	.thing {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		overflow-wrap: anywhere;
	}
	.arg .k,
	.cgroup .k {
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	/* A label and a number never break inside a word or number: the value wraps under the label. */
	.thing.arg,
	.members li {
		flex-wrap: wrap;
		overflow-wrap: normal;
	}
	/* Each part one unit (a number never splits, "至少" stays whole); only a part wider than the
	   whole column breaks, anywhere, as a last resort: never hidden, never past the card. */
	.thing.arg > *,
	.members .k,
	.amt,
	.signed {
		word-break: keep-all;
		overflow-wrap: anywhere;
	}
	/* A number holds together (a decimal comma is no place to break: "+0,999…"); a qualifier
	   before it ("至少 12.53…") may still go on the line above. Only a number longer than a line
	   may break inside. The sign is joined to it by a word joiner (U+2060): never "+" alone at a
	   line's end (Japanese line breaking allowed it). */
	.signed:not(.long) .amt {
		overflow-wrap: normal;
		word-break: normal;
	}
	/* A group (payments, what an order gives and gets): its own line, its members under it
	   (not the global .group: its margins are the steps'). */
	.cgroup {
		flex-basis: 100%;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.25rem;
	}
	.glead {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.6rem;
	}
	.more {
		padding: 0 0.4rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: var(--text-xs);
		line-height: 1.6;
		cursor: pointer;
	}
	.more:hover,
	.more:focus-visible {
		color: var(--ink);
	}
	.members {
		display: grid;
		gap: 0.15rem;
		margin: 0;
		padding: 0 0 0 0.25rem;
		list-style: none;
		font-size: var(--text-sm);
	}
	.members .amt {
		font-weight: 500;
	}
	.members li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
	}
	.arrow {
		color: var(--ink-3);
	}
	.you {
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink);
		font-size: var(--text-xs);
		font-weight: 600;
	}

	/* A control change reads as one text, its addresses (identicon, short form) inside it. */
	.thing.write {
		display: block;
	}
	.write .addr {
		margin: 0 0.2em;
	}
	/* A member the run did not confirm as stated: said beside it, in neutral ink. */
	.unconfirmed {
		padding: 0 0.3rem;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-2);
		font-size: var(--text-xs);
	}
	/* A batch member's own expiry, beside its token and amount (neutral ink; expired: outlined). */
	.expiry {
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.expiry.expired {
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink);
	}
	/* A said line (the delegation that stays, a grant to no code): its own line on the row. */
	.thing.said {
		flex-basis: 100%;
	}
	/* A mined transaction's receipt facts: the card's first row, its label in the label colour. */
	.onchain {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0 var(--space-3);
		font-size: var(--text-sm);
	}
	.onchain .k {
		color: var(--ink-3);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.4rem;
		margin: 0;
		color: var(--ink-2);
	}
	/* The receipt's status with the weight a run's result has on a request's card. */
	.chips .st {
		color: var(--ink);
	}
	.chips .sep {
		color: var(--ink-3);
	}
	.rerun-line {
		flex-basis: 100%;
		color: var(--ink-3);
		font-size: var(--text-sm);
		line-height: 1.45;
	}
	/* The re-run is not the chain's: the attention level (amber rule, tint, weight; never red). */
	.rerun-line.mined-attn {
		padding: var(--space-1) var(--space-2);
		border-left: 3px solid var(--attention);
		border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
		background: var(--attention-bg);
		color: var(--ink);
		font-weight: 600;
	}
	/* The account that acts: a quiet line under the title, its label in the label colour. */
	.sender {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.4rem;
		margin: -0.5rem 0 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.sender .addr {
		color: var(--ink-2);
	}
	/* A party's role before its chip (a batch call's row): quiet, the label colour, never bold. */
	.role {
		flex: none;
		align-self: baseline;
		margin-right: 0.15rem;
		color: var(--ink-3);
		font-size: var(--text-sm);
		font-weight: 400;
	}
	/* Whose words a descriptor's title is: under it, quiet. */
	.attribution {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.4rem;
		margin: -0.5rem 0 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.fn {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}
	.members .k {
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	/* A descriptor's own words (its field labels), untranslated: quiet, marked as quoted. */
	.authored {
		font-style: italic;
	}
	.authored::before {
		content: '“';
	}
	.authored::after {
		content: '”';
	}
	.raw {
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	/* A symbol that is the token's own claim: a quiet outlined word, never a warning colour. */
	/* Never split ("自 / 报"): one unit, on its own if it must wrap. */
	.card :global(.claim) {
		flex: none;
		padding: 0 0.25rem;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-sm);
		background: none;
		color: var(--ink-3);
		font: inherit;
		font-size: var(--text-xs);
		white-space: nowrap;
		cursor: pointer;
	}
	/* A value that is a reading (an inferred amount): its grade mark beside it. */
	.imark {
		color: var(--ink-3);
		font-size: 0.875rem;
	}
	/* A contract's own words (a revert reason). */
	.thing.mono {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
	}
	/* The arguments' count: opens step ①'s table. */
	.arglink {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		/* A button centres its lines: this one reads as text, from the left like the rest. */
		text-align: start;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	/* The lead (D2): the request's one sentence, the first thing read on the card, in body size
	   and full ink; its captions on their own line under it. */
	.lead {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.4rem;
		margin: 0;
		color: var(--ink);
		font-size: var(--text-base, 1rem);
		font-weight: 500;
		line-height: 1.45;
	}
	.lead .sentence {
		flex: 1 1 0;
		min-width: 0;
	}
	.lead .mark {
		margin-top: 0.25rem;
	}
	.lead .notes {
		flex-basis: 100%;
		font-weight: 400;
	}
	/* The line's point: what the core says to read first, under the row, in full ink. */
	.point {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.4rem;
		margin: 0;
		padding-left: 0.5rem;
		border-left: 2px solid var(--ink-2);
		color: var(--ink);
		font-size: var(--text-sm);
		line-height: 1.45;
	}
	.you-of {
		margin-left: 0.2em;
	}
	.amt {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.sign {
		margin-right: -0.2rem;
		font-weight: 600;
	}
	/* An asset: its disc centred on the first line; beside it a body that wraps between its
	   parts (the amount with its symbol, then the claim label, under the amount). */
	.thing.asset {
		align-items: flex-start;
	}
	.dline {
		display: inline-flex;
		flex: none;
		align-items: center;
		height: 1lh;
	}
	.abody {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.35rem;
		min-width: 0;
	}
	/* The sign and the number never part or split; a long symbol wraps whole, under them. */
	.atext {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: baseline;
		column-gap: 0.3em;
		min-width: 0;
	}
	.atext :global(.sym) {
		overflow-wrap: anywhere;
		word-break: normal;
	}
	/* A group's amount and symbol keep the spacing of the line they sit on. */
	.atext.gi {
		column-gap: 0.35rem;
	}
	.atext .sign {
		margin-right: 0;
	}
	.atext .amt {
		margin-right: 0;
	}
	/* A party: identicon and name on one line, the short address after them (muted mono),
	   wrapping only when the line is full; then the core's tags. */
	.party {
		flex-wrap: wrap;
		gap: 0.3rem 0.5rem;
	}
	.who {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 0.4rem;
		min-width: 0;
	}
	.head {
		display: inline-flex;
		align-items: flex-start;
		gap: 0.35rem;
		min-width: 0;
	}
	/* Beside the name's first line when the name wraps. */
	.head > :global(.identicon) {
		margin-top: calc((1.6em - 18px) / 2);
	}
	.pname {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	/* A name longer than the column breaks rather than leave the card. */
	.pname :global(.third) {
		overflow-wrap: anywhere;
	}
	.paddr {
		color: var(--ink-3);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		white-space: nowrap;
	}
	.head .paddr {
		color: inherit;
		font-size: var(--text-sm);
	}
	.tags {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.card :global(.tag) {
		padding: 0 0.35rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-2);
		font-size: var(--text-xs);
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	/* A block list's tag: a fact about a list, first, a heavier neutral outline (never red). */
	.card :global(.tag.block) {
		border: 2px solid var(--ink-2);
		color: var(--ink);
		font-weight: 600;
	}
	.sentence {
		overflow-wrap: anywhere;
	}
	.row .notes {
		flex-basis: 100%;
	}
	/* The evidence grade: a shape, not a colour; its word on hover and to a screen reader. */
	.mark {
		flex: none;
		align-self: flex-start;
		margin-top: 0.35rem;
		margin-left: auto;
		padding: 0 0.2rem;
		border: 0;
		background: none;
		color: var(--ink-3);
		font: inherit;
		font-size: 0.875rem;
		line-height: 1;
		cursor: pointer;
	}
	/* Centred on the first line of the smaller text: (line height − 0.875rem) / 2. */
	.point .mark {
		margin-top: 0.15rem;
	}
	.attribution .mark {
		margin-top: 0.2rem;
	}
	/* A fact on an amber line, as its word: legend-sized; on a point line on its baseline, on a
	   row centred on the row's first line (1.6rem high). */
	.mark.worded {
		margin-top: calc((1.6rem - 1em) / 2);
		font-size: var(--text-xs);
		font-weight: 400;
		white-space: nowrap;
	}
	.point .mark.worded {
		align-self: baseline;
		margin-top: 0;
	}
	.mark:hover,
	.mark:focus-visible,
	.mark[aria-expanded='true'] {
		color: var(--ink);
	}
	.mark:focus-visible {
		outline: none;
		box-shadow: var(--focus);
	}
	/* What a grade means, opened by a tap on its mark: a line of its own under the value. */
	.mark-note {
		flex-basis: 100%;
		display: block;
		margin: 0.15rem 0 0.25rem;
		padding: 0.3rem 0.5rem;
		border-left: 2px solid var(--line-strong);
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 400;
		line-height: 1.45;
		letter-spacing: normal;
		text-transform: none;
		white-space: normal;
	}
	.mark-step {
		display: inline;
		margin-left: 0.5em;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.15em;
		cursor: pointer;
	}
	.mark-step:focus-visible {
		outline: none;
		box-shadow: var(--focus);
	}
	.caption {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.4em;
		margin: 0;
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.chip-btn {
		padding: 0.05rem 0.4rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: none;
		color: inherit;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		cursor: pointer;
	}
	.rec {
		margin-left: 0.5em;
		padding: 0 0.3em;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		font-weight: 500;
		letter-spacing: 0;
	}
	.on {
		display: inline-flex;
		align-items: center;
		white-space: nowrap;
	}
	/* A tag after the chain, its own item of the caption: it wraps alone when the line is full. */
	.rec.tag {
		margin-left: 0;
	}
	.chain {
		display: inline-flex;
		align-items: center;
		gap: 0.3em;
	}
	.answers {
		display: grid;
		gap: var(--space-3);
	}
	.addr {
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
		vertical-align: -0.12em;
		white-space: nowrap;
	}
	/* A closing mark or possessive glued into the chip ("…2f34)", "…2f34’s"): set against the
	   address, not a gap away from it. */
	.addr .suffix {
		margin-left: -0.25em;
	}
	.notes {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
		line-height: 1.45;
	}
	.case-link {
		margin: 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.quoted {
		display: grid;
		gap: var(--space-1);
		margin: 0;
	}
	.quoted figcaption {
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.message {
		margin: 0;
		padding: var(--space-2) var(--space-3);
		border-left: 3px solid var(--line-strong);
		color: var(--ink-2);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font-size: var(--text-sm);
	}
	h2.intent {
		margin: 0;
		font-size: 1.3rem;
	}
	/* No overview: the caption and the network chip, not a card. */
	.card.bare {
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
	}
	@media (max-width: 40rem) {
		.card:not(.bare) {
			padding: var(--space-4);
		}
		/* A phone: the value column a little wider, so a long amount keeps whole at 390 px. */
		.rows {
			column-gap: var(--space-3);
		}
	}
	/* A narrow phone (360 px and less): each row's label above its value, the value the card's
	   whole width (an amount's digits break only when the number alone is wider than the card);
	   the grade mark at the right of the label's line. */
	@media (max-width: 22.5rem) {
		.rows {
			grid-template-columns: minmax(0, 1fr);
			row-gap: var(--space-3);
		}
		.row {
			display: block;
			position: relative;
		}
		.row dt {
			padding-right: 2.5rem;
		}
		.row dd > .mark {
			position: absolute;
			top: calc((1.9 * var(--text-sm) - 0.875rem) / 2);
			right: 0;
			margin: 0;
		}
		.row dd > .mark.worded {
			top: calc((1.9 * var(--text-sm) - var(--text-xs)) / 2);
		}
		/* The amber rule beside the value, as on a wide screen. */
		.row.attn dd {
			margin-top: 0.15rem;
		}
	}
	@media (min-width: 22.5001rem) and (max-width: 25rem) {
		.rows.long-labels {
			grid-template-columns: minmax(0, 1fr);
			row-gap: var(--space-3);
		}
		.long-labels .row {
			display: block;
			position: relative;
		}
		.long-labels .row dt {
			padding-right: 2.5rem;
		}
		.long-labels .row dd > .mark {
			position: absolute;
			top: calc((1.9 * var(--text-sm) - 0.875rem) / 2);
			right: 0;
			margin: 0;
		}
		.long-labels .row dd > .mark.worded {
			top: calc((1.9 * var(--text-sm) - var(--text-xs)) / 2);
		}
		/* The amber rule beside the value, as on a wide screen. */
		.long-labels .row.attn dd {
			margin-top: 0.15rem;
		}
	}
</style>
