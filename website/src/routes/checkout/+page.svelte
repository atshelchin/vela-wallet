<script lang="ts">
	// sub3.dev/checkout?product=acme/app&item=pro[&units=1][&user=0x…][&return=…] (INTERFACES.md §3.3)
	// Pays for an item from the user's wallet. Price, payee and the action (purchase, renewal, upgrade) come from the
	// chain, never from the link.
	import { onMount } from 'svelte';
	import type { Address, Hex } from 'viem';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import PaymentAsset from '#lib/components/PaymentAsset.svelte';
	import SiteIdentity from '#lib/components/SiteIdentity.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import { siteContext, type SiteContext } from '#lib/dapp/site.ts';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import {
		pay,
		orderPaid,
		existingOrderId,
		orderIdFor,
		forgetOrderId,
		PaidElsewhere,
		ensureChain,
		type Step
	} from '#lib/dapp/pay.ts';
	import {
		accountOn,
		authorizationFor,
		forgetPayment,
		isKeySignature,
		paymentHeader,
		purchaseUrl,
		quoteCrossing,
		rememberedPayment,
		rememberPayment,
		sameAccount,
		sendPayment,
		signAuthorization,
		type Crossing,
		type SameAccount
	} from '#lib/dapp/crossing.ts';
	import { balanceOf, getItem, membershipOf, orderOf } from '#lib/contract.ts';
	import {
		access as fetchAccess,
		ApiError,
		network,
		product as fetchProduct,
		type Access,
		type Item,
		type Network,
		siteDeclaration,
		type Product,
		type SiteDeclaration
	} from '#lib/api.ts';
	import {
		decide,
		parseUnits,
		paymentCall,
		type Action,
		type CheckoutResult
	} from '#lib/checkout.ts';
	import {
		ACTION_NAME,
		balanceUsd,
		date,
		isAddress,
		longerForNoMore,
		MAX_UNITS,
		quote,
		randomBytes32,
		shortAddress,
		usd
	} from '#lib/format.ts';
	import { friendly } from '#lib/errors.ts';

	let site: SiteContext | undefined = $state();
	let net: Network | undefined = $state();
	let prod: Product | undefined = $state();
	let declaration: SiteDeclaration | undefined = $state();
	let merchantLogoFailed = $state(false);
	const explorerBase = $derived(net?.explorer.replace(/\/$/, '') ?? '');
	let item: Item | undefined = $state();
	let fixedUnits: number | null = $state(null);
	let units = $state(1);
	let link: WalletLink | undefined = $state();
	let balance: bigint | undefined = $state();
	let accessState: Access | null | undefined = $state();
	let acknowledged = $state(false);
	let step: Step | 'signing' | 'crossing' | 'idle' | 'done' = $state('idle');
	// Paying with USDC on another network (INTERFACES.md §2.9): which way to pay is chosen (0: this network), what
	// it takes there, the payer's balance there, and what the paying address is on both networks.
	let chosen = $state(0);
	let crossing: Crossing | undefined = $state();
	let crossingIssue = $state('');
	let sourceBalance: bigint | undefined = $state();
	let account: SameAccount | undefined = $state();
	let sameAddress = $state(false);
	let pending = $state(false);
	let waiting = $state(false);
	let paid:
		| {
				action: Action;
				until?: number;
				credits?: bigint;
				tx?: Hex;
				/** Paid from another network: what was paid there in all, and where. */
				total?: bigint;
				on?: string;
				/** The transaction that sent the money from there, and that network's explorer. */
				sent?: Hex;
				sentOn?: string;
		  }
		| undefined = $state();
	const RETURN_SECONDS = 8;
	let returnIn = $state(0);
	let countdown: ReturnType<typeof setInterval> | undefined;
	let delivery: { context: SiteContext; result: CheckoutResult } | undefined;

	/** Hands the result back to the site, once. */
	function returnToSite() {
		clearInterval(countdown);
		const d = delivery;
		delivery = undefined;
		d?.context.deliver(d.result);
	}
	/** Someone who opens the steps of a payment is reading: the page no longer returns by itself. */
	function stayHere(event: Event) {
		if (!(event.currentTarget as HTMLDetailsElement).open) return;
		clearInterval(countdown);
		returnIn = 0;
	}
	let recoverable = $state(false);
	let error = $state('');
	let loading = $state(true);

	const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
	const productParam = params.get('product') ?? '';
	const itemParam = params.get('item') ?? '';
	const userParam = (params.get('user') ?? '').toLowerCase();

	onMount(async () => {
		try {
			// A checkout link also works on its own (shared, pasted): it then shows the merchant's verified domain.
			site = await siteContext({ direct: true });
			if (!productParam || !itemParam) throw new Error('This link names no product or item.');
			if (userParam && !isAddress(userParam))
				throw new Error('The user in this link is not an address.');
			const [n, p] = await Promise.all([network(), fetchProduct(productParam)]);
			net = n;
			prod = p;
			// The product's logo comes from the opening site's own sub3.json; failure just leaves no logo. Opened
			// directly, the merchant's own verified domain stands in for the site.
			if (site.mode === 'direct') {
				const v = p.merchant.verified;
				declaration = v
					? { origin: `https://${v.domain}`, merchant: p.merchant.handle, verified: true, ...v }
					: undefined;
			} else {
				siteDeclaration(site.origin, p.merchant.handle)
					.then((d) => (declaration = d))
					.catch(() => undefined);
			}
			const wanted = itemParam.toLowerCase();
			item = p.items.find((i) => i.key === itemParam || i.itemId.toLowerCase() === wanted);
			if (!item) throw new Error(`${p.product} has no item “${itemParam}”.`);
			fixedUnits = parseUnits(params.get('units'), item.kind);
			units = fixedUnits ?? 1;
		} catch (e) {
			error = friendly(e);
		} finally {
			loading = false;
		}
	});

	const payer = $derived(link?.accounts[0]?.toLowerCase());
	const beneficiary = $derived(userParam || payer || '');
	const forSomeoneElse = $derived(!!payer && beneficiary !== payer);
	const decision = $derived(
		item && beneficiary && accessState !== undefined
			? decide(item, accessState, payer, beneficiary)
			: undefined
	);
	const action = $derived(decision && 'action' in decision ? decision.action : undefined);
	const membership = $derived(accessState?.membership ?? null);
	const currentTier = $derived(
		membership
			? prod?.items.find((i) => i.itemId.toLowerCase() === membership.tierId.toLowerCase())
			: undefined
	);
	const price = $derived(item ? BigInt(item.priceUnits) : 0n);
	// Every amount is in the token's units (Network.decimals); amounts render only once the network is loaded.
	const dec = $derived(net?.decimals ?? 6);
	const split = $derived(item && net ? quote(item.kind, price, units, dec) : undefined);
	const credits = $derived(item ? BigInt(item.credits) * BigInt(units) : 0n);
	// Other networks to pay from. An upgrade is the member's own transaction on this network, so it has none.
	const sources = $derived(net?.router && action !== 'upgrade' ? (net.sources ?? []) : []);
	const source = $derived(chosen > 0 ? sources[chosen - 1] : undefined);
	const payOptions = $derived(
		net
			? [
					// Said only where there is a choice: this network's own payment crosses nothing.
					sources.length ? { ...net, note: 'no extra fee' } : net,
					...sources.map((s) => ({
						...s,
						testnet: net!.testnet,
						note: `+$${usd(s.relayFee, s.decimals)}`
					}))
				]
			: []
	);
	const crossingUrl = $derived(
		source && prod && item && payer && beneficiary
			? purchaseUrl(prod.product, item.key, {
					user: beneficiary,
					refund: payer,
					units: item.kind === 'lifetime' ? 1 : units,
					chainId: source.chainId
				})
			: ''
	);
	// A contract account pays from another network only where its address is known to be the same account on both:
	// a refund arrives on this network at the paying address. Vela's accounts have one address on every network.
	const accountBlocked = $derived(
		account === 'different' || (account === 'one-side' && link?.kind !== 'vela')
	);
	const contractAccount = $derived(
		link?.kind === 'vela' || account === 'same-contract' || account === 'one-side'
	);
	const enough = $derived(
		source
			? sourceBalance !== undefined && !!crossing && sourceBalance >= crossing.amount
			: balance !== undefined && !!split && balance >= split.total
	);
	const canPay = $derived(
		!!split &&
			!!link &&
			(source
				? pending ||
					(!!action &&
						!!crossing &&
						enough &&
						account !== undefined &&
						!accountBlocked &&
						(!contractAccount || sameAddress))
				: recoverable || (!!action && enough && (action !== 'upgrade' || acknowledged)))
	);
	// Not the action: a payment that went through turns a purchase into a renewal, and its retry must find the order.
	const orderKey = $derived(
		net && prod && item && payer
			? `${net.chainId}:${net.contract}:${payer}:${prod.productId}:${item.itemId}:${beneficiary}:${units}`.toLowerCase()
			: ''
	);
	const crossingKey = $derived(source && orderKey ? `${orderKey}:${source.chainId}` : '');
	const tierChoices = $derived(item?.kind === 'tier' && fixedUnits === null ? [1, 12] : []);
	// A link can ask for 10, 11, 22… months, which cost as much as the full year or more: the year is offered.
	const fullYear = $derived(item?.kind === 'tier' ? longerForNoMore(units, MAX_UNITS) : null);
	const packChoices = $derived(item?.kind === 'pack' && fixedUnits === null ? [1, 2, 5, 10] : []);

	// The beneficiary's membership and lifetime items, from the latest block.
	$effect(() => {
		const user = beneficiary;
		const p = prod;
		if (!user || !p) return;
		accessState = undefined;
		let cancelled = false;
		fetchAccess(p.product, user, 'latest')
			.then((a) => {
				if (!cancelled) accessState = a;
			})
			.catch((e) => {
				if (!cancelled) error = friendly(e);
			});
		return () => {
			cancelled = true;
		};
	});

	// A new beneficiary, membership or action must be acknowledged again before an upgrade.
	$effect(() => {
		void beneficiary;
		void membership?.revision;
		void action;
		acknowledged = false;
	});

	// Recovery must remain available after reload even if the successful payment spent the wallet's balance.
	$effect(() => {
		const n = net;
		const who = payer as Address | undefined;
		const order = existingOrderId(orderKey);
		recoverable = false;
		if (!n || !who || !order) return;
		let cancelled = false;
		orderPaid(n, who, order)
			.then((used) => {
				if (!cancelled) recoverable = used;
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	// The choice falls back to this network when the other one is no longer offered (an upgrade).
	$effect(() => {
		if (chosen > sources.length) chosen = 0;
	});

	// What paying from the chosen network takes, asked from the endpoint x402 clients use; and whether a payment
	// signed for it earlier is still waiting for its answer.
	$effect(() => {
		const url = crossingUrl;
		const chainId = source?.chainId;
		const key = crossingKey;
		crossing = undefined;
		crossingIssue = '';
		pending = !!key && !!rememberedPayment(key);
		if (!url || !chainId || step !== 'idle') return;
		let cancelled = false;
		quoteCrossing(url, chainId)
			.then((c) => {
				if (!cancelled) crossing = c;
			})
			.catch((e) => {
				if (!cancelled) crossingIssue = crossingMessage(e);
			});
		return () => {
			cancelled = true;
		};
	});

	// The payer's balance on the chosen network, and what the paying address is there and here.
	$effect(() => {
		const s = source;
		const n = net;
		const who = payer as Address | undefined;
		sourceBalance = undefined;
		account = undefined;
		sameAddress = false;
		if (!s || !n || !who) return;
		let cancelled = false;
		balanceOf(s, who)
			.then((b) => {
				if (!cancelled) sourceBalance = b;
			})
			.catch(() => {});
		accountOn(n, s, who)
			.then((a) => {
				if (!cancelled) account = sameAccount(a);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	/** Why paying from another network did not go through, for the person. */
	function crossingMessage(e: unknown): string {
		const from = source?.name ?? 'the other network';
		const here = net?.name ?? 'this network';
		if (!(e instanceof ApiError)) return friendly(e);
		const texts: Record<string, string> = {
			crossing: e.message,
			crossing_unavailable: `Paying from ${from} is not available right now. Nothing was charged. You can pay with ${net?.symbol ?? 'USDC'} on ${here}.`,
			invalid_payment: `The payment was not accepted, and nothing was charged. Check that this wallet holds enough ${source?.symbol ?? 'USDC'} on ${from}, then try again.`,
			factory_not_allowed: `Your smart account does not exist on ${from} yet and could not be created there. Nothing was charged. Use the account once on ${from}, or pay on ${here}.`,
			refunded: `This could no longer be bought, so your payment was returned. It is now on ${here}, at the address you paid from, less the fee for carrying it.`,
			terms_changed: 'The price or credits changed. Nothing was charged: check the new terms.',
			item_inactive: 'This item is no longer on sale. Nothing was charged.',
			already_owned: 'This account already owns it. Nothing was charged.',
			tier_mismatch:
				'Another tier is running for this account. Nothing was charged: the page shows what can be done.',
			settlement_failed: 'The payment did not go through, and nothing was charged. Try again.'
		};
		return texts[e.code] ?? friendly(e);
	}

	async function linked(l: WalletLink) {
		link = l;
		error = '';
		if (net) balance = await balanceOf(net, l.accounts[0] as Address).catch(() => undefined);
	}

	async function reload() {
		if (!prod || !item) return;
		const fresh = await fetchProduct(prod.product).catch(() => undefined);
		if (fresh) {
			prod = fresh;
			item = fresh.items.find((i) => i.itemId === item!.itemId) ?? item;
		}
		if (beneficiary)
			accessState = await fetchAccess(prod.product, beneficiary, 'latest').catch(() => accessState);
	}

	/**
	 * Pays with USDC on another network: the wallet signs one transfer there (no transaction, no gas), sub3 carries
	 * it across and buys the order here. One signature per payment: a signed payment without an answer is sent
	 * again as it is, never signed anew.
	 */
	async function submitCrossing() {
		if (!link || !net || !prod || !item || !site || !payer || !source) return;
		if (!pending && (!action || !crossing)) return;
		link.prepare?.();
		error = '';
		const n = net;
		const s = source;
		const p = prod;
		const it = item;
		const who = payer as Address;
		const user = beneficiary as Address;
		const count = it.kind === 'lifetime' ? 1 : units;
		const key = crossingKey;
		const context = site;
		const l = link;
		// What is paid there in all: known for a payment signed now, not for one remembered from before a reload.
		let paidThere: bigint | undefined;
		try {
			let payment = rememberedPayment(key);
			if (!payment) {
				const quoted = crossing!;
				paidThere = quoted.amount;
				step = 'switching';
				// A wallet signs for a network only while it is on it.
				await ensureChain(l, s);
				// The same wallet, the same address there? A smart wallet can hold another account on another network.
				const there = ((await l.request('eth_accounts').catch(() => [])) as string[]).map((a) =>
					a.toLowerCase()
				);
				if (there.length && !there.includes(who))
					throw new Error(
						`Your wallet uses another address on ${s.name} (${shortAddress(there[0])}). Paying from ${s.name} needs the same address on both networks: pay with ${n.symbol} on ${n.name} instead.`
					);
				step = 'signing';
				const authorization = authorizationFor(
					quoted.accepted,
					who,
					Math.floor(Date.now() / 1000),
					randomBytes32()
				);
				const signature = await signAuthorization(l, quoted.accepted, authorization);
				// A contract account's signature is taken only where the page could tell that the address is the same
				// account here, and the person confirmed it: a refund arrives at this address on this network.
				const key1 = await isKeySignature(quoted.accepted, authorization, signature);
				if (!key1 && !(l.kind === 'vela' || account === 'same-contract') && !sameAddress)
					throw new Error(
						`This wallet is a smart account, and sub3 could not confirm that it has the same address on ${n.name}. Nothing was charged. Pay with ${n.symbol} on ${n.name} instead.`
					);
				payment = {
					url: crossingUrl,
					header: paymentHeader(quoted.accepted, authorization, signature)
				};
				rememberPayment(key, payment);
				pending = true;
			}
			step = 'crossing';
			waiting = false;
			const order = await sendPayment(payment, () => (waiting = true));
			forgetPayment(key);
			pending = false;
			if (order.user.toLowerCase() !== user || order.units !== count)
				throw new Error('The order does not match this checkout.');
			const done = (['purchase', 'renewal', 'upgrade'] as const).find((a) => a === order.action);
			let until: number | undefined;
			if (it.kind === 'tier') {
				const [m] = await membershipOf(n, p.productId, user);
				until = Number(m.end);
			}
			paid = {
				action: done ?? 'purchase',
				until,
				credits: BigInt(order.credits),
				tx: order.transaction ?? undefined,
				total: paidThere,
				on: s.name,
				sent: order.source?.transaction ?? undefined,
				sentOn: s.explorer?.replace(/\/$/, '')
			};
			step = 'done';
			l.close?.();
			const result: CheckoutResult = {
				type: it.kind,
				action: done ?? 'purchase',
				product: p.product,
				productId: p.productId,
				item: it.key,
				itemId: it.itemId,
				user,
				payer: order.payer,
				orderId: order.orderId,
				units: count,
				txHash: order.transaction,
				chainId: n.chainId,
				contract: n.contract
			};
			if (context.mode !== 'direct') {
				delivery = { context, result };
				returnIn = RETURN_SECONDS;
				countdown = setInterval(() => {
					returnIn -= 1;
					if (returnIn <= 0) returnToSite();
				}, 1000);
			}
		} catch (e) {
			step = 'idle';
			// A refusal ends this payment. "On its way" does not: the same payment is sent again on the next click.
			if (e instanceof ApiError && e.code !== 'crossing') {
				forgetPayment(key);
				pending = false;
			}
			error = crossingMessage(e);
			await reload();
		} finally {
			// Back on this network, for whatever the person does next. Their choice if the wallet asks.
			if (step !== 'done') ensureChain(l, n).catch(() => {});
		}
	}

	async function submit() {
		if (source) return submitCrossing();
		if (!link || !net || !prod || !item || !site || !payer) return;
		if (!action && !recoverable) return;
		// A wallet in a window of its own (Vela) opens again, or comes forward, now — in the click, before any await.
		link.prepare?.();
		error = '';
		const n = net;
		const p = prod;
		const it = item;
		const who = payer as Address;
		const user = beneficiary as Address;
		const count = it.kind === 'lifetime' ? 1 : units;
		const key = orderKey;
		const context = site;
		const orderId = orderIdFor(key);
		const revision = membership ? Number(membership.revision) : undefined;
		try {
			step = 'switching';
			let hash: Hex | undefined;
			try {
				// The product page may be a few seconds old (cached): check the terms on chain before asking the wallet,
				// so that a price changed meanwhile is shown, not paid. The contract checks them again (expected*).
				const live = await getItem(n, p.productId, it.itemId);
				if (!live.active) throw new Error('ItemInactive');
				if (live.price !== BigInt(it.priceUnits) || live.credits !== BigInt(it.credits))
					throw new Error('TermsChanged');
				const call = paymentCall({
					action: action ?? 'purchase',
					item: it,
					productId: p.productId,
					units: count,
					beneficiary: user,
					orderId,
					revision
				});
				hash = await pay(link, n, {
					data: call.data,
					total: call.total,
					orderId,
					onstep: (s) => (step = s)
				});
			} catch (e) {
				if (!(e instanceof PaidElsewhere)) throw e;
			}
			step = 'confirming';
			recoverable = true;
			const o = await orderOf(n, who, orderId);
			if (
				o.paidAt === 0 ||
				o.productId.toLowerCase() !== p.productId.toLowerCase() ||
				o.itemId.toLowerCase() !== it.itemId.toLowerCase() ||
				o.beneficiary.toLowerCase() !== user ||
				o.units !== count
			)
				throw new Error('The order on chain does not match this checkout.');
			const done = ACTION_NAME[o.action] ?? 'purchase';
			let until: number | undefined;
			if (it.kind === 'tier') {
				const [m] = await membershipOf(n, p.productId, user);
				until = Number(m.end);
			}
			paid = { action: done, until, credits: o.credits, tx: hash };
			step = 'done';
			link?.close?.();
			forgetOrderId(key);
			const result: CheckoutResult = {
				type: it.kind,
				action: done,
				product: p.product,
				productId: p.productId,
				item: it.key,
				itemId: it.itemId,
				user,
				payer: who,
				orderId,
				units: count,
				txHash: hash ?? null,
				chainId: n.chainId,
				contract: n.contract
			};
			// Let the user read the result; go back on their click or after RETURN_SECONDS. Opened directly, there
			// is no site to go back to: the result stays on the page.
			if (context.mode !== 'direct') {
				delivery = { context, result };
				returnIn = RETURN_SECONDS;
				countdown = setInterval(() => {
					returnIn -= 1;
					if (returnIn <= 0) returnToSite();
				}, 1000);
			}
		} catch (e) {
			step = 'idle';
			error = friendly(e);
			await reload();
		}
	}

	const STEPS = $derived<[string, string][]>(
		source
			? [
					['switching', 'Network'],
					['signing', 'Sign'],
					['crossing', 'Send']
				]
			: [
					['switching', 'Network'],
					['approving', 'Approve'],
					['paying', 'Pay'],
					['confirming', 'Confirm']
				]
	);
	const stepIndex = $derived(STEPS.findIndex(([s]) => s === step));
	const stepHint = $derived<Record<string, string>>({
		switching: 'Switching your wallet’s network…',
		approving: 'Approve the exact amount in your wallet.',
		paying: 'Confirm the payment in your wallet.',
		confirming: 'Waiting for the network to confirm…',
		signing: `Sign the payment in your wallet. It is a signature, not a transaction: no gas is needed.`,
		crossing: waiting
			? `Your payment is on its way from ${source?.name ?? 'the other network'}. Keep this page open…`
			: `Sending your payment from ${source?.name ?? 'the other network'} to ${net?.name ?? 'sub3'}: about ten seconds…`
	});
	/** What the chosen way to pay costs in all, and of it what carrying it across costs. */
	const total = $derived(source ? crossing?.amount : split?.total);
	const carrying = $derived(source && crossing && split ? crossing.amount - split.total : 0n);
	const unitLabel = (n: number) =>
		item?.kind === 'pack'
			? `${n} ${n === 1 ? 'pack' : 'packs'}`
			: n === 12
				? '12 months'
				: `${n} ${n === 1 ? 'month' : 'months'}`;
	const payLabel = $derived(
		(source ? pending : recoverable)
			? 'Check payment'
			: action === 'upgrade'
				? `Pay $${total !== undefined ? usd(total, dec) : ''} and upgrade now`
				: total === undefined
					? 'Pay'
					: action === 'renewal'
						? `Pay $${usd(total, dec)} to renew`
						: `Pay $${usd(total, dec)}`
	);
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
	{:else if step === 'done' && item && paid}
		<div class="card raised done">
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
			<h2>
				{paid.action === 'upgrade'
					? 'Upgraded'
					: paid.action === 'renewal'
						? 'Renewed'
						: 'Payment complete'}
			</h2>
			<p class="result">
				{#if item.kind === 'pack'}
					{Number(paid.credits ?? 0n).toLocaleString()} credits
				{:else if item.kind === 'lifetime'}
					{item.name}, yours for good
				{:else}
					{item.name} until {date(paid.until ?? 0)}
				{/if}
			</p>
			{#if item.kind === 'pack'}
				<p class="muted small">Added to your account once the network confirms it.</p>
			{/if}

			<dl class="receipt small">
				{#if split}
					<div>
						<dt>Paid</dt>
						<dd>
							{#if paid.total !== undefined && paid.on}
								${usd(paid.total, dec)} {net?.symbol} on {paid.on}
							{:else}
								${usd(split.total, dec)} {net?.symbol}
							{/if}
						</dd>
					</div>
				{/if}
				{#if paid.tx && explorerBase}
					<div>
						<dt>{paid.on ? `Purchase on ${net?.name}` : 'Transaction'}</dt>
						<dd>
							<a
								class="address mono"
								href="{explorerBase}/tx/{paid.tx}"
								target="_blank"
								rel="external noreferrer">{shortAddress(paid.tx)} ↗</a
							>
						</dd>
					</div>
				{/if}
			</dl>
			{#if paid.on && paid.tx && paid.sent && paid.sentOn && explorerBase}
				<!-- Reading the steps is a reason to stay: the automatic return stops. -->
				<details class="steps small" ontoggle={stayHere}>
					<summary>All steps</summary>
					<ol>
						<li>
							<span>Sent from {paid.on}</span>
							<a
								class="address mono"
								href="{paid.sentOn}/tx/{paid.sent}"
								target="_blank"
								rel="external noreferrer">{shortAddress(paid.sent)} ↗</a
							>
						</li>
						<li>
							<span>Received on {net?.name}</span>
							<a
								class="address mono"
								href="{explorerBase}/tx/{paid.tx}"
								target="_blank"
								rel="external noreferrer">{shortAddress(paid.tx)} ↗</a
							>
						</li>
						<li>
							<span>Purchased on {net?.name}</span>
							<a
								class="address mono"
								href="{explorerBase}/tx/{paid.tx}"
								target="_blank"
								rel="external noreferrer">{shortAddress(paid.tx)} ↗</a
							>
						</li>
					</ol>
					<p class="faint">Receiving and purchasing are one transaction.</p>
				</details>
			{/if}

			{#if site && site.mode !== 'direct'}
				<button class="primary large block" onclick={returnToSite}
					>Back to {new URL(site.origin).host}</button
				>
				{#if returnIn > 0}
					<p class="faint small center">Returning automatically in {returnIn}s</p>
				{/if}
			{/if}
		</div>
	{:else if prod && item && site && net}
		<div class="card raised order">
			<section class="step">
				<SiteIdentity
					origin={site.mode === 'direct' ? (declaration?.origin ?? '') : site.origin}
					merchant={prod.merchant.handle}
					site={declaration}
					title={prod.name || prod.product}
				/>
				<div class="item row between">
					<div>
						<strong>{item.name || item.key}</strong>
						<div class="muted small">
							{#if item.kind === 'tier'}
								${item.price} per month{units === 12 ? ' · billed yearly' : ''}
							{:else if item.kind === 'pack'}
								{credits.toString()} credits · {unitLabel(units)}
							{:else}
								One-time payment, yours for good
							{/if}
						</div>
					</div>
					<div class="price">${split ? usd(split.total, dec) : item.price}</div>
				</div>

				{#if tierChoices.length && step === 'idle' && !(decision && 'blocked' in decision)}
					<div class="choices two" role="radiogroup" aria-label="Billing">
						{#each tierChoices as n (n)}
							{@const option = quote('tier', price, n, dec)}
							<button
								role="radio"
								aria-checked={units === n}
								class:selected={units === n}
								onclick={() => (units = n)}
							>
								<span>{n === 12 ? '12 months' : '1 month'}</span>
								<span class="small muted"
									>${usd(option.total, dec)}{n === 12
										? ` · save $${usd(price * 2n, dec)}`
										: ''}</span
								>
							</button>
						{/each}
					</div>
				{:else if packChoices.length && step === 'idle'}
					<div class="choices four" role="radiogroup" aria-label="Packs">
						{#each packChoices as n (n)}
							<button
								role="radio"
								aria-checked={units === n}
								class:selected={units === n}
								onclick={() => (units = n)}>{n}×</button
							>
						{/each}
					</div>
				{/if}
				{#if fullYear && split && step === 'idle' && !(decision && 'blocked' in decision)}
					{@const year = quote('tier', price, fullYear, dec)}
					<p class="hint small">
						{fullYear} months cost {year.total < split.total
							? `less: $${usd(year.total, dec)}`
							: 'the same'}.
						<button class="textlink" onclick={() => (units = fullYear)}
							>Get {fullYear} months</button
						>
					</p>
				{/if}
				{#if action === 'renewal' && membership}
					<p class="hint small">Renewal: the new time is added after {date(membership.end)}.</p>
				{/if}
			</section>

			<section class="step">
				{#if split}
					<dl class="split small">
						<div>
							<dt class="payee">
								To
								{#if prod.merchant.verified && !merchantLogoFailed}
									<img
										src={prod.merchant.verified.logo}
										alt=""
										width="14"
										height="14"
										onerror={() => (merchantLogoFailed = true)}
									/>
								{/if}
								<strong>@{prod.merchant.handle}</strong>
								{#if explorerBase}
									<a
										class="address mono"
										href="{explorerBase}/address/{prod.merchant.payTo}"
										target="_blank"
										rel="external noreferrer"
										title="View {prod.merchant.payTo} on {net.name}"
										>{shortAddress(prod.merchant.payTo)} ↗</a
									>
								{:else}
									<span class="address mono" title={prod.merchant.payTo}
										>{shortAddress(prod.merchant.payTo)}</span
									>
								{/if}
							</dt>
							<dd>${usd(split.net, dec)}</dd>
						</div>
						<div>
							<dt>sub3 fee (1% + $0.05)</dt>
							<dd>${usd(split.fee, dec)}</dd>
						</div>
						{#if source}
							<div>
								<dt>Carried from {source.name} to {net.name}</dt>
								<dd>{crossing ? `$${usd(carrying, dec)}` : '…'}</dd>
							</div>
							<div>
								<dt>Network fee</dt>
								<dd>none: you only sign</dd>
							</div>
							<div class="total">
								<dt>Total</dt>
								<dd>
									{crossing ? `$${usd(crossing.amount, dec)}` : '…'}
									{source.symbol} on {source.name}
								</dd>
							</div>
						{:else}
							<div>
								<dt>Network fee</dt>
								<dd>from your wallet</dd>
							</div>
							<div class="total">
								<dt>Total</dt>
								<dd>${usd(split.total, dec)} {net.symbol}</dd>
							</div>
						{/if}
					</dl>
				{/if}
			</section>

			<section class="step">
				<h3>
					Pay with
					{#if source?.explorer}
						<a
							class="contract mono"
							href="{source.explorer.replace(/\/$/, '')}/address/{source.token}"
							target="_blank"
							rel="external noreferrer"
							title="{source.symbol} contract {source.token} on {source.name}"
							>{shortAddress(source.token)} ↗</a
						>
					{:else if !source && net.explorer}
						<a
							class="contract mono"
							href="{explorerBase}/address/{net.token}"
							target="_blank"
							rel="external noreferrer"
							title="{net.symbol} contract {net.token}">{shortAddress(net.token)} ↗</a
						>
					{/if}
				</h3>
				<PaymentAsset options={payOptions} bind:selected={chosen} />
				{#if source}
					<ul class="facts small">
						<li>One signature in your wallet. No transaction, no gas.</li>
						<li>Takes about 10 seconds.</li>
						<li>A refund, if ever needed, arrives on {net.name} at the same address.</li>
					</ul>
				{:else if net.router && (net.sources ?? []).length && action === 'upgrade'}
					<p class="hint small">
						An upgrade is paid on {net.name} only: it is your own transaction there.
					</p>
				{/if}
			</section>
		</div>

		{#if decision && 'blocked' in decision}
			{#if decision.blocked === 'owned'}
				<p class="notice">You already own {item.name}. Nothing to pay.</p>
			{:else if decision.blocked === 'inactive'}
				<p class="notice">
					{item.name} is no longer on sale. Already paid? Your purchase stays valid.
				</p>
			{:else}
				<p class="notice">
					{forSomeoneElse ? 'This account has' : 'You have'}
					{currentTier?.name ?? membership?.tier} until {date(decision.until)}.
					{#if decision.higher}
						Only the account holder can upgrade it now; otherwise you can switch to {item.name} after
						{date(decision.until)}.
					{:else}
						You can switch to {item.name} after {date(decision.until)}.
					{/if}
				</p>
			{/if}
		{/if}

		{#if action === 'upgrade' && membership}
			<div class="forfeit" role="alert">
				<svg class="warn-icon" viewBox="0 0 20 20" aria-hidden="true"
					><path
						d="M10 3.2 18 17H2L10 3.2Z"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linejoin="round"
					/><path
						d="M10 8.2v4"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
					/><circle cx="10" cy="14.6" r="0.9" fill="currentColor" /></svg
				>
				<div class="forfeit-body">
					<strong>{currentTier?.name ?? membership.tier} ends now</strong>
					<p>
						{item.name} starts today at full price. Your {currentTier?.name ?? membership.tier} time through
						{date(membership.end)} is lost, with no refund.
					</p>
					<label class="ack"
						><input type="checkbox" bind:checked={acknowledged} /> I understand</label
					>
				</div>
			</div>
		{/if}

		<div class="card stack second">
			<h3 class="wallet-title">
				{link ? 'Paying from' : 'Pay from'}
			</h3>
			{#if !link}
				<ConnectWallet origin={site.origin} purpose="pay" onlinked={linked} />
			{:else}
				<div class="row between small">
					<span class="muted">Wallet</span>
					{#if explorerBase}
						<a
							class="address mono"
							href="{explorerBase}/address/{link.accounts[0]}"
							target="_blank"
							rel="external noreferrer"
							title="View {link.accounts[0]} on {net.name}">{shortAddress(link.accounts[0])} ↗</a
						>
					{:else}
						<span class="mono">{shortAddress(link.accounts[0])}</span>
					{/if}
				</div>
				<div class="row between small">
					<span class="muted">Balance</span>
					{#if source}
						<span class:warn={sourceBalance !== undefined && !!crossing && !enough}
							>{sourceBalance === undefined
								? '…'
								: `${balanceUsd(sourceBalance, dec)} ${source.symbol} on ${source.name}`}</span
						>
					{:else}
						<span class:warn={balance !== undefined && !enough}
							>{balance === undefined
								? '…'
								: `${balanceUsd(balance, dec)} ${net.symbol} on ${net.name}`}</span
						>
					{/if}
				</div>
				{#if source && crossingIssue}
					<p class="small warn">{crossingIssue}</p>
				{/if}
				{#if source && !pending && accountBlocked}
					<p class="notice warn small">
						This wallet is a smart account, and it is not the same account on {net.name} and on
						{source.name}. A refund would arrive on {net.name} at an address it may not control, so paying
						from {source.name} is not offered: choose {net.symbol} on {net.name}.
					</p>
				{:else if source && !pending && contractAccount && account !== undefined}
					<div class="forfeit" role="group">
						<div class="forfeit-body">
							<strong>One address on both networks</strong>
							<p>
								This wallet is a smart account. You pay from
								<span class="mono">{shortAddress(link.accounts[0])}</span> on {source.name}; if the
								purchase cannot be made, your money is returned to the same address on {net.name}.
								Make sure your wallet controls it there too.
							</p>
							<label class="ack"
								><input type="checkbox" bind:checked={sameAddress} /> My wallet has this address on
								{net.name}</label
							>
						</div>
					</div>
				{/if}
				{#if forSomeoneElse}
					<p class="notice warn small">
						You are paying for another address: <span class="mono">{shortAddress(beneficiary)}</span
						>
					</p>
				{/if}

				{#if source && !pending && action && crossing && sourceBalance !== undefined && !enough}
					<p class="small warn">
						Not enough {source.symbol} on {source.name}.
						{#if net.testnet}Get test funds at
							<a href="https://faucet.circle.com" target="_blank" rel="noreferrer"
								>faucet.circle.com</a
							>.{:else}Add funds, or pay on {net.name}.{/if}
					</p>
				{:else if !source && !recoverable && action && balance !== undefined && !enough}
					<p class="small warn">
						Not enough {net.symbol} on {net.name}.
						{#if net.testnet}Get test funds at
							<a href="https://faucet.circle.com" target="_blank" rel="noreferrer"
								>faucet.circle.com</a
							>.{:else}Add funds and try again.{/if}
					</p>
				{/if}

				{#if step === 'idle'}
					<button class="primary large block" onclick={submit} disabled={!canPay}>{payLabel}</button
					>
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

		{#if step === 'idle' && site.mode !== 'direct'}
			<button
				class="ghost block cancel"
				onclick={() =>
					site?.cancel(
						decision && 'blocked' in decision && decision.blocked === 'owned'
							? 'already_owned'
							: 'cancelled'
					)}
				>{decision && 'blocked' in decision && decision.blocked === 'owned'
					? 'Back to the site'
					: 'Cancel'}</button
			>
		{/if}
	{/if}

	{#if error}<p class="error">{error}</p>{/if}
	{#if site}<PhoneStatus {link} origin={site.origin} onrelink={(l) => (link = l)} />{/if}
	<p class="foot small faint">
		Payments go straight to the merchant's wallet. sub3 never holds funds.
	</p>
</main>

<style>
	.brand {
		display: flex;
		justify-content: center;
		padding: 8px 0 20px;
	}
	.item {
		margin-top: 16px;
		padding-top: 16px;
		border-top: 1px solid var(--line);
	}
	.price {
		font-size: 1.75rem;
		font-weight: 600;
		letter-spacing: -0.02em;
	}
	.choices {
		display: grid;
		gap: 6px;
		margin-top: 14px;
	}
	.choices.two {
		grid-template-columns: 1fr 1fr;
	}
	.choices.two button {
		height: auto;
		padding: 12px 14px;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
	}
	.choices.four {
		grid-template-columns: repeat(4, 1fr);
	}
	.choices.four button {
		height: 34px;
		font-size: 0.86rem;
	}
	.selected {
		border-color: var(--selected) !important;
		background: var(--surface-2);
	}
	.order {
		padding: 0;
		overflow: hidden;
	}
	.step {
		padding: 18px 20px;
	}
	.step + .step {
		border-top: 1px solid var(--line);
	}
	.step h3,
	.wallet-title {
		display: flex;
		align-items: baseline;
		margin: 0 0 10px;
		font-size: 13px;
		font-weight: 500;
		color: var(--muted);
	}
	.contract,
	.address {
		color: var(--faint);
		text-decoration: none;
	}
	.contract {
		margin-left: auto;
		font-size: 11px;
	}
	.contract:hover,
	.address:hover {
		color: var(--text);
		text-decoration: underline;
	}
	.hint {
		margin: 10px 0 0;
		color: var(--muted);
	}
	.facts {
		margin: 12px 0 0;
		padding: 0;
		list-style: none;
		color: var(--muted);
		display: grid;
		gap: 4px;
	}
	.facts li {
		position: relative;
		padding-left: 14px;
	}
	.facts li::before {
		content: '';
		position: absolute;
		left: 2px;
		top: 0.62em;
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: var(--line-strong);
	}
	.textlink {
		display: inline;
		width: auto;
		height: auto;
		padding: 0;
		font: inherit;
		color: var(--text);
		text-decoration: underline;
		background: none;
		border: 0;
		cursor: pointer;
	}
	.step > .split:first-child {
		margin: 0;
		padding: 0;
	}
	.payee {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 6px;
	}
	/* The payee is a line in the fee list: its logo stays small (in its own colors) so it does not catch the eye. */
	.payee img {
		width: 14px;
		height: 14px;
		border-radius: 3px;
		object-fit: contain;
	}
	.payee strong {
		font-weight: 400;
		color: var(--text);
	}
	.payee .address {
		font-size: 11px;
	}
	.split .total {
		padding-top: 8px;
		border-top: 1px dashed var(--line);
		font-weight: 600;
	}
	.split .total dt,
	.split .total dd {
		color: var(--text);
	}
	.split {
		margin: 14px 0 0;
		display: grid;
		gap: 6px;
	}
	.split div {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		color: var(--muted);
	}
	.split dd {
		margin: 0;
	}
	.second {
		margin-top: 12px;
	}
	.forfeit {
		display: flex;
		gap: 12px;
		margin-top: 12px;
		padding: 14px 16px;
		border: 1px solid color-mix(in srgb, var(--warn) 35%, var(--line));
		border-radius: 12px;
		background: color-mix(in srgb, var(--warn) 6%, var(--surface));
		font-size: 0.9rem;
	}
	.warn-icon {
		flex: none;
		width: 18px;
		height: 18px;
		margin-top: 2px;
		color: var(--warn);
	}
	.forfeit-body {
		display: grid;
		gap: 4px;
	}
	.forfeit p {
		margin: 0;
		color: var(--muted);
	}
	.ack {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-top: 6px;
		font-weight: 500;
		cursor: pointer;
	}
	.ack input {
		width: 16px;
		height: 16px;
		margin: 0;
		accent-color: var(--text);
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
		padding: 32px 24px 24px;
	}
	.done h2 {
		margin: 0;
	}
	.result {
		margin: 6px 0 0;
		font-size: 1.05rem;
	}
	.done .muted {
		margin: 4px 0 0;
	}
	.receipt {
		display: grid;
		gap: 8px;
		margin: 24px 0;
		padding: 14px 0 0;
		border-top: 1px solid var(--line);
		text-align: left;
	}
	.receipt div {
		display: flex;
		justify-content: space-between;
	}
	.receipt dt {
		color: var(--muted);
	}
	.receipt dd {
		margin: 0;
	}
	.steps {
		margin: -12px 0 24px;
		text-align: left;
	}
	.steps summary {
		color: var(--muted);
		cursor: pointer;
		width: fit-content;
	}
	.steps ol {
		display: grid;
		gap: 8px;
		margin: 12px 0 8px;
		padding: 0;
		list-style: none;
		counter-reset: step;
	}
	.steps li {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		counter-increment: step;
	}
	.steps li span::before {
		content: counter(step) '. ';
		color: var(--muted);
	}
	.steps p {
		margin: 0;
	}
	.done .center {
		margin: 10px 0 0;
	}
	.check {
		width: 52px;
		height: 52px;
		margin: 0 auto 14px;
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
