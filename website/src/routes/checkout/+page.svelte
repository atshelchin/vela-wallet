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
	import {
		offers,
		balanceOn,
		pay,
		existingOrderId,
		orderIdFor,
		forgetOrderId,
		PaidElsewhere,
		type Offer,
		type Step
	} from '#lib/dapp/pay.ts';
	import { reader, sub3Abi } from '#lib/contract.ts';
	import {
		purchase,
		membership,
		status as fetchStatus,
		chainNumber,
		type Status,
		type Membership
	} from '#lib/api.ts';
	import { periodLabel, planIdOf, quote, shortAddress, usd } from '#lib/format.ts';
	import { friendly } from '#lib/errors.ts';

	let site: SiteContext | undefined = $state();
	let available: Offer[] = $state([]);
	let link: WalletLink | undefined = $state();
	let balances: Record<string, bigint> = $state({});
	let balancesLoaded = $state(false);
	let current: Status | undefined = $state();
	let currentMembership: Membership | undefined = $state();
	let membershipReady = $state(false);
	let acknowledged = $state(false);
	let chosen = $state('');
	let periods = $state(1);
	let step: Step | 'idle' | 'done' = $state('idle');
	let paidTx: Hex | undefined = $state();
	let paidUntil = $state(0);
	let paidCredits = $state('0');
	let recoverable = $state(false);
	let error = $state('');
	let loading = $state(true);

	const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
	const productId = params.get('product') ?? '';
	const planParam = params.get('plan') ?? '';

	onMount(async () => {
		try {
			site = await siteContext();
			if (!/^0x[0-9a-fA-F]{64}$/.test(productId) || !planParam)
				throw new Error('This link names no product or plan.');
			const requested = Number(params.get('quantity') ?? params.get('periods') ?? 1);
			if (!Number.isInteger(requested) || requested < 1 || requested > 120)
				throw new Error('Quantity or periods must be a whole number from 1 to 120.');
			periods = requested;
			available = await offers(productId, planParam);
			if (available.length === 0) throw new Error('This plan is not on sale.');
			if (available[0].plan.period === 0 && BigInt(available[0].plan.creditsPerPack ?? '0') === 0n)
				periods = 1;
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
	const creditsPerPack = $derived(BigInt(offer?.plan.creditsPerPack ?? '0'));
	const isCredit = $derived(creditsPerPack > 0n);
	const lifetime = $derived(offer?.plan.period === 0 && !isCredit);
	const isMembership = $derived(!!offer?.product.membership && !isCredit);
	const upgrading = $derived(
		isMembership &&
			!!currentMembership?.active &&
			currentMembership.planId.toLowerCase() !== offer?.plan.planId.toLowerCase() &&
			(offer?.plan.tier ?? 0) > currentMembership.tier
	);
	const blockedChange = $derived(
		isMembership &&
			!!currentMembership?.active &&
			((currentMembership.planId.toLowerCase() !== offer?.plan.planId.toLowerCase() &&
				!upgrading) ||
				(currentMembership.planId.toLowerCase() === offer?.plan.planId.toLowerCase() &&
					currentMembership.period !== offer?.plan.period))
	);
	const beneficiary = $derived((params.get('user') ?? link?.accounts[0] ?? '').toLowerCase());
	const forSomeoneElse = $derived(!!link && beneficiary !== link.accounts[0]);
	const enough = (o: Offer) =>
		(balances[o.chain.chainId] ?? 0n) >= quote(BigInt(o.plan.priceUnits), periods).total;
	const canPay = $derived(
		!!offer &&
			!!split &&
			(recoverable ||
				(offer.plan.active &&
					!blockedChange &&
					(!isMembership || membershipReady) &&
					(!upgrading || (acknowledged && !forSomeoneElse)) &&
					enough(offer)))
	);
	const testnet = $derived(
		offer?.chain.testnet ?? offer?.chain.name.toLowerCase().includes('testnet') ?? false
	);
	const orderKey = $derived(
		offer && link
			? `${offer.chain.chainId}:${offer.chain.contract}:${link.accounts[0]}:${productId}:${planIdOf(planParam)}:${beneficiary}:${periods}`
			: ''
	);
	const quantities = $derived(
		[...new Set([...(isCredit ? [1, 2, 5, 10] : [1, 3, 6, 12]), periods])].sort((a, b) => a - b)
	);

	$effect(() => {
		if (lifetime || upgrading) periods = 1;
	});
	$effect(() => {
		void beneficiary;
		void currentMembership?.revision;
		void chosen;
		acknowledged = false;
	});

	// Recovery must remain available after reload even if the successful payment spent the wallet's balance.
	$effect(() => {
		const selected = offer;
		const payer = link?.accounts[0] as Address | undefined;
		const order = existingOrderId(orderKey);
		recoverable = false;
		if (!selected || !payer || !order) return;
		let cancelled = false;
		reader(selected.chain)
			.readContract({
				address: selected.chain.contract!,
				abi: sub3Abi,
				functionName: 'orderUsed',
				args: [payer, order]
			})
			.then((used) => {
				if (!cancelled) recoverable = used;
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	// Wallet account changes must refresh the forfeiture disclosure before another upgrade can be authorized.
	$effect(() => {
		const user = beneficiary;
		const selected = offer;
		if (!link || !isMembership || !selected || !user) return;
		void selected.chain.chainId;
		membershipReady = false;
		currentMembership = undefined;
		let cancelled = false;
		membership(productId, user, 'latest')
			.then((value) => {
				if (!cancelled) {
					currentMembership = value;
					membershipReady = true;
				}
			})
			.catch((e) => {
				if (!cancelled) error = friendly(e);
			});
		return () => {
			cancelled = true;
		};
	});

	async function linked(l: WalletLink) {
		link = l;
		error = '';
		const user = l.accounts[0] as Address;
		const entries = await Promise.all(
			available.map(
				async (o) => [o.chain.chainId, await balanceOn(o, user).catch(() => 0n)] as const
			)
		);
		balances = Object.fromEntries(entries);
		balancesLoaded = true;
		// Prefer the network the wallet is on, then any with enough funds.
		chosen = (
			available.find((o) => o.chain.chainId === l.chain && enough(o)) ??
			available.find(enough) ??
			available[0]
		).chain.chainId;
		if (!isCredit && !isMembership)
			current = await fetchStatus(productId, planParam, beneficiary).catch(() => undefined);
	}

	async function submit() {
		if (!link || !offer || !site) return;
		error = '';
		const payingOffer = offer;
		const payer = link.accounts[0];
		const user = beneficiary;
		const quantity = periods;
		const key = orderKey;
		const credit = isCredit;
		const member = isMembership;
		const upgradeRevision =
			upgrading && currentMembership ? BigInt(currentMembership.revision) : undefined;
		const context = site;
		const orderId = orderIdFor(key);
		const notBefore = current?.active && !current.lifetime ? BigInt(current.expiresAt) : 0n;
		try {
			step = 'switching';
			let hash: Hex | undefined;
			try {
				hash = await pay(link, payingOffer, {
					productId: productId as Hex,
					periods: quantity,
					beneficiary: user as Address,
					notBefore,
					orderId,
					upgradeRevision,
					onstep: (s) => (step = s)
				});
			} catch (e) {
				if (!(e instanceof PaidElsewhere)) throw e;
			}
			step = 'confirming';
			recoverable = true;
			if (credit) {
				const proof = await purchase(
					payingOffer.chain.chainId,
					payer,
					orderId,
					payingOffer.chain.contract!
				);
				if (
					proof.productId.toLowerCase() !== productId.toLowerCase() ||
					proof.planId.toLowerCase() !== payingOffer.plan.planId.toLowerCase() ||
					proof.user.toLowerCase() !== user ||
					proof.quantity !== quantity ||
					proof.contract.toLowerCase() !== payingOffer.chain.contract!.toLowerCase() ||
					proof.payer.toLowerCase() !== payer.toLowerCase() ||
					proof.orderId.toLowerCase() !== orderId.toLowerCase()
				) {
					throw new Error('The purchase proof does not match this checkout.');
				}
				paidCredits = proof.credits;
				paidTx = hash;
				step = 'done';
				forgetOrderId(key);
				setTimeout(
					() =>
						context.deliver({
							type: 'credits',
							productId,
							planId: payingOffer.plan.planId,
							user,
							chainId: payingOffer.chain.chainId,
							contract: payingOffer.chain.contract,
							payer,
							orderId,
							txHash: hash ?? null
						}),
					1800
				);
				return;
			}
			if (member) {
				const proof = await reader(payingOffer.chain).readContract({
					address: payingOffer.chain.contract!,
					abi: sub3Abi,
					functionName: 'membershipOrderOf',
					args: [payer as Address, orderId]
				});
				if (
					proof.productId.toLowerCase() !== productId.toLowerCase() ||
					proof.beneficiary.toLowerCase() !== user ||
					proof.planId.toLowerCase() !== payingOffer.plan.planId.toLowerCase()
				)
					throw new Error('The membership order does not match this checkout.');
				const after = await membership(productId, user, 'latest');
				paidUntil = after.paidThrough;
				paidTx = hash;
				step = 'done';
				forgetOrderId(key);
				setTimeout(
					() =>
						context.deliver({
							type: 'membership',
							productId,
							planId: proof.planId,
							user,
							chainId: payingOffer.chain.chainId,
							contract: payingOffer.chain.contract,
							payer,
							orderId,
							txHash: hash ?? null,
							action: proof.action === 3 ? 'upgrade' : proof.action === 2 ? 'renewal' : 'purchase'
						}),
					1800
				);
				return;
			}
			const after = await fetchStatus(
				productId,
				planParam,
				user,
				hash ? { chain: String(chainNumber(payingOffer.chain.chainId)), hash } : undefined
			);
			paidTx = hash;
			paidUntil = after.expiresAt;
			step = 'done';
			forgetOrderId(key);
			const result = {
				productId,
				planId: payingOffer.plan.planId,
				user,
				chainId: payingOffer.chain.chainId,
				txHash: hash ?? null,
				active: after.active,
				expiresAt: after.expiresAt
			};
			// Let the user see that it worked before the window goes back to the site.
			setTimeout(() => context.deliver(result), 1800);
		} catch (e) {
			step = 'idle';
			error = friendly(e);
			if (/changed/.test(error))
				available = await offers(productId, planParam).catch(() => available);
			if (member)
				currentMembership = await membership(productId, user, 'latest').catch(
					() => currentMembership
				);
		}
	}

	function expiry(seconds: number, forever = false): string {
		return forever
			? 'forever'
			: new Date(seconds * 1000).toLocaleDateString(undefined, {
					year: 'numeric',
					month: 'short',
					day: 'numeric'
				});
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
				{#if isCredit}
					Payment received for {paidCredits} credits. {site?.origin} will verify the purchase and add
					them to your balance after network confirmation.
				{:else}
					{offer.plan.name} is active {lifetime ? 'forever' : `until ${expiry(paidUntil)}`}.
					Returning to
					<span class="origin">{site?.origin}</span>…
				{/if}
			</p>
			{#if paidTx && offer.chain.explorer}
				<a
					class="small muted"
					href="{offer.chain.explorer}/tx/{paidTx}"
					target="_blank"
					rel="external noreferrer">View transaction ↗</a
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
					<div class="muted small">
						{isCredit
							? `${creditsPerPack * BigInt(periods)} credits · ${periods} ${periods === 1 ? 'pack' : 'packs'}`
							: periodLabel(offer.plan.period)}
					</div>
				</div>
				<div class="price">${split ? usd(split.total) : offer.plan.price}</div>
			</div>

			{#if !lifetime && !upgrading}
				<div class="periods" role="radiogroup" aria-label={isCredit ? 'Packs' : 'Periods'}>
					{#each quantities as n (n)}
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
					<div>
						<dt>sub3 fee (1% + $0.05)</dt>
						<dd>${usd(split.fee)}</dd>
					</div>
					<div>
						<dt>To {shortAddress(offer.product.payTo)}</dt>
						<dd>${usd(split.net)}</dd>
					</div>
					<div>
						<dt>Network fee</dt>
						<dd>from your wallet</dd>
					</div>
				</dl>
			{/if}
		</div>

		{#if !offer.plan.active}<p class="notice">
				This plan is no longer on sale. Already paid? Connect the same wallet to check your payment.
			</p>{/if}
		{#if blockedChange}<p class="notice">
				You can choose this plan after your current paid term ends on {expiry(
					currentMembership!.paidThrough
				)}.
			</p>{/if}
		{#if upgrading}
			<div class="card stack second">
				<strong>Start {offer.plan.name} now</strong>
				<p class="small">
					Pay the full price for a new period starting now. Your current plan's remaining paid time
					(through {expiry(currentMembership!.paidThrough)}) and unused subscription allowance will
					end. No refund or credit will be issued. Credits purchased separately will remain
					available.
				</p>
				<label class="row small"
					><input type="checkbox" bind:checked={acknowledged} style="width:auto" />I understand and
					want to start the new plan now.</label
				>
				{#if forSomeoneElse}<p class="small error">
						Only the receiving account can upgrade its current plan. Connect that wallet.
					</p>{/if}
			</div>
		{/if}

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
						You are paying for another address: <span class="mono">{shortAddress(beneficiary)}</span
						>
					</p>
				{/if}
				{#if !isCredit && current?.active}
					<p class="notice small">
						Active {current.lifetime
							? 'forever'
							: `until ${expiry(current.expiresAt)}`}{current.lifetime
							? '.'
							: '. The new time starts after that.'}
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

				{#if !recoverable && balancesLoaded && split && !enough(offer)}
					<p class="small warn">
						Not enough {offer.chain.symbol} on {offer.chain.name}.
						{#if testnet}Get test funds at
							<a href="https://faucet.circle.com" target="_blank" rel="noreferrer"
								>faucet.circle.com</a
							>.{:else}Choose another network or add funds.{/if}
					</p>
				{/if}

				{#if step === 'idle'}
					<button class="primary large block" onclick={submit} disabled={!canPay}>
						{recoverable
							? 'Check payment'
							: upgrading
								? `Pay $${split ? usd(split.total) : ''} and start now`
								: `Pay $${split ? usd(split.total) : ''}`}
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
	<p class="foot small faint">
		Payments go straight to the seller's wallet. sub3 never holds funds.
	</p>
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
