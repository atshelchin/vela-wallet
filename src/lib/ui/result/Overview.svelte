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
	import { SPACE } from '../sep.ts';
	import { CHAIN_NAMES } from '../chains.ts';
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
	import { overviewWordsOf } from './words.ts';
	import { partyWordsOf, tagAnswered } from './party-words.ts';
	import type { LayerKey } from './layers.ts';

	let {
		report,
		g,
		onlayer,
		below,
		recorded = false,
		chainId: chosenChain = '',
		chainTag = null,
		onnetwork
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
	} = $props();

	provideGlossSeen();
	const t = $derived(i18n.t);
	const m = $derived(simpleOf(i18n.code));
	const w = $derived(overviewWordsOf(i18n.code));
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
	const chain = $derived(
		chainId ? (CHAIN_NAMES[chainId] ?? typedChain?.name ?? t.chain(chainId)) : ''
	);
	/** A name the interface does not know comes from a chain directory: said as its claim. */
	const chainClaim = $derived(
		!!chainId && !CHAIN_NAMES[chainId] && !!typedChain?.name && tag(typedChain.source) !== 'Elume'
	);
	const native = $derived(NATIVE_SYMBOL[chainId] ?? typedChain?.native?.symbol ?? m.native(null));
	const format = $derived.by(() => {
		const base = { code: i18n.code, intl, native, checking, nativeUnset: !chainId };
		return { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
	});
	const ov = $derived(overviewOf(report, format, w));
	const text = $derived(
		brief?.lead && tag(brief.lead.id) === 'SignMessage' ? messageOf(report) : null
	);
	const cw = $derived(cardWordsOf(i18n.code));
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
					notReduced: t.ticket.notReduced
				})
			: null
	);
	const what = $derived(ov?.what ?? null);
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
</script>

