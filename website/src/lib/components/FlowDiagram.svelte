<script lang="ts">
	// How a payment flows, for the home page: wide (a row with the server below) and narrow (a column) drawings of
	// the same graph, switched by CSS. Colours come from the theme variables, so it follows light and dark.
	import { t } from '#lib/i18n/index.ts';

	interface Node {
		/** Which box: the same box in both drawings. */
		id: string;
		x: number;
		y: number;
		title: string;
		sub: string;
		/** A sub3 piece (hosted pages, API): drawn with the accent. */
		sub3?: boolean;
		mono?: boolean;
		/** Width, if not the layout's. */
		w?: number;
	}
	interface Edge {
		d: string;
		label?: string;
		lx?: number;
		ly?: number;
		dashed?: boolean;
	}
	interface Layout {
		id: string;
		width: number;
		height: number;
		w: number;
		h: number;
		nodes: Node[];
		edges: Edge[];
	}

	// Paths, product names and code stay as they are in every language.
	const text = $derived({
		app: { id: 'app', title: t('home.flowApp'), sub: t('home.flowAppSub') },
		hosted: {
			id: 'hosted',
			title: t('home.flowHosted'),
			sub: '/login · /checkout',
			sub3: true,
			mono: true
		},
		wallet: { id: 'wallet', title: t('home.flowWallet'), sub: t('home.flowWalletSub') },
		arc: { id: 'arc', title: 'Arc', sub: t('home.flowArcSub') },
		payout: { id: 'payout', title: t('home.flowPayout'), sub: t('home.flowPayoutSub') },
		server: { id: 'server', title: t('home.flowServer'), sub: t('home.flowServerSub') },
		api: { id: 'api', title: t('home.flowApi'), sub: 'GET /v1/access', sub3: true, mono: true }
	});

	const wide: Layout = $derived({
		id: 'row',
		width: 1000,
		height: 232,
		w: 184,
		h: 64,
		nodes: [
			{ x: 0, y: 0, ...text.app },
			{ x: 272, y: 0, ...text.hosted },
			{ x: 544, y: 0, ...text.wallet },
			{ x: 816, y: 0, ...text.arc },
			{ x: 0, y: 166, ...text.server },
			{ x: 272, y: 166, ...text.api },
			{ x: 816, y: 166, ...text.payout }
		],
		edges: [
			{ d: 'M184 32H270', label: t('home.edgeOpens'), lx: 228, ly: 24 },
			{ d: 'M456 32H542', label: t('home.edgeSignPay'), lx: 500, ly: 24 },
			{ d: 'M728 32H814', label: t('home.edgeSendsUsdc'), lx: 772, ly: 24 },
			{ d: 'M908 64V164', label: t('home.edgeYourShare'), lx: 916, ly: 118 },
			{ d: 'M92 64V164', label: t('home.edgeResult'), lx: 100, ly: 118 },
			{ d: 'M184 198H270', label: t('home.edgeAsks'), lx: 228, ly: 190 },
			{
				d: 'M850 64V112H364V164',
				label: t('home.edgeReadsChain'),
				lx: 607,
				ly: 104,
				dashed: true
			}
		]
	});

	const narrow: Layout = $derived({
		id: 'column',
		width: 340,
		height: 424,
		w: 188,
		h: 56,
		nodes: [
			{ x: 0, y: 0, ...text.app },
			{ x: 0, y: 92, ...text.hosted },
			{ x: 0, y: 184, ...text.wallet },
			{ x: 0, y: 276, ...text.arc },
			{ x: 0, y: 368, ...text.payout },
			{ x: 216, y: 0, w: 124, ...text.server },
			{ x: 216, y: 92, w: 124, ...text.api }
		],
		edges: [
			{ d: 'M94 56V90' },
			{ d: 'M94 148V182' },
			{ d: 'M94 240V274' },
			{ d: 'M94 332V366' },
			{ d: 'M188 28H214' },
			{ d: 'M278 56V90' },
			{ d: 'M188 304H278V150', dashed: true }
		]
	});
	const pad = (l: Layout) => (l.id === 'column' ? 12 : 16);
</script>

{#snippet drawing(l: Layout)}
	<svg
		class="flow {l.id}"
		viewBox="-2 -2 {l.width + 4} {l.height + 4}"
		width={l.width + 4}
		height={l.height + 4}
		role="img"
		aria-labelledby="flow-{l.id}-title"
	>
		<title id="flow-{l.id}-title">{t('home.flowLabel')}</title>
		<defs>
			<marker
				id="flow-{l.id}-arrow"
				viewBox="0 0 8 8"
				refX="7"
				refY="4"
				markerWidth="7"
				markerHeight="7"
				orient="auto-start-reverse"
			>
				<path class="head" d="M0 0L8 4L0 8z" />
			</marker>
		</defs>
		{#each l.edges as e (e.d)}
			<path class="edge" class:dashed={e.dashed} d={e.d} marker-end="url(#flow-{l.id}-arrow)" />
			{#if e.label}
				<text
					class="label"
					x={e.lx}
					y={e.ly}
					text-anchor={e.d.includes('V') && !e.d.includes('H') ? 'start' : 'middle'}>{e.label}</text
				>
			{/if}
		{/each}
		{#each l.nodes as n (n.id)}
			<g class="node" class:sub3={n.sub3}>
				<rect x={n.x} y={n.y} width={n.w ?? l.w} height={l.h} rx="12" />
				<text class="title" x={n.x + pad(l)} y={n.y + l.h / 2 - 4}>{n.title}</text>
				<text class="sub" class:mono={n.mono} x={n.x + pad(l)} y={n.y + l.h / 2 + 14}>{n.sub}</text>
			</g>
		{/each}
	</svg>
{/snippet}

<figure class="diagram">
	{@render drawing(wide)}
	{@render drawing(narrow)}
</figure>

<style>
	.diagram {
		margin: 0;
	}
	.flow {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
		font-family: var(--sans);
	}
	.flow.column {
		display: none;
		max-width: 360px;
	}
	@media (max-width: 720px) {
		.flow.row {
			display: none;
		}
		.flow.column {
			display: block;
		}
	}
	rect {
		fill: var(--surface);
		stroke: var(--line-strong);
		stroke-width: 1;
	}
	.sub3 rect {
		fill: color-mix(in srgb, var(--accent) 7%, var(--surface));
		stroke: color-mix(in srgb, var(--accent) 45%, var(--line-strong));
	}
	.title {
		fill: var(--text);
		font-size: 14px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	.sub {
		fill: var(--muted);
		font-size: 12px;
	}
	.sub.mono {
		font-family: var(--mono);
		font-size: 11px;
	}
	.sub3 .sub {
		fill: var(--accent);
	}
	.edge {
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.25;
	}
	.edge.dashed {
		stroke-dasharray: 4 4;
	}
	.head {
		fill: var(--faint);
	}
	.label {
		fill: var(--muted);
		font-size: 11.5px;
	}
</style>
