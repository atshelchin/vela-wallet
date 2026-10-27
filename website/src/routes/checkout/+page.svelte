<script lang="ts">
	// sub3.dev/checkout?product=0x…&plan=pro[&periods=1][&user=0x…][&return=…]
	// Pays for a plan from the user's wallet. Price and payee come from the chain, not from the link.
	import { onMount } from 'svelte';
	import type { Address, Hex } from 'viem';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import { siteContext, type SiteContext } from '#lib/dapp/site.ts';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import { offers, balanceOn, pay, orderIdFor, forgetOrderId, PaidElsewhere, type Offer, type Step } from '#lib/dapp/pay.ts';
	import { status as fetchStatus, chainNumber, type Status } from '#lib/api.ts';
	import { LIFETIME, periodLabel, planIdOf, quote, shortAddress, usd } from '#lib/format.ts';
	import { friendly } from '#lib/errors.ts';

	let site: SiteContext | undefined = $state();
	let available: Offer[] = $state([]);
	let link: WalletLink | undefined = $state();
	let balances: Record<string, bigint> = $state({});
	let balancesLoaded = $state(false);
	let current: Status | undefined = $state();
	let chosen = $state('');
	let periods = $state(1);
	let step: Step | 'idle' | 'done' = $state('idle');
	let paidTx: Hex | undefined = $state();
	let paidUntil = $state(0);
	let error = $state('');
	let loading = $state(true);

	const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
	const productId = params.get('product') ?? '';
	const planParam = params.get('plan') ?? '';

	onMount(async () => {
		try {
			site = await siteContext();
			if (!/^0x[0-9a-fA-F]{64}$/.test(productId) || !planParam) throw new Error('This link names no product or plan.');
			periods = Math.min(120, Math.max(1, Number(params.get('periods') ?? 1) || 1));
			available = await offers(productId, planParam);
			if (available.length === 0) throw new Error('This plan is not on sale.');
			if (available[0].plan.period === 0) periods = 1;
			chosen = available[0].chain.chainId;
		} catch (e) {
			error = friendly(e);
		} finally {
			loading = false;
		}
	});

	const offer = $derived(available.find((o) => o.chain.chainId === chosen) ?? available[0]);
	const price = $derived(offer ? BigInt(offer.plan.priceUnits) : 0n);
	const split = $derived(offer ? quote(price, periods) : undefined);
	const lifetime = $derived(offer?.plan.period === 0);
	const beneficiary = $derived((params.get('user') ?? link?.accounts[0] ?? '').toLowerCase());
	const forSomeoneElse = $derived(!!link && beneficiary !== link.accounts[0]);
	const enough = (o: Offer) => (balances[o.chain.chainId] ?? 0n) >= quote(BigInt(o.plan.priceUnits), periods).total;
	const canPay = $derived(!!offer && !!split && enough(offer));
	const testnet = $derived(offer?.chain.name.toLowerCase().includes('testnet') ?? false);

	async function linked(l: WalletLink) {
		link = l;
		error = '';
		const user = l.accounts[0] as Address;
		const entries = await Promise.all(
			available.map(async (o) => [o.chain.chainId, await balanceOn(o, user).catch(() => 0n)] as const)
		);
		balances = Object.fromEntries(entries);
		balancesLoaded = true;
		// Prefer the network the wallet is on, then any with enough funds.
		chosen = (available.find((o) => o.chain.chainId === l.chain && enough(o)) ?? available.find(enough) ?? available[0])
			.chain.chainId;
		current = await fetchStatus(productId, planParam, beneficiary).catch(() => undefined);
	}

	async function submit() {
		if (!link || !offer || !site) return;
		error = '';
		const orderKey = `${productId}:${planIdOf(planParam)}:${beneficiary}`;
		const notBefore = current?.active && !current.lifetime ? BigInt(current.expiresAt) : 0n;
		try {
			let hash: Hex | undefined;
			try {
				hash = await pay(link, offer, {
					productId: productId as Hex,
					periods,
					beneficiary: beneficiary as Address,
					notBefore,
					orderId: orderIdFor(orderKey),
					onstep: (s) => (step = s)
				});
			} catch (e) {
				if (!(e instanceof PaidElsewhere)) throw e;
			}
			forgetOrderId(orderKey);
			step = 'confirming';
			const after = await fetchStatus(
				productId,
				planParam,
				beneficiary,
				hash ? { chain: String(chainNumber(offer.chain.chainId)), hash } : undefined
			);
			paidTx = hash;
			paidUntil = after.expiresAt;
			step = 'done';
			const result = {
				productId,
				planId: offer.plan.planId,
				user: beneficiary,
				chainId: offer.chain.chainId,
				txHash: hash ?? null,
				active: after.active,
				expiresAt: after.expiresAt
			};
			// Let the user see that it worked before the window goes back to the site.
			setTimeout(() => site?.deliver(result), 1800);
		} catch (e) {
			step = 'idle';
			error = friendly(e);
			if (/changed/.test(error)) available = await offers(productId, planParam).catch(() => available);
		}
	}

	function expiry(seconds: number): string {
		return BigInt(seconds) === LIFETIME
			? 'forever'
			: new Date(seconds * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
	}

	const STEPS: [Step, string][] = [
		['switching', 'Network'],
		['approving', 'Approve'],
		['paying', 'Pay'],
		['confirming', 'Confirm']
	];
	const stepIndex = $derived(STEPS.findIndex(([s]) => s === step));
	const stepHint: Record<string, string> = {
		switching: 'Switching your wallet’s network…',
		approving: 'Approve the exact amount in your wallet.',
		paying: 'Confirm the payment in your wallet.',
		confirming: 'Waiting for the network to confirm…'
	};
</script>

<svelte:head><title>Checkout · sub3</title></svelte:head>

<main class="narrow">
	<div class="brand"><Logo size={22} /></div>

	{#if loading}
		<div class="card stack">
			<div class="skeleton" style="height:18px;width:40%"></div>
			<div class="skeleton" style="height:32px;width:70%"></div>
			<div class="skeleton" style="height:90px"></div>
		</div>
	{:else if step === 'done' && offer}
		<div class="card raised stack done">
			<div class="check" aria-hidden="true">
				<svg viewBox="0 0 24 24"
					><path
						d="M5 12.5l4.5 4.5L19 7.5"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/></svg
				>
			</div>
			<h2>Paid</h2>
			<p class="muted">
				{offer.plan.name} is active {lifetime ? 'forever' : `until ${expiry(paidUntil)}`}. Returning to
				<span class="origin">{site?.origin}</span>…
			</p>
			{#if paidTx && offer.chain.explorer}
				<a class="small muted" href="{offer.chain.explorer}/tx/{paidTx}" target="_blank" rel="noreferrer"
					>View transaction ↗</a
				>
			{/if}
		</div>
	{:else if offer && site}
		<div class="card raised">
			<div class="pill site"><span class="dot on"></span>{site.origin}</div>
			<h2 class="product">{offer.product.name || 'Untitled product'}</h2>
			<div class="plan row between">
				<div>
					<strong>{offer.plan.name || 'Plan'}</strong>
					<div class="muted small">{periodLabel(offer.plan.period)}</div>
				</div>
				<div class="price">${split ? usd(split.total) : offer.plan.price}</div>
			</div>

			{#if !lifetime}
				<div class="periods" role="radiogroup" aria-label="Periods">
					{#each [1, 3, 6, 12] as n (n)}
						<button
							role="radio"
							aria-checked={periods === n}
							class:selected={periods === n}
							onclick={() => (periods = n)}
							disabled={step !== 'idle'}>{n}×</button
						>
					{/each}
				</div>
			{/if}

			{#if split}
				<dl class="split small">
					<div><dt>sub3 fee (1% + $0.05)</dt><dd>${usd(split.fee)}</dd></div>
					<div><dt>To {shortAddress(offer.product.payTo)}</dt><dd>${usd(split.net)}</dd></div>
					<div><dt>Network fee</dt><dd>from your wallet</dd></div>
				</dl>
			{/if}
		</div>

		<div class="card stack second">
			{#if !link}
				<ConnectWallet origin={site.origin} purpose="pay" onlinked={linked} />
			{:else}
				<div class="row between small">
					<span class="muted">Paying from</span>
					<span class="mono">{shortAddress(link.accounts[0])}</span>
				</div>
				{#if forSomeoneElse}
					<p class="notice warn small">
						You are paying for another address: <span class="mono">{shortAddress(beneficiary)}</span>
					</p>
				{/if}
				{#if current?.active}
					<p class="notice small">
						Active until {expiry(current.expiresAt)}{lifetime ? '.' : '. The new time starts after that.'}
					</p>
				{/if}

				<div class="networks" role="radiogroup" aria-label="Network">
					{#each available as o (o.chain.chainId)}
						<button
							role="radio"
							aria-checked={chosen === o.chain.chainId}
							class="network"
							class:selected={chosen === o.chain.chainId}
							onclick={() => (chosen = o.chain.chainId)}
							disabled={step !== 'idle'}
						>
							<span>{o.chain.name}</span>
							<span class="balance" class:short={balancesLoaded && !enough(o)}>
								{balancesLoaded ? `${usd(balances[o.chain.chainId] ?? 0n)} ${o.chain.symbol}` : '…'}
							</span>
						</button>
					{/each}
				</div>

				{#if balancesLoaded && split && !enough(offer)}
					<p class="small warn">
						Not enough {offer.chain.symbol} on {offer.chain.name}.
						{#if testnet}Get test funds at
							<a href="https://faucet.circle.com" target="_blank" rel="noreferrer">faucet.circle.com</a>.{:else}Choose
							another network or add funds.{/if}
					</p>
				{/if}

				{#if step === 'idle'}
					<button class="primary large block" onclick={submit} disabled={!canPay}>
						Pay ${split ? usd(split.total) : ''}
					</button>
				{:else}
					<ol class="progress" aria-label="Progress">
						{#each STEPS as [s, label], i (s)}
							<li class:done={i < stepIndex} class:now={i === stepIndex}>{label}</li>
						{/each}
					</ol>
					<p class="small muted center">{stepHint[step]}</p>
				{/if}
			{/if}
		</div>

		{#if step === 'idle'}
			<button class="ghost block cancel" onclick={() => site?.cancel('cancelled')}>Cancel</button>
		{/if}
	{/if}

	{#if error}<p class="error">{error}</p>{/if}
	{#if site}<PhoneStatus {link} origin={site.origin} onrelink={(l) => (link = l)} />{/if}
	<p class="foot small faint">Payments go straight to the seller's wallet. sub3 never holds funds.</p>
</main>

<style>
	.brand {
		display: flex;
		justify-content: center;
		padding: 8px 0 20px;
	}
	.site {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		font-family: var(--mono);
	}
	.product {
		margin: 14px 0 16px;
		font-size: 1.15rem;
	}
	.plan {
		padding: 14px 0;
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.price {
		font-size: 1.75rem;
		font-weight: 600;
		letter-spacing: -0.02em;
	}
	.periods {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 6px;
		margin-top: 14px;
	}
	.periods button {
		height: 34px;
		font-size: 0.86rem;
	}
	.selected {
		border-color: var(--text) !important;
		background: var(--surface-2);
	}
	.split {
		margin: 14px 0 0;
		display: grid;
		gap: 6px;
	}
	.split div {
		display: flex;
		justify-content: space-between;
		color: var(--muted);
	}
	.split dd {
		margin: 0;
	}
	.second {
		margin-top: 12px;
	}
	.networks {
		display: grid;
		gap: 6px;
	}
	.network {
		justify-content: space-between;
		height: 48px;
	}
	.balance {
		font-family: var(--mono);
		font-size: 0.85em;
		color: var(--muted);
	}
	.balance.short {
		color: var(--warn);
	}
	.progress {
		list-style: none;
		padding: 0;
		margin: 4px 0 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 6px;
		font-size: 0.8em;
		color: var(--faint);
		text-align: center;
	}
	.progress li {
		padding-top: 10px;
		border-top: 3px solid var(--line);
	}
	.progress li.done {
		border-top-color: var(--good);
		color: var(--muted);
	}
	.progress li.now {
		border-top-color: var(--text);
		color: var(--text);
		font-weight: 500;
	}
	.center {
		text-align: center;
	}
	.cancel {
		margin-top: 8px;
		color: var(--muted);
	}
	.done {
		text-align: center;
		padding: 32px 24px;
	}
	.check {
		width: 52px;
		height: 52px;
		margin: 0 auto 8px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: var(--good);
		background: color-mix(in srgb, var(--good) 12%, transparent);
	}
	.check svg {
		width: 26px;
		height: 26px;
	}
	.foot {
		text-align: center;
		margin-top: 20px;
	}
	.error {
		margin-top: 12px;
	}
</style>
