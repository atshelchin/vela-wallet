<script lang="ts">
	// /stats: sub3 in numbers, read from the Sub3Checkout contract (GET /v1/stats, GET /v1/stats/merchants). Every
	// number names the contract call it comes from, so anyone can check it on the explorer at the block shown.
	// The totals update quietly in the background; the merchant table changes only when the reader asks (opening,
	// paging, Refresh), so rows never move under someone reading them. When the totals show the table is behind,
	// the Refresh button says so.
	import Seo from '#lib/components/Seo.svelte';
	import { t, rich, money, number, date } from '#lib/i18n/index.ts';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import {
		merchantStats,
		network,
		stats,
		type MerchantStatsPage,
		type Network,
		type Stats
	} from '#lib/api.ts';
	import { ENVIRONMENT } from '#lib/config.ts';
	import { friendly } from '#lib/errors.ts';

	const TOTALS_EVERY_MS = 15_000;
	const PAGE_SIZE = 20;

	let net: Network | undefined = $state();
	let totals: Stats | undefined = $state();
	let list: MerchantStatsPage | undefined = $state();
	let offset = $state(0);
	let error = $state('');
	let loadingTable = $state(false);
	// The totals when the table was last read: when they move on, the table is behind.
	let tableAt: { merchants: number; payments: number } | undefined = $state();
	// Values that just changed, highlighted for a moment.
	let changed = $state(new Set<string>());

	const dec = $derived(net?.decimals ?? 6);
	/** "$1,234.56" from token units (cut to cents), in the reader's language. */
	const usd = (units: string | bigint | undefined): string =>
		units === undefined ? '—' : money(units, dec, { cut: true });
	const host = (url: string) => {
		try {
			return new URL(url).host;
		} catch {
			return '';
		}
	};

	const flows = $derived.by(() => {
		if (!totals) return undefined;
		const revenue = BigInt(totals.revenueUnits);
		const fees = BigInt(totals.feesUnits ?? '0');
		const registrations = BigInt(totals.registrationFeesUnits ?? '0');
		return {
			toMerchants: revenue - fees,
			sub3: fees + registrations,
			average: totals.payments > 0 ? revenue / BigInt(totals.payments) : 0n
		};
	});

	const explorer = $derived(
		net?.explorer && net.contract ? `${net.explorer}/address/${net.contract}` : ''
	);
	const testnet = $derived(ENVIRONMENT !== 'production');

	function remember(
		next: Record<string, string | number>,
		previous: Record<string, string | number>
	) {
		const keys = Object.keys(next).filter((k) => k in previous && previous[k] !== next[k]);
		if (keys.length === 0) return;
		changed = new Set([...changed, ...keys]);
		setTimeout(() => {
			changed = new Set([...changed].filter((k) => !keys.includes(k)));
		}, 1600);
	}
	const snapshot = (s: Stats | undefined, page: MerchantStatsPage | undefined) => {
		const values: Record<string, string | number> = {};
		if (s) {
			for (const k of ['merchants', 'products', 'payments', 'customers', 'revenueUnits'] as const)
				values[k] = s[k] ?? 0;
		}
		for (const m of page?.merchants ?? []) {
			values[`${m.handle}.payments`] = m.payments;
			values[`${m.handle}.customers`] = m.customers;
			values[`${m.handle}.revenue`] = m.revenueUnits;
			values[`${m.handle}.products`] = m.products;
		}
		return values;
	};

	/** The totals, quietly: a card changes (and glows for a moment) only when its number does. */
	let readingTotals = false;
	async function refreshTotals() {
		if (readingTotals) return;
		readingTotals = true;
		try {
			const s = await stats();
			remember(snapshot(s, undefined), snapshot(totals, undefined));
			totals = s;
			error = '';
		} catch (e) {
			// Keep the last numbers on screen; say they are stale.
			error = friendly(e);
		} finally {
			readingTotals = false;
		}
	}

	/** The merchant table, only when asked: on opening, paging and Refresh. */
	async function loadTable() {
		loadingTable = true;
		try {
			const [s, page] = await Promise.all([stats(), merchantStats({ offset, limit: PAGE_SIZE })]);
			remember(snapshot(s, page), snapshot(totals, list));
			totals = s;
			list = page;
			tableAt = { merchants: page.total, payments: s.payments };
			error = '';
		} catch (e) {
			error = friendly(e);
		} finally {
			loadingTable = false;
		}
	}

	async function go(to: number) {
		offset = Math.max(0, to);
		await loadTable();
	}

	onMount(() => {
		network()
			.then((n) => (net = n))
			.catch((e) => (error = friendly(e)));
		void loadTable();
		const timer = setInterval(() => {
			if (document.visibilityState === 'visible') void refreshTotals();
		}, TOTALS_EVERY_MS);
		const visible = () => {
			if (document.visibilityState === 'visible') void refreshTotals();
		};
		document.addEventListener('visibilitychange', visible);
		return () => {
			clearInterval(timer);
			document.removeEventListener('visibilitychange', visible);
		};
	});

	const lastPage = $derived(list ? offset + PAGE_SIZE >= list.total : true);
	const tableBehind = $derived(
		!!totals &&
			!!tableAt &&
			((totals.merchants ?? 0) !== tableAt.merchants || totals.payments !== tableAt.payments)
	);
