<script lang="ts">
	// sub3.dev/account[?product=acme/app] (INTERFACES.md §3.4): what a user bought with sub3, read from the chain for
	// the wallet they connect (no signature: it is all public), and the way to renew, upgrade or buy more, which is the
	// checkout. With `product`, that product comes first and its plans show before a wallet is connected, so an app can
	// send its users here instead of building a subscription page.
	import { onMount } from 'svelte';
	import type { ResolvedPathname } from '$app/types';
	import type { Address } from 'viem';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import MerchantBadge from '#lib/components/MerchantBadge.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import { holding, ordered, type Holding } from '#lib/account.ts';
	import type { Decision } from '#lib/checkout.ts';
	import {
		access as fetchAccess,
		network,
		orders as fetchOrders,
		product as fetchProduct,
		type Item,
		type Network,
		type Order,
		type Product
	} from '#lib/api.ts';
	import { productsBoughtBy } from '#lib/contract.ts';
	import { shortAddress } from '#lib/format.ts';
	import { friendly } from '#lib/errors.ts';
	import { appHref } from '#lib/i18n/links.ts';
	import { date, money, number, t, type Key } from '#lib/i18n/index.ts';

	/** Payments listed per product: the newest. */
	const LISTED = 100;

	const productParam = new URLSearchParams(
		typeof location === 'undefined' ? '' : location.search
	).get('product');

	let net: Network | undefined = $state();
	let named: Product | undefined = $state();
	let link: WalletLink | undefined = $state();
	let holdings: Holding[] | undefined = $state();
	let error = $state('');
	let origin = $state('');
	const user = $derived(link?.accounts[0]?.toLowerCase() ?? '');
	const explorer = $derived(net?.explorer.replace(/\/$/, '') ?? '');

	onMount(async () => {
		origin = location.origin;
		try {
			net = await network();
			if (productParam) named = await fetchProduct(productParam);
		} catch (e) {
			error = friendly(e);
		}
	});

	/** The newest payments for `user` (orders come oldest first), and how many there are. */
	async function newestOrders(productId: string, who: string): Promise<[Order[], number]> {
		const first = await fetchOrders(productId, who, 0, LISTED);
		const total = Number(first.total);
		if (total <= LISTED) return [first.orders, total];
		const last = await fetchOrders(productId, who, total - LISTED, LISTED);
		return [last.orders, total];
	}

	async function load(n: Network, who: string) {
		const [ids, total] = await productsBoughtBy(n, who as Address, 0n, 100n);
		// More than 100 products: the newest 100.
		const page =
			total > 100n ? (await productsBoughtBy(n, who as Address, total - 100n, 100n))[0] : ids;
		const list = [...page];
		if (named && !list.some((id) => id.toLowerCase() === named!.productId.toLowerCase()))
			list.push(named.productId);
		const loaded = await Promise.all(
			list.map(async (id) => {
				const [p, a, [o, count]] = await Promise.all([
					named && named.productId.toLowerCase() === id.toLowerCase() ? named : fetchProduct(id),
					fetchAccess(id, who, 'latest'),
					newestOrders(id, who)
				]);
				return holding(p, a, o, who, count);
			})
		);
		return ordered(loaded, named?.productId);
	}

	$effect(() => {
		const n = net;
		const who = user;
		holdings = undefined;
		if (!n || !who) return;
		let cancelled = false;
		error = '';
		load(n, who)
			.then((h) => {
				if (!cancelled) holdings = h;
			})
			.catch((e) => {
				if (!cancelled) error = friendly(e);
			});
		return () => {
			cancelled = true;
		};
	});

	/** Before a wallet is connected: the plans of the product the link names. */
	const preview = $derived(named && !user ? holding(named, null, [], '') : undefined);

	/** The checkout for an item, in this page's language. */
	function checkoutHref(p: Product, item: Item): ResolvedPathname {
		const href = appHref('/checkout');
		const sep = href.includes('?') ? '&' : '?';
		return `${href}${sep}product=${encodeURIComponent(p.product)}&item=${encodeURIComponent(item.key)}` as ResolvedPathname;
	}

	function priceOf(item: Item): string {
		const price = money(BigInt(item.priceUnits), net?.decimals ?? 6);
		if (item.kind === 'tier') return t('account.perMonth', { price });
		if (item.kind === 'lifetime') return t('account.once', { price });
		return t('account.perPack', { price, credits: number(BigInt(item.credits)) });
	}

	/** The button an item gets: a link to the checkout, or why it cannot be bought now. */
	function buttonOf(
		h: Holding,
		item: Item,
		decision: Decision
	): { label: string; title?: string; go: boolean } {
		if ('blocked' in decision) {
			if (decision.blocked === 'owned') return { label: t('account.owned'), go: false };
			if (decision.blocked === 'switch-later')
				return {
					label: t('account.after', { date: date(decision.until) }),
					title: t('account.afterTitle', { name: item.name }),
					go: false
				};
			return { label: t('account.buy'), go: false };
		}
		if (decision.action === 'renewal') return { label: t('account.renew'), go: true };
		if (decision.action === 'upgrade') return { label: t('account.upgrade'), go: true };
		if (item.kind === 'tier') return { label: t('account.subscribe'), go: true };
		if (item.kind === 'pack' && h.packs.some((p) => p.key === item.key))
			return { label: t('account.buyMore'), go: true };
		return { label: t('account.buy'), go: true };
	}

	const ACTION: Record<Order['action'], Key> = {
		purchase: 'account.actionPurchase',
		renewal: 'account.actionRenewal',
		upgrade: 'account.actionUpgrade'
	};
	const nameOf = (h: Holding, key: string) =>
		h.product.items.find((i) => i.key === key)?.name || key;

	function linked(l: WalletLink) {
		link = l;
		l.close?.();
	}
