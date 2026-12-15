<!--
	@component
	The flow picture: you on the left, the other side on the right, an arrow
	for each thing that leaves or arrives, labelled with its amount and asset.
	Solid: happens when it runs; dashed: can happen later. One line of legend.
	For a screen reader the picture is one image whose description is the
	intent sentence and what to watch (`description`).
-->
<script lang="ts">
	import Identicon from '../identity/Identicon.svelte';
	import { SPACE } from '../sep.ts';
	import TokenDisc from '../identity/TokenDisc.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import type { Flow, FlowNode } from './flow.ts';
	import type { GistAsset } from '../gist/types.ts';
	import { exactNumber, shortNumber, symbolOf } from './simple.ts';

	let {
		flow,
		description,
		sym,
		muted = false,
		quiet = false
	}: {
		flow: Flow;
		description: string;
		/** An asset's symbol as Simple writes it. */
		sym?: (asset: GistAsset | null) => string;
		/** What it grants cannot happen as things stand (expired, not yet effective): drawn greyed. */
		muted?: boolean;
		/** How Elume knows a party is said elsewhere (the overview's layers): not under its node. */
		quiet?: boolean;
	} = $props();
	const symbol = (a: Parameters<typeof symbolOf>[0]) => (sym ? sym(a) : symbolOf(a, native));
	const m = $derived(simpleOf(i18n.code));
	const intl = $derived(i18n.locale.intl);
	const native = $derived(i18n.t.gist.native);
	const hasDashed = $derived(flow.arrows.some((a) => a.dashed));
	const hasSolid = $derived(flow.arrows.some((a) => !a.dashed));
</script>