</script>

<Seo title={t('stats.metaTitle')} description={t('stats.metaDescription')} path="/stats" />

<main class="page">
	<SiteHeader />

	<section class="intro">
		<h1>{t('stats.title')}</h1>
		<p class="lead">
			{t(testnet ? 'stats.leadTestnet' : 'stats.lead', {
				network: net?.name ?? (testnet ? 'Arc Testnet' : 'Arc')
			})}
		</p>
		<p class="live small" class:stale={!!error} aria-live="polite">
			<span class="dot" aria-hidden="true"></span>
			{#if error && totals}
				{t('stats.liveStale', { error, block: number(totals.blockNumber ?? 0) })}
			{:else if error}
				{error}
			{:else if totals}
				{t('stats.liveAt', { block: number(totals.blockNumber ?? 0) })}
			{:else}
				{t('stats.liveReading')}
			{/if}
		</p>
	</section>

	<section class="headline" aria-label={t('stats.totalsLabel')}>
		<div class="stat big" class:flash={changed.has('revenueUnits')}>
			<span class="label">{t('stats.volumeLabel')}</span>
			<strong>{totals ? usd(totals.revenueUnits) : '—'}</strong>
			<span class="note">{t('stats.volumeNote')}</span>
		</div>
		<div class="stat big" class:flash={changed.has('payments')}>
			<span class="label">{t('stats.paymentsLabel')}</span>
			<strong>{totals ? number(totals.payments) : '—'}</strong>
			<span class="note">{t('stats.paymentsNote')}</span>
		</div>
		<div class="stat big" class:flash={changed.has('customers')}>
			<span class="label">{t('stats.customersLabel')}</span>
			<strong>{totals ? number(totals.customers) : '—'}</strong>
			<span class="note">{t('stats.customersNote')}</span>
		</div>
		<div class="stat big" class:flash={changed.has('merchants')}>
			<span class="label">{t('stats.merchantsLabel')}</span>
			<strong>{totals ? number(totals.merchants ?? 0) : '—'}</strong>
			<span class="note">
				{totals
					? t('stats.merchantsNote', {
							count: totals.products ?? 0,
							products: number(totals.products ?? 0)
						})
					: t('stats.merchantsNoteEmpty')}
			</span>
		</div>
	</section>

	<section class="secondary" aria-label={t('stats.flowsLabel')}>
		<div class="stat">
			<span class="label">{t('stats.toMerchantsLabel')}</span>
			<strong>{flows ? usd(flows.toMerchants) : '—'}</strong>
		</div>
		<div class="stat">
			<span class="label">{t('stats.averageLabel')}</span>
			<strong>{flows ? usd(flows.average) : '—'}</strong>
		</div>
		<div class="stat">
			<span class="label">{t('stats.feesLabel')}</span>
			<strong>{totals ? usd(totals.feesUnits) : '—'}</strong>
		</div>
		<div class="stat">
			<span class="label">{t('stats.registrationsLabel')}</span>
			<strong>{totals ? usd(totals.registrationFeesUnits) : '—'}</strong>
		</div>
	</section>

	<section class="merchants" aria-labelledby="merchants">
		<div class="row between">
			<h2 id="merchants">{t('stats.merchantsHeading')}</h2>
			<div class="row tools">
				{#if list}
					<span class="small muted">
						{list.total === 0
							? t('stats.pageNone')
							: t('stats.pageRange', {
									from: offset + 1,
									to: Math.min(offset + PAGE_SIZE, list.total),
									total: number(list.total)
								})}
					</span>
				{/if}
				<button
					class="small refresh"
					class:primary={tableBehind}
					onclick={loadTable}
					disabled={loadingTable}
					title={tableBehind ? t('stats.refreshBehindTitle') : ''}
					>{loadingTable
						? t('stats.refreshing')
						: tableBehind
							? t('stats.refreshBehind')
							: t('stats.refresh')}</button
				>
			</div>
		</div>

		<div
			class="table"
			class:dim={loadingTable && !!list}
			role="table"
			aria-label={t('stats.tableLabel')}
		>
			<div class="tr head" role="row">
				<span role="columnheader">{t('stats.colNumber')}</span>
				<span role="columnheader">{t('stats.colMerchant')}</span>
				<span role="columnheader" class="joined">{t('stats.colJoined')}</span>
				<span role="columnheader" class="num">{t('stats.colProducts')}</span>
				<span role="columnheader" class="num">{t('stats.colCustomers')}</span>
				<span role="columnheader" class="num">{t('stats.colPayments')}</span>
				<span role="columnheader" class="num">{t('stats.colVolume')}</span>
			</div>
			{#if !list}
				<div class="tr empty" role="row"><span role="cell">{t('stats.tableReading')}</span></div>
			{:else if list.merchants.length === 0}
				<div class="tr empty" role="row"><span role="cell">{t('stats.tableEmpty')}</span></div>
			{:else}
				{#each list.merchants as m (m.merchantId)}
					<div class="tr" role="row">
						<span role="cell" class="faint mono">{m.number}</span>
						<span role="cell" class="who">
							<strong>@{m.handle}</strong>
							{#if host(m.url)}<a href={m.url} rel="external noreferrer" target="_blank"
									>{host(m.url)}</a
								>{/if}
						</span>
						<span role="cell" class="joined muted">{date(m.registeredAt)}</span>
						<span role="cell" class="num" class:flash={changed.has(`${m.handle}.products`)}
							><span class="cap">{t('stats.capProducts')} </span>{number(m.products)}</span
						>
						<span role="cell" class="num" class:flash={changed.has(`${m.handle}.customers`)}
							><span class="cap">{t('stats.capCustomers')} </span>{number(m.customers)}</span
						>
						<span role="cell" class="num" class:flash={changed.has(`${m.handle}.payments`)}
							><span class="cap">{t('stats.capPayments')} </span>{number(m.payments)}</span
						>
						<span role="cell" class="num strong" class:flash={changed.has(`${m.handle}.revenue`)}
							><span class="cap">{t('stats.capVolume')} </span>{usd(m.revenueUnits)}</span
						>
					</div>
				{/each}
			{/if}
		</div>

		{#if list && list.total > PAGE_SIZE}
			<div class="row pager">
				<button onclick={() => go(offset - PAGE_SIZE)} disabled={offset === 0}
					>{t('stats.newer')}</button
				>
				<button onclick={() => go(offset + PAGE_SIZE)} disabled={lastPage}
					>{t('stats.older')}</button
				>
			</div>
		{/if}
	</section>

	<section class="verify" aria-labelledby="verify">
		<h2 id="verify">{t('stats.verifyHeading')}</h2>
		<!-- Our own messages; parameters are escaped (rich). -->
		<!-- eslint-disable svelte/no-at-html-tags -->
		<p class="muted">
			{@html explorer
				? rich('stats.verifyIntroLink', {
						href: `${explorer}?tab=read_contract`,
						contract: net?.contract ?? ''
					})
				: rich('stats.verifyIntro')}
		</p>
		<ul class="calls">
			<li>{@html rich('stats.callGlobal')}</li>
			<li>{@html rich('stats.callMerchants')}</li>
			<li>{@html rich('stats.callFormulas')}</li>
		</ul>
		<p class="small muted">{@html rich('stats.apiNote', { spec: resolve('/spec') })}</p>
		<!-- eslint-enable svelte/no-at-html-tags -->
	</section>
</main>

<style>
	.intro {
		padding: 56px 0 28px;
		max-width: 720px;
	}
	.lead {
		font-size: 1.1rem;
		line-height: 1.55;
		color: var(--muted);
		margin: 14px 0 18px;
	}
	.live {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		color: var(--muted);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--good);
		animation: pulse 2s ease-in-out infinite;
	}
	.stale .dot {
		background: var(--warn);
		animation: none;
	}
	@keyframes pulse {
		50% {
			opacity: 0.35;
		}
	}
	.headline,
	.secondary {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 12px;
	}
	.secondary {
		margin-top: 12px;
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 16px 18px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		min-width: 0;
		transition: background 0.6s ease;
	}
	.stat.big {
		padding: 22px 20px;
		box-shadow: var(--shadow);
	}
	.stat .label {
		font-size: 0.85rem;
		color: var(--muted);
	}
	.stat strong {
		font-size: 1.15rem;
		font-variant-numeric: tabular-nums;
		/* Between words only: an amount like "298,40 USD" never splits inside "USD". */
		overflow-wrap: break-word;
	}
	.stat.big strong {
		font-size: 2rem;
		letter-spacing: -0.02em;
	}
	.stat .note {
		font-size: 0.8rem;
		color: var(--faint);
	}
	.flash {
		background: color-mix(in srgb, var(--good) 14%, var(--surface));
	}
	.merchants,
	.verify {
		margin-top: 48px;
	}
	h2 {
		font-size: 1.15rem;
		margin: 0;
	}
	.verify h2 {
		margin-bottom: 10px;
	}
	.merchants > .row {
		margin-bottom: 12px;
		flex-wrap: wrap;
	}
	.tools {
		gap: 12px;
	}
	.refresh {
		height: 32px;
		padding: 0 12px;
	}
	.table.dim {
		opacity: 0.6;
		transition: opacity 0.2s;
	}
	.table {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		overflow: hidden;
	}
	.tr {
		display: grid;
		grid-template-columns: 44px minmax(0, 2.2fr) 1.2fr repeat(3, 0.8fr) 1fr;
		gap: 12px;
		align-items: center;
		padding: 12px 16px;
		border-top: 1px solid var(--line);
		font-variant-numeric: tabular-nums;
		transition: background 0.6s ease;
	}
	.tr.head {
		border-top: 0;
		background: var(--surface-2);
		font-size: 0.8rem;
		color: var(--muted);
	}
	.tr.empty {
		display: block;
		color: var(--muted);
	}
	.tr .num {
		text-align: right;
		border-radius: 6px;
		transition: background 0.6s ease;
	}
	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.who a {
		font-size: 0.85rem;
		color: var(--muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.strong {
		font-weight: 600;
	}
	.faint {
		color: var(--faint);
	}
	.mono {
		font-family: var(--mono);
	}
	.cap {
		display: none;
	}
	.pager {
		justify-content: flex-end;
		margin-top: 12px;
	}
	.calls {
		margin: 12px 0;
		padding-left: 20px;
		line-height: 1.7;
	}
	/* The contract link comes from a message ({@html}), so it is styled globally from here. */
	.verify :global(a.mono) {
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}
	@media (max-width: 760px) {
		.headline,
		.secondary {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.stat.big strong {
			/* Amounts are longer in some languages ("1.234,56 USD"): smaller on narrow phones. */
			font-size: clamp(1rem, 4.6vw, 1.5rem);
		}
		/* Rows become cards: the merchant on top, its numbers below with their names. */
		.tr.head {
			display: none;
		}
		.tr {
			grid-template-columns: 1fr 1fr;
			gap: 6px 12px;
		}
		.tr > :first-child,
		.joined {
			display: none;
		}
		.who {
			grid-column: 1 / -1;
		}
		.tr .num {
			text-align: left;
		}
		.cap {
			display: inline;
			margin-right: 6px;
			color: var(--muted);
			font-weight: 400;
		}
	}
</style>