</script>

<svelte:head><title>{t('account.pageTitle')}</title></svelte:head>

{#snippet plans(h: Holding)}
	{#if h.offers.length}
		<h3 class="plans-title">{t('account.plans')}</h3>
		<ul class="plans">
			{#each h.offers as { item, decision } (item.itemId)}
				{@const button = buttonOf(h, item, decision)}
				<li class="row between">
					<div class="what">
						<strong>{item.name || item.key}</strong>
						<span class="muted small">{priceOf(item)}</span>
					</div>
					{#if button.go}
						<a
							class="button"
							class:primary={button.label === t('account.renew')}
							href={checkoutHref(h.product, item)}>{button.label}</a
						>
					{:else}
						<button disabled title={button.title}>{button.label}</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}

{#snippet card(h: Holding, mine: boolean)}
	<section class="card raised stack product">
		<div class="row between head">
			<h2>{h.product.name || h.product.product}</h2>
			<span class="mono small faint">{h.product.product}</span>
		</div>
		<MerchantBadge merchant={h.product.merchant} />
		{#if mine}
			<ul class="have">
				{#if h.membership}
					{@const tier = h.membership.item?.name || h.membership.tier}
					<li class="row between">
						<span
							>{h.membership.active
								? t('account.memberUntil', { tier, date: date(h.membership.end) })
								: t('account.memberEnded', { tier, date: date(h.membership.end) })}</span
						>
						<span class="pill" class:good={h.membership.active}
							>{h.membership.active ? t('account.active') : t('account.ended')}</span
						>
					</li>
				{/if}
				{#each h.lifetime as item (item.itemId)}
					<li>{t('account.lifetimeOwned', { name: item.name || item.key })}</li>
				{/each}
				{#each h.packs as p (p.key)}
					<li>
						{t('account.packsBought', {
							name: p.item?.name || p.key,
							count: p.packs,
							credits: number(p.credits)
						})}
					</li>
				{/each}
			</ul>
			{#if h.packs.length}<p class="small muted">{t('account.packsNote')}</p>{/if}
		{/if}
		{@render plans(h)}
		{#if mine && h.orders.length}
			<details class="payments">
				<summary class="small">{t('account.payments', { count: h.paymentCount })}</summary>
				<table class="small">
					<tbody>
						{#each h.orders as o (o.payer + o.orderId)}
							<tr>
								<td class="muted when">{date(o.paidAt)}</td>
								<td>
									{o.kind === 'lifetime'
										? nameOf(h, o.item)
										: t(o.kind === 'tier' ? 'account.paymentMonths' : 'account.paymentPacks', {
												name: nameOf(h, o.item),
												count: o.units
											})}
								</td>
								<td class="muted">{t(ACTION[o.action])}</td>
								<td class="amount">{money(BigInt(o.amountUnits), net?.decimals ?? 6)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
				{#if h.paymentCount > h.orders.length}
					<p class="small faint">
						{t('account.paymentsShown', { count: number(h.orders.length) })}
					</p>
				{/if}
			</details>
		{/if}
	</section>
{/snippet}

<main class="narrow">
	<div class="brand"><Logo size={22} /></div>

	<div class="card raised stack">
		<h1>{t('account.title')}</h1>
		{#if !link}
			<p class="muted small">{t('account.intro')}</p>
			{#if origin}<ConnectWallet {origin} purpose="show your purchases" onlinked={linked} />{/if}
		{:else}
			<div class="row between small wallet">
				<span>
					<span class="muted">{t('account.wallet')}</span>
					{#if explorer}
						<a
							class="mono"
							href="{explorer}/address/{user}"
							target="_blank"
							rel="external noreferrer">{shortAddress(user)} ↗</a
						>
					{:else}
						<span class="mono">{shortAddress(user)}</span>
					{/if}
				</span>
				<button class="ghost small" onclick={() => (link = undefined)}
					>{t('account.otherWallet')}</button
				>
			</div>
		{/if}
		{#if error}<p class="error">{error}</p>{/if}
	</div>

	{#if preview}
		{@render card(preview, false)}
	{:else if user && !holdings && !error}
		<div class="card stack">
			<p class="muted small">{t('account.loading')}</p>
			<div class="skeleton" style="height:60px"></div>
		</div>
	{:else if holdings}
		{#if !holdings.length}
			<p class="muted nothing">{t('account.nothing')}</p>
		{/if}
		{#each holdings as h (h.product.productId)}
			{@render card(h, true)}
		{/each}
	{/if}

	{#if origin}<PhoneStatus {link} {origin} onrelink={linked} />{/if}
	<p class="foot small faint">{t('account.foot')}</p>
</main>

<style>
	.brand {
		display: flex;
		justify-content: center;
		padding: 8px 0 20px;
	}
	h1 {
		font-size: 22px;
		margin: 0;
	}
	.product {
		margin-top: 16px;
	}
	.head h2 {
		margin: 0;
		font-size: 18px;
	}
	.have,
	.plans {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.have {
		border-top: 1px solid var(--line);
		margin-top: 14px;
		padding-top: 14px;
	}
	.plans-title {
		margin: 18px 0 0;
		font-size: 14px;
	}
	.plans {
		margin-top: 10px;
		gap: 12px;
	}
	.wallet {
		gap: 8px;
	}
	.wallet .mono {
		margin-left: 6px;
	}
	.plans li {
		gap: 12px;
	}
	.what {
		display: grid;
		gap: 2px;
		min-width: 0;
	}
	.plans .button,
	.plans button {
		flex: none;
	}
	.payments summary {
		cursor: pointer;
		color: var(--muted);
	}
	.payments table {
		width: 100%;
		margin-top: 8px;
	}
	.amount {
		text-align: right;
		white-space: nowrap;
	}
	.when {
		white-space: nowrap;
	}
	.nothing {
		text-align: center;
		margin-top: 24px;
	}
	.foot {
		text-align: center;
		margin-top: 20px;
	}
</style>