{#snippet node(n: FlowNode)}
	<div class="node" data-known={n.known ?? undefined}>
		<span class="pic" class:asset={n.look === 'asset'}>
			{#if n.look === 'asset'}
				<TokenDisc
					address={n.asset?.address ?? null}
					symbol={n.asset?.symbol ?? (n.asset?.native ? 'Ξ' : '·')}
					size={40}
				/>
			{:else if n.address && n.look !== 'site' && n.look !== 'new'}
				<!-- Every party with an address, "you" too: its identicon, which enlarges. -->
				<Identicon address={n.address} size={40} />
			{:else if n.look === 'site'}
				<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"
					><circle cx="12" cy="12" r="9" /><path
						d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"
					/></svg
				>
			{:else if n.look === 'new'}
				<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"
					><path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" /></svg
				>
			{:else}
				<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"
					><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.9-4 4-6 7.5-6s6.6 2 7.5 6" /></svg
				>
			{/if}
		</span>
		<!-- A short address is already shortened ("0x1234…abcd"): never clipped a second time. -->
		<span
			aria-hidden="true"
			class="label"
			class:short={n.label.includes('…')}
			title={n.address ?? undefined}
			lang={n.name ? 'en' : undefined}>{n.label}</span
		>
		{#if n.known && !quiet}<span class="known" aria-hidden="true" data-known={n.known}
				>{m.flow.knownCaption[n.known]}</span
			>{/if}
	</div>
{/snippet}

<figure class="flow" class:muted data-testid="flow">
	<div class="pic-row">
		<!-- The picture's words for a screen reader; its icons stay buttons (they enlarge). -->
		<span class="sr-only" role="img" aria-label={description}></span>
		<div class="grid" class:single={!flow.right}>
			{@render node(flow.left)}
			{#if flow.right}
				<div class="arrows" aria-hidden="true">
					{#each flow.arrows as a, i (i)}
						<div class="arrow" class:in={a.dir === 'in'} class:dashed={a.dashed}>
							<span class="tag">
								{#if a.doc}<svg viewBox="0 0 16 16" width="14" height="14" class="doc"
										><path d="M4 1.8h5.2L12.4 5v9.2H4zM9 1.8V5.2h3.4M6 8h4.4M6 10.6h4.4" /></svg
									>{/if}
								{#if a.leg}
									{#if a.leg.asset}<TokenDisc
											address={a.leg.asset.address}
											symbol={a.leg.asset.symbol ?? (a.leg.asset.native ? 'Ξ' : '·')}
											size={16}
										/>{/if}
									<span class="leg"
										>{#if a.leg.qualifier}<span class="q">{a.leg.qualifier}</span
											>{SPACE}{/if}{#if a.leg.text}<span class="raw">{a.leg.text}</span
											>{:else}{#if a.leg.amount && !a.leg.amount.unlimited}<span
													title={exactNumber(a.leg.amount, intl)}
													>{shortNumber(a.leg.amount, intl)}</span
												>{SPACE}{/if}<span lang="en">{symbol(a.leg.asset)}</span>{/if}</span
									>
								{:else if a.label}
									<!-- Each part of the label stays whole: "无上限", "没有到期时间". -->
									<span class="leg"
										>{#each a.label.split(' · ') as part, k (k)}{#if k > 0}{SPACE}<span
													class="dot"
													aria-hidden="true">·</span
												>{SPACE}{/if}<span class="nw">{part}</span>{/each}</span
									>
								{/if}
							</span>
							<span class="line"></span>
						</div>
					{/each}
				</div>
				{@render node(flow.right)}
			{/if}
		</div>
	</div>
	{#if flow.words}<p class="words">{flow.words}</p>{/if}
	{#if flow.right && hasDashed && hasSolid}
		<!-- Greyed (it will not happen): its words say so; no "solid/dashed" key beside them. -->
		<figcaption class="legend" aria-hidden="true" hidden={muted}>
			<!-- Only the dashed line needs a key (a solid one is what happens); only when both are drawn. -->
			{#if hasDashed && hasSolid}<span><span class="key dashed"></span>{m.legend.dashed}</span>{/if}
		</figcaption>
	{/if}
</figure>

<style>
	.flow {
		display: grid;
		gap: var(--space-3);
		margin: 0;
		width: 100%;
	}
	.grid {
		display: grid;
		grid-template-columns: 5.5rem minmax(0, 1fr) 5.5rem;
		align-items: start;
		gap: var(--space-2);
	}
	.grid.single {
		grid-template-columns: 5.5rem;
		justify-content: center;
	}
	.node {
		display: grid;
		justify-items: center;
		gap: 0.35rem;
		min-width: 0;
		text-align: center;
	}
	.pic {
		display: grid;
		place-items: center;
		width: 3.25rem;
		height: 3.25rem;
		border: 1px solid var(--line-strong);
		border-radius: 50%;
		background: var(--surface-2);
		color: var(--ink-2);
		overflow: hidden;
	}
	.pic :global(.identicon) {
		border-radius: 50%;
	}
	.pic.asset {
		border: 0;
		background: none;
	}
	.pic svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* How the other side is known: a calm solid ring for a listed protocol as published,
	   a dashed ring for an address Elume does not know. Shape and words, never colour. */
	.node[data-known='listed'] .pic {
		border: 2px solid var(--ink-2);
	}
	.node[data-known='unnamed'] .pic {
		border: 2px dashed var(--ink-3);
	}
	/* Listed, but its code is not what is on record: a double outline, and its caption in ink. */
	.node[data-known='differs'] .pic {
		border: 3px double var(--ink);
	}
	.known[data-known='differs'] {
		color: var(--ink);
		font-weight: 600;
	}
	.known {
		max-width: 100%;
		color: var(--ink-3);
		font-size: var(--text-xs);
		line-height: 1.3;
		text-align: center;
	}
	.label {
		max-width: 100%;
		font-size: var(--text-sm);
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: break-word;
		word-break: normal;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.label.short {
		display: block;
		overflow: visible;
		overflow-wrap: anywhere;
	}
	.arrows {
		display: grid;
		gap: var(--space-3);
		align-content: center;
		min-height: 3.25rem;
		padding-top: 0.2rem;
	}
	.arrow {
		display: grid;
		gap: 0.25rem;
		justify-items: center;
		min-width: 0;
	}
	.tag {
		display: inline-flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.3rem;
		max-width: 100%;
		font-size: var(--text-sm);
		line-height: 1.3;
		text-align: center;
	}
	.leg {
		font-weight: 600;
		overflow-wrap: break-word;
	}
	.nw {
		white-space: nowrap;
	}
	.dot {
		color: var(--ink-3);
	}
	.q {
		font-weight: 400;
		color: var(--ink-3);
	}
	.doc {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.3;
		color: var(--ink-3);
	}
	.line {
		position: relative;
		display: block;
		width: 100%;
		height: 0;
		border-top: 2px solid var(--ink-2);
	}
	.dashed .line {
		border-top-style: dashed;
		border-top-color: var(--ink-3);
	}
	.line::after {
		content: '';
		position: absolute;
		top: -6px;
		right: -1px;
		border: 5px solid transparent;
		border-left: 8px solid var(--ink-2);
		border-right: 0;
	}
	.dashed .line::after {
		border-left-color: var(--ink-3);
	}
	.in .line::after {
		right: auto;
		left: -1px;
		border-left: 0;
		border-right: 8px solid var(--ink-2);
	}
	.in.dashed .line::after {
		border-right-color: var(--ink-3);
	}
	.muted .grid {
		opacity: 0.45;
		filter: grayscale(1);
	}
	.words {
		text-align: center;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.3rem var(--space-4);
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.legend > span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.key {
		display: inline-block;
		width: 1.4rem;
		border-top: 2px solid var(--ink-2);
	}
	.key.dashed {
		border-top: 2px dashed var(--ink-3);
	}
	@media (max-width: 26rem) {
		.grid {
			grid-template-columns: 5.2rem minmax(0, 1fr) 5.2rem;
			gap: var(--space-1, 0.25rem);
		}
		.label {
			font-size: var(--text-xs);
		}
	}
</style>