<!-- A value's evidence grade: a small shape (■ fact, ◆ simulation, ○ interpretation), its word
     on hover and to a screen reader; it opens the step the value comes from. -->
{#snippet mark(a: Answer)}
	{#if a.grade}<button
			type="button"
			class="mark"
			data-grade={a.grade}
			title={w.grade[a.grade]}
			aria-label={w.grade[a.grade]}
			onclick={() => onlayer(a.layer, a.sources)}
			>{a.grade === 'fact' ? '■' : a.grade === 'simulation' ? '◆' : '○'}</button
		>{/if}
{/snippet}

{#snippet asset(x: AssetThing)}
	<!-- The sign, amount and symbol wrap as one text beside the disc ("−0.0002 ETH"). -->
	<span class="thing asset"
		><TokenDisc address={x.address} symbol={x.symbol} size={18} /><span class="atext"
			>{#if x.sign}<span class="sign">{x.sign}{x.amount ? '' : ' '}</span>{/if}{#if x.amount}<span
					class="amt">{x.amount}</span
				>{/if}<span lang="en">{x.symbol}</span></span
		>{#if x.claim}{@render claimed()}{/if}</span
	>
{/snippet}

<!-- A symbol that is the token's own claim (its symbol()): a quiet mark, what it means on hover. -->
{#snippet claimed()}
	<span class="claim" data-testid="symbol-claim" title={cw.claimTitle}>{cw.claimMark}</span>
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
				/><span lang="en">{p.text}</span>{#if p.suffix}<span>{p.suffix}</span>{/if}</span
			>{:else}<span>{p.text}</span>{/if}{/each}
{/snippet}

{#snippet things(list: Thing[])}
	{#each list as x, i (i)}
		{#if x.kind === 'asset'}{@render asset(x)}{:else if x.kind === 'payments'}<span
				class="thing cgroup"
				data-testid="card-payments"
				><span class="glead"
					><span>{cw.payments(x.count)}</span>{#if x.total}<span class="k">{cw.total}</span
						>{@render asset(x.total)}{/if}<button
						type="button"
						class="more"
						data-testid="card-more"
						aria-expanded={!!opened.pays}
						onclick={() => toggle('pays')}>{opened.pays ? cw.less : cw.details}</button
					></span
				>{#if opened.pays}<ul class="members" data-testid="card-members">
						{#each x.items as p, k (k)}<li>
								<span class="amt">{p.amount}</span><span lang="en">{p.symbol}</span><span
									class="arrow"
									aria-hidden="true">→</span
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
					</ul>{/if}</span
			>{:else if x.kind === 'gives'}<span class="thing cgroup" data-testid="card-gives"
				><span class="glead"
					><span class="k">{cw.gives(x.items)}</span
					>{#each opened.gives ? x.groups : x.groups.slice(0, SHOWN) as gr, k (k)}<span
							class="thing asset"
							><TokenDisc address={gr.address} symbol={gr.symbol} size={18} />{#if gr.amount}<span
									class="amt">{gr.amount}</span
								>{/if}<span lang="en">{gr.symbol}</span>{#if gr.aside}<span class="paddr" lang="en"
									>{gr.aside}</span
								>{/if}{#if !gr.amount && gr.count > 1}<span class="amt">×{gr.count}</span
								>{/if}{#if gr.unconfirmed}<span class="unconfirmed" data-testid="unconfirmed"
									>{gr.unconfirmed}</span
								>{/if}</span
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
								>{fr.label}</span
							>{#if fr.value.kind === 'asset'}{@render asset(
									fr.value.asset
								)}{:else if fr.value.kind === 'address'}{#if fr.value.you}<span class="you"
										>{cw.you}</span
									>{/if}{@render at(fr.value.address)}{:else if fr.value.kind === 'raw'}<span
									class="raw"
									data-testid="card-raw">{cw.unresolved(fr.value.raw)}</span
								>{:else}<span lang="en">{fr.value.text}</span>{/if}{#if fr.warning}<span
									class="unconfirmed">{fr.warning}</span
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
					><span class="head"
						>{#if x.address}<Identicon address={x.address} size={18} />{/if}{#if x.name}<span
								class="pname"
								lang="en">{x.name}</span
							>{:else}<span class="paddr" lang="en">{x.short}</span>{/if}</span
					>{#if x.name && x.short}<span class="paddr" lang="en">{x.short}</span>{/if}</span
				>{#if x.tags.length || x.firstSeen}<span class="tags" data-testid="card-tags"
						>{#each x.tags as tg, k (k)}<span
								class="tag"
								class:block={tg.kind === 'OnBlockList' || tg.kind === 'ProviderFlag'}
								data-tag={tg.kind}
								title={tagDetail(tg, x.answered)}
								>{pw.cardTag(tg, {
									recorded,
									pinned: !!x.answered.lists || !!x.answered.profile
								})}</span
							>{/each}{#if x.firstSeen}<span class="tag" data-tag="FirstSeen"
								>{cw.firstSeen(x.firstSeen)}</span
							>{/if}</span
					>{/if}</span
			>{:else if x.kind === 'arg'}<span class="thing arg"
				><span class="k" lang="en">{x.name}</span>{#if x.address && x.symbol}<TokenDisc
						address={x.address}
						symbol={x.symbol}
						size={16}
					/><span lang="en">{x.symbol}</span>{:else if x.address}<Identicon
						address={x.address}
						size={16}
					/>{/if}{#if x.long}<button
						type="button"
						class="arglink"
						data-testid="card-long-int"
						onclick={() => what && onlayer('facts', what.sources)}>{x.value}</button
					>{:else}<span
						class:paddr={!!x.symbol}
						lang={x.value === cw.you || x.inferred ? undefined : 'en'}>{x.value}</span
					>{#if x.symbolClaim}{@render claimed()}{/if}{#if x.inferred}<span
							class="imark"
							data-testid="card-inferred"
							title={w.grade.interpretation}
							aria-label={w.grade.interpretation}>○</span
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
	<div class="row" data-testid="answer-{r.key}">
		<dt>{r.label}</dt>
		<dd>
			<span class="vals"
				>{#if r.things && r.things.length}{@render things(r.things)}{:else}<span
						class="sentence"
						lang={a.verbatim ? 'en' : undefined}>{@render glued(glue(pieces(a), i18n.code))}</span
					>{/if}{#if r.extra.length}{@render things(r.extra)}{/if}</span
			>{@render mark(a)}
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
			{#if r.notes.length}<span class="notes">{r.notes.join(' · ')}</span>{/if}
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
		<span>{m.kindPlain[report.kind] ?? t.kind[report.kind] ?? report.kind}</span>{#if chain}<span
				aria-hidden="true">{SPACE}·{SPACE}</span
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
					><ChainLogo {chainId} size={14} />{chain}{#if chainTag && chainTag !== 'request'}<span
							class="rec">{w.chainTag[chainTag]}</span
						>{:else if recorded}<span class="rec">{w.recorded}</span>{/if}</span
				>{/if}{/if}
	</p>
	{#if below}{@render below()}{/if}

	{#if ov && card}
		<div class="answers" data-testid="simple">
			<!-- The action word (the showcase's checks find the title by its class). -->
			<!-- A descriptor's own words are shown as they are (untranslated), with whose they are. -->
			<h2 class="intent title" lang={card.attribution ? 'en' : undefined}>{card.title}</h2>
			{#if card.attribution}{@const at = card.attribution}
				<p class="attribution" data-testid="card-attribution">
					<span>{at.caption}</span>{#if at.grade}<button
							type="button"
							class="mark"
							data-grade={at.grade}
							title={w.grade[at.grade]}
							aria-label={w.grade[at.grade]}
							onclick={() => onlayer(at.layer, at.sources)}
							>{at.grade === 'fact' ? '■' : at.grade === 'simulation' ? '◆' : '○'}</button
						>{/if}
				</p>{/if}
			<!-- What the core says to read first (a block-list hit, where proceeds go…): right under
			     the title, above the rows, with its grade mark; the rows support it. -->
			{#each card.points as pt, i (i)}
				<p class="point" data-testid="card-point">
					<span lang={pt.verbatim ? 'en' : undefined}>{pt.text}</span>{#if pt.notes.length}<span
							class="notes">{SPACE}·{SPACE}{pt.notes.join(' · ')}</span
						>{/if}{#if pt.grade}<button
							type="button"
							class="mark"
							data-grade={pt.grade}
							title={w.grade[pt.grade]}
							aria-label={w.grade[pt.grade]}
							onclick={() => onlayer(pt.layer, pt.sources)}
							>{pt.grade === 'fact' ? '■' : pt.grade === 'simulation' ? '◆' : '○'}</button
						>{/if}
				</p>{/each}
			{#if text}<blockquote class="message" data-testid="message">
					<span>{text}</span>
				</blockquote>{/if}
			<dl class="rows">
				{#each card.rows as r (r.key)}{@render row(r)}{/each}
			</dl>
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
	.thing.arg > *,
	.members .k,
	.amt {
		white-space: nowrap;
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
	.claim {
		padding: 0 0.25rem;
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	/* A value that is a reading (an inferred amount): its grade mark beside it. */
	.imark {
		color: var(--ink-3);
		font-size: 0.7rem;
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
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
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
	.atext {
		min-width: 0;
	}
	.atext .sign {
		margin-right: 0;
	}
	.atext .amt {
		margin-right: 0.3em;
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
	.tag {
		padding: 0 0.35rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-2);
		font-size: var(--text-xs);
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	/* A block list's tag: a fact about a list, first, a heavier neutral outline (never red). */
	.tag.block {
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
		margin-top: 0.45rem;
		margin-left: auto;
		padding: 0 0.2rem;
		border: 0;
		background: none;
		color: var(--ink-3);
		font: inherit;
		font-size: 0.7rem;
		line-height: 1;
		cursor: pointer;
	}
	.mark:hover,
	.mark:focus-visible {
		color: var(--ink);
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
	.notes {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
		line-height: 1.45;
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
	}
</style>
