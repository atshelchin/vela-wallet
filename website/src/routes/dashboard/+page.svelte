<script lang="ts">
	// sub3.dev/dashboard: merchants register a handle, create products and their items, and see what they earn.
	// Everything shown is read from the contract; every change is a transaction from the owner's wallet.
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { localHref } from '#lib/i18n/links.ts';
	import { localPromptFor } from '#lib/docs/prompt.ts';
	import { date, locale, money, number, rich, t, type Key, tokenAmount } from '#lib/i18n/index.ts';
	import type { Address } from 'viem';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import ItemEditor from '#lib/components/ItemEditor.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import EnvironmentSwitch from '#lib/components/EnvironmentSwitch.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import { approveAndSend, send, type Step } from '#lib/dapp/pay.ts';
	import { network, type Network } from '#lib/api.ts';
	import { API, ENVIRONMENT, LOCAL, LOCAL_ANVIL } from '#lib/config.ts';
	import { SANDBOX_SITE } from '#lib/docs/sites.ts';
	import { balanceOf, merchantFee, type Receipt, type StatsRecord } from '#lib/contract.ts';
	import { localWallet } from '#lib/dapp/local.ts';
	import { friendly } from '#lib/errors.ts';
	import {
		draftFromItem,
		draftKey,
		handleIssue,
		itemInput,
		newItem,
		payToIssue,
		productIssues,
		productKey,
		urlIssue,
		type ItemDraft,
		type ProductDraft
	} from '#lib/product-form.ts';
	import {
		ACTION_NAME,
		isAddress,
		KIND_NAME,
		merchantFee as merchantFee6,
		merchantIdOf,
		quote,
		shortAddress,
		slugKey,
		usd,
		ZERO_ADDRESS
	} from '#lib/format.ts';
	import {
		acceptMerchantData,
		createProductData,
		domainOf,
		findMerchant,
		loadGlobalStats,
		loadMerchant,
		loadMerchants,
		loadPayments,
		loadProduct,
		loadProducts,
		registerMerchantData,
		setItemData,
		setMerchantData,
		setProductData,
		transferMerchantData,
		wellKnown,
		type ItemSummary,
		type MerchantSummary,
		type ProductDetail,
		type ProductSummary
	} from '#lib/dashboard.ts';

	type View = 'merchants' | 'register' | 'merchant' | 'new-product' | 'product';

	let origin = $state('');
	let link: WalletLink | undefined = $state();
	let net: Network | undefined = $state();
	let netLoading = $state(true);
	let netError = $state('');
	let globals: Awaited<ReturnType<typeof loadGlobalStats>> | undefined = $state();
	let merchants: MerchantSummary[] = $state([]);
	let merchant: MerchantSummary | undefined = $state();
	let products: ProductSummary[] = $state([]);
	let detail: ProductDetail | undefined = $state();
	let receipts: Receipt[] = $state([]);
	let view: View = $state('merchants');
	let busy = $state('');
	let error = $state('');
	let copied = $state('');

	// Register a merchant
	let reg = $state({ handle: '', url: '', payTo: '' });
	let regAttempted = $state(false);
	let balance: bigint | undefined = $state();
	/** merchantFee() from the contract, in token units. */
	let fee: bigint | undefined = $state();
	/** Addresses that must never be a payout address: what reaches them cannot be taken out. */
	const notWallets = $derived([net?.contract, net?.token, net?.router]);
	const regIssues = $derived(
		[
			handleIssue(reg.handle),
			urlIssue(reg.url.trim(), LOCAL),
			payToIssue(reg.payTo, notWallets)
		].filter((x): x is string => !!x)
	);

	// Merchant settings
	let settings = $state({ payTo: '', url: '' });
	let newOwner = $state('');
	let acceptHandle = $state('');

	// New product
	let productForm = $state<ProductDraft>({ key: '', name: '', items: [] });
	let productAttempted = $state(false);
	// Every amount is in the token's units (Network.decimals); amounts render only once the network is loaded.
	const dec = $derived(net?.decimals ?? 6);
	const formIssues = $derived(productIssues(productForm, dec));

	// Product
	let rename = $state('');

	// The item dialog: a draft of the new product, or an item on chain.
	let editor:
		| { draft: ItemDraft; creating: boolean; target: 'draft'; index?: number }
		| { draft: ItemDraft; creating: boolean; target: 'chain' }
		| undefined = $state();

	let netReady: Promise<Network | undefined> = Promise.resolve(undefined);

	onMount(() => {
		origin = location.origin;
		netReady = loadNetwork();
	});

	async function loadNetwork(): Promise<Network | undefined> {
		netLoading = true;
		netError = '';
		try {
			net = await network();
			loadGlobalStats(net)
				.then((g) => (globals = g))
				.catch(() => {});
			return net;
		} catch (e) {
			netError = t('dashboard.networkLoadError', { error: friendly(e) });
			return undefined;
		} finally {
			netLoading = false;
		}
	}

	async function retryNetwork() {
		netReady = loadNetwork();
		if ((await netReady) && me) await refresh();
	}

	const me = $derived((link?.accounts[0] ?? '') as Address);
	const handle = $derived(merchant?.record.handle ?? '');
	const isOwner = $derived(!!merchant && merchant.record.owner.toLowerCase() === me.toLowerCase());

	async function linked(l: WalletLink) {
		link = l;
		// A wallet in a window of its own (Vela) is closed between actions: each action opens it again (`wallet()`),
		// so no finished window is left over the dashboard.
		l.close?.();
		if (!reg.payTo) reg.payTo = l.accounts[0];
		await netReady;
		await refresh();
	}

	async function useLocalWallet() {
		error = '';
		try {
			await linked(await localWallet());
		} catch (e) {
			error = friendly(e);
		}
	}

	function disconnect() {
		link = undefined;
		merchants = [];
		merchant = undefined;
		detail = undefined;
		view = 'merchants';
	}

	/** Reloads what is on screen after a change. */
	async function refresh() {
		if (!me || !net) return;
		const n = net;
		try {
			merchants = await loadMerchants(n, me);
			if (merchant) {
				merchant = await loadMerchant(n, merchant.merchantId);
				products = await loadProducts(n, merchant.merchantId);
			}
			if (detail) {
				detail = await loadProduct(n, detail.productId);
				receipts = await loadPayments(n, detail.productId).catch(() => receipts);
			}
			globals = await loadGlobalStats(n).catch(() => globals);
		} catch (e) {
			error = friendly(e);
		}
	}

	/** The registration fee as written in messages: "$20" (merchantFee() is the same in every token's precision). */
	const registrationFee = $derived(money(merchantFee6(6), 6, { whole: true }));

	const STEP_TEXT: Record<Step, Key> = {
		switching: 'dashboard.stepSwitching',
		approving: 'dashboard.stepApproving',
		paying: 'dashboard.stepPaying',
		confirming: 'dashboard.stepConfirming'
	};

	/** Runs one change from the wallet, showing `label` while it waits, then reloads. */
	async function run(label: string, action: () => Promise<unknown>): Promise<boolean> {
		error = '';
		busy = t(link?.kind === 'local' ? 'dashboard.busyLocal' : 'dashboard.busyWallet', {
			action: label
		});
		let ok = true;
		try {
			await action();
		} catch (e) {
			ok = false;
			error = friendly(e);
		} finally {
			busy = '';
			link?.close?.();
		}
		await refresh();
		return ok;
	}

	const tx = (data: `0x${string}`) => send(link!, net!, net!.contract, data);

	/**
	 * A wallet in a window of its own (Vela) is opened again, or brought forward, here: synchronously, in the click —
	 * after an `await` the browser blocks the window. Every handler that goes on to ask the wallet calls this once
	 * its own checks have passed and before its first `await`.
	 */
	const wallet = () => link?.prepare?.();

	async function openMerchant(m: MerchantSummary) {
		merchant = m;
		settings = { payTo: m.record.payTo, url: m.record.url };
		newOwner = '';
		detail = undefined;
		products = [];
		view = 'merchant';
		error = '';
		if (net) products = await loadProducts(net, m.merchantId).catch(() => []);
	}

	async function openProduct(p: ProductSummary) {
		if (!net) return;
		view = 'product';
		error = '';
		receipts = [];
		detail = await loadProduct(net, p.productId);
		rename = detail.record.name;
		receipts = await loadPayments(net, p.productId).catch(() => []);
	}

	async function startRegister() {
		view = 'register';
		regAttempted = false;
		error = '';
		if (!net) return;
		const n = net;
		[fee, balance] = await Promise.all([
			merchantFee(n).catch(() => undefined),
			me ? balanceOf(n, me).catch(() => undefined) : undefined
		]);
	}

	async function register() {
		if (!link || !net) return;
		regAttempted = true;
		reg.handle = reg.handle.trim().toLowerCase();
		if (regIssues.length) return;
		// A payment the balance cannot cover would only fail in the wallet, after the person signed it.
		const short = (f: bigint) =>
			balance !== undefined && balance < f
				? t('dashboard.notEnoughBalance', {
						symbol: net!.symbol,
						fee: money(f, dec),
						balance: money(balance, dec)
					})
				: undefined;
		if (fee !== undefined && short(fee)) return void (error = short(fee)!);
		wallet();
		fee ??= await merchantFee(net).catch(() => undefined);
		if (fee === undefined) {
			link.close?.();
			return void (error = t('dashboard.feeUnreadable'));
		}
		if (short(fee)) {
			link.close?.();
			return void (error = short(fee)!);
		}
		const amount = fee;
		const n = net;
		const wanted = reg.handle;
		try {
			if (await findMerchant(n, wanted))
				return void (error = t('dashboard.handleTaken', { handle: wanted }));
		} catch (e) {
			return void (error = friendly(e));
		}
		const ok = await run(t('dashboard.busyRegistering', { handle: wanted }), () =>
			approveAndSend(
				link!,
				n,
				amount,
				registerMerchantData(wanted, reg.url.trim(), reg.payTo as Address),
				(s) => (busy = t(STEP_TEXT[s], { fee: registrationFee }))
			)
		);
		if (ok) {
			const created = merchants.find((m) => m.merchantId === merchantIdOf(wanted));
			reg = { handle: '', url: '', payTo: me };
			if (created) await openMerchant(created);
			else view = 'merchants';
		}
	}

	async function saveSettings() {
		if (!merchant) return;
		const issue = payToIssue(settings.payTo, notWallets) ?? urlIssue(settings.url.trim(), LOCAL);
		if (issue) return void (error = issue);
		wallet();
		await run(t('dashboard.busySavingSettings'), () =>
			tx(setMerchantData(merchant!.merchantId, settings.payTo as Address, settings.url.trim()))
		);
	}

	async function startTransfer(to: string) {
		if (!merchant) return;
		if (!isAddress(to)) return void (error = t('dashboard.newOwnerInvalid'));
		wallet();
		await run(
			t(
				to === ZERO_ADDRESS ? 'dashboard.busyCancellingTransfer' : 'dashboard.busyStartingTransfer'
			),
			() => tx(transferMerchantData(merchant!.merchantId, to as Address))
		);
		newOwner = '';
	}

	async function accept() {
		if (!net) return;
		const wanted = acceptHandle.trim().toLowerCase().replace(/^@/, '');
		if (!wanted) return;
		wallet();
		const record = await findMerchant(net, wanted).catch(() => null);
		if (!record) return void (error = t('dashboard.handleNotRegistered', { handle: wanted }));
		if (record.pendingOwner.toLowerCase() !== me.toLowerCase())
			return void (error = t('dashboard.noPendingTransfer', { handle: wanted }));
		if (
			await run(t('dashboard.busyAccepting', { handle: wanted }), () =>
				tx(acceptMerchantData(merchantIdOf(wanted)))
			)
		)
			acceptHandle = '';
	}

	function startProduct() {
		productForm = {
			key: '',
			name: '',
			items: [{ ...newItem('tier', 1), name: t('dashboard.defaultItemName'), price: '5.00' }]
		};
		productAttempted = false;
		error = '';
		view = 'new-product';
	}

	async function createProduct() {
		if (!merchant) return;
		productAttempted = true;
		if (formIssues.length) return;
		wallet();
		const key = productKey(productForm);
		const ok = await run(t('dashboard.busyCreatingProduct', { product: `${handle}/${key}` }), () =>
			tx(
				createProductData(
					merchant!.merchantId,
					key,
					productForm.name.trim(),
					productForm.items.map((d) => itemInput(d, dec))
				)
			)
		);
		if (ok) {
			const created = products.find((p) => p.record.key === key);
			if (created) await openProduct(created);
			else view = 'merchant';
		}
	}

	async function renameProduct() {
		if (!detail || !rename.trim()) return;
		wallet();
		await run(t('dashboard.busyRenaming'), () =>
			tx(setProductData(detail!.productId, rename.trim()))
		);
	}

	async function saveItem(draft: ItemDraft) {
		const target = editor;
		editor = undefined;
		if (!target) return;
		if (target.target === 'draft') {
			if (target.index === undefined) productForm.items.push(draft);
			else productForm.items[target.index] = draft;
			return;
		}
		if (!detail) return;
		wallet();
		await run(
			t(target.creating ? 'dashboard.busyAddingItem' : 'dashboard.busySavingItem', {
				item: draft.name
			}),
			() => tx(setItemData(detail!.productId, itemInput(draft, dec)))
		);
	}

	async function toggleItem(item: ItemSummary) {
		if (!detail) return;
		wallet();
		const draft = { ...draftFromItem(item, dec), active: !item.active };
		await run(
			t(item.active ? 'dashboard.busyStoppingItem' : 'dashboard.busySellingItem', {
				item: item.name
			}),
			() => tx(setItemData(detail!.productId, itemInput(draft, dec)))
		);
	}

	async function copy(text: string, what: string) {
		await navigator.clipboard.writeText(text);
		copied = what;
		setTimeout(() => (copied = ''), 1500);
	}

	const earned = (s: StatsRecord) => money(s.revenue - s.fees, dec);

	/** A token amount without the dollar sign, as the balance line shows it: "14.38" in English, "14,38" in German. */
	const tokens = (units: bigint) =>
		// a decimal string keeps every digit (Intl.NumberFormat v3), as in money()
		number(usd(units, dec) as unknown as number, {
			minimumFractionDigits: 2,
			maximumFractionDigits: 20
		});

	function terms(i: { kind: number; price: bigint; credits: bigint; level: number }): string {
		const kind = KIND_NAME[i.kind];
		if (kind === 'tier')
			return t('dashboard.termsTier', {
				monthly: money(i.price, dec),
				yearly: money(i.price * 10n, dec)
			});
		if (kind === 'lifetime') return t('dashboard.termsLifetime', { price: money(i.price, dec) });
		return t('dashboard.termsPack', {
			count: Number(i.credits),
			price: money(i.price, dec),
			credits: number(i.credits)
		});
	}

	const KIND_TEXT: Record<string, Key> = {
		lifetime: 'dashboard.kindLifetime',
		pack: 'dashboard.kindPack',
		registration: 'dashboard.kindRegistration'
	};
	/** "tier · level 2", "lifetime", "pack". */
	const kindText = (kind: string, level: string | number) =>
		kind === 'tier'
			? t('dashboard.kindTierLevel', { level })
			: KIND_TEXT[kind]
				? t(KIND_TEXT[kind])
				: '';

	const ACTION_TEXT: Record<string, Key> = {
		purchase: 'dashboard.paymentPurchase',
		renewal: 'dashboard.paymentRenewal',
		upgrade: 'dashboard.paymentUpgrade'
	};
	/** What a payment was: a tier's purchase, renewal or upgrade, else the item's kind. */
	const paymentType = (kind: string, action: number) => {
		const key = kind === 'tier' ? ACTION_TEXT[ACTION_NAME[action]] : KIND_TEXT[kind];
		return key ? t(key) : '';
	};
	/** When a payment was made, with its time: "11/22/2026, 3:04:05 PM" in English. */
	const PAID_AT: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		second: '2-digit'
	};

	/** The two sides of a message around its {address} placeholder, for an address in markup of its own. */
	const around = (key: Key) => t(key).split('{address}');

	const productRef = $derived(detail ? `${handle}/${detail.record.key}` : '');
	const prompt = $derived(productRef ? localPromptFor(productRef) : '');
	const domain = $derived(merchant ? domainOf(merchant.record.url, LOCAL) : null);
	const pending = $derived(
		merchant && merchant.record.pendingOwner.toLowerCase() !== ZERO_ADDRESS
			? merchant.record.pendingOwner
			: ''
	);
	const checkoutLink = (itemKey: string) =>
		// This network's own checkout page: https://sub3.dev/checkout, https://sub3.dev/sandbox/checkout.
		`${origin}${resolve('/checkout')}?${new URLSearchParams({ product: productRef, item: itemKey })}`;
	// The sandbox's dashboard, in this language (?lang=, as on this site).
	const sandboxDashboard = $derived(
		`${SANDBOX_SITE}/dashboard${locale() === 'en' ? '' : `?lang=${locale()}`}`
	);
</script>

<svelte:head><title>{t('dashboard.pageTitle')}</title></svelte:head>

<main class="page stack">
	<header class="top">
		<a href={localHref('/')} class="home" aria-label={t('dashboard.homeLabel')}
			><Logo size={24} /></a
		>
		<div class="network"><EnvironmentSwitch /></div>
		{#if link}
			<div class="row account">
				{#if link.kind === 'local'}<span class="pill">{t('dashboard.localWalletPill')}</span>{/if}
				<span class="pill mono">{shortAddress(me)}</span>
				{#if LOCAL_ANVIL && import.meta.env.DEV && link.kind !== 'local'}<button
						class="ghost small"
						onclick={useLocalWallet}
						disabled={!!busy}>{t('dashboard.useLocalWallet')}</button
					>{/if}
				<button class="ghost small" onclick={disconnect}>{t('dashboard.disconnect')}</button>
			</div>
		{/if}
	</header>

	{#if netLoading}
		<p class="notice" role="status">{t('dashboard.networkLoading')}</p>
	{:else if netError}
		<div class="card stack" role="alert">
			<p class="error">{netError}</p>
			<p class="small muted">{t('dashboard.apiEndpoint', { url: API })}</p>
			<button onclick={retryNetwork}>{t('dashboard.retry')}</button>
		</div>
	{:else if globals && net}
		<p class="small muted globals">
			{t('dashboard.globalsLine', {
				network: net.name,
				merchants: t('dashboard.globalsMerchants', {
					count: globals.merchants,
					merchants: number(globals.merchants)
				}),
				products: t('dashboard.globalsProducts', {
					count: globals.products,
					products: number(globals.products)
				}),
				paid: money(globals.totals.revenue, dec)
			})}
		</p>
	{/if}

	{#if !link}
		<div class="connect">
			<h1>{t('dashboard.connectTitle')}</h1>
			<p class="muted">{t('dashboard.connectIntro')}</p>
			{#if ENVIRONMENT === 'production'}
				<p class="small muted">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
					{@html rich('dashboard.connectSandbox', { url: sandboxDashboard })}
				</p>
			{/if}
			<div class="card raised">
				{#if origin}<ConnectWallet {origin} purpose="manage your merchant" onlinked={linked} />{/if}
			</div>
		</div>
	{:else if view === 'merchants'}
		<div class="row between">
			<h2>{t('dashboard.merchantsTitle')}</h2>
			<button class="primary" onclick={startRegister} disabled={!net}
				>{t('dashboard.registerButton')}</button
			>
		</div>
		{#if merchants.length === 0}
			<div class="card empty">
				<h3>{t('dashboard.noMerchantTitle')}</h3>
				<p class="muted">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
					{@html rich('dashboard.noMerchantText', { fee: registrationFee })}
				</p>
				<button class="primary" onclick={startRegister} disabled={!net}
					>{t('dashboard.registerButton')}</button
				>
			</div>
		{/if}
		<div class="grid">
			{#each merchants as m (m.merchantId)}
				<button class="card tile" onclick={() => openMerchant(m)}>
					<strong>@{m.record.handle}</strong>
					<span class="small" class:good={!!m.verified} class:muted={!m.verified}
						>{m.verified
							? `${m.verified.domain} ✓`
							: m.record.url
								? t('dashboard.tileDomainNotVerified')
								: t('dashboard.tileNoWebsite')}</span
					>
					<div class="row small muted">
						<span>{t('dashboard.tileEarned', { amount: earned(m.stats) })}</span>
						<span
							>{t('dashboard.tilePayments', {
								count: m.stats.payments,
								payments: number(m.stats.payments)
							})}</span
						>
						<span
							>{t('dashboard.tileCustomers', {
								count: m.stats.customers,
								customers: number(m.stats.customers)
							})}</span
						>
					</div>
				</button>
			{/each}
		</div>
		<div class="card stack accept">
			<h3>{t('dashboard.acceptTitle')}</h3>
			<p class="small muted">{t('dashboard.acceptText')}</p>
			<div class="row">
				<input
					class="grow"
					bind:value={acceptHandle}
					placeholder={t('dashboard.acceptPlaceholder')}
				/>
				<button onclick={accept} disabled={!!busy || !acceptHandle.trim()}
					>{t('dashboard.acceptButton')}</button
				>
			</div>
		</div>
	{:else if view === 'register' && net}
		<button class="back" onclick={() => (view = 'merchants')}
			>{t('dashboard.backToMerchants')}</button
		>
		<div class="card stack register">
			<h2>{t('dashboard.registerTitle')}</h2>
			<div>
				<label for="handle">{t('dashboard.handleLabel')}</label>
				<div class="prefixed">
					<span>@</span><input
						id="handle"
						bind:value={reg.handle}
						placeholder="acme"
						maxlength="32"
						autocomplete="off"
						oninput={() => (reg.handle = reg.handle.toLowerCase())}
					/>
				</div>
				<p class="small muted">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
					{@html rich('dashboard.handleHelp', { product: `${reg.handle || 'acme'}/app` })}
				</p>
			</div>
			<div>
				<label for="url">{t('dashboard.websiteOptionalLabel')}</label>
				<input id="url" bind:value={reg.url} placeholder="https://acme.com" />
				<p class="small muted">{t('dashboard.websiteHelp')}</p>
			</div>
			<div>
				<label for="payto">{t('dashboard.payToLabel')}</label>
				<input id="payto" class="mono" bind:value={reg.payTo} />
				<p class="small muted">{t('dashboard.payToHelp')}</p>
			</div>
			<div class="fee row between">
				<span>{t('dashboard.registrationFeeLabel')}</span>
				<strong
					>{t('dashboard.registrationFeeAmount', {
						fee: fee === undefined ? '…' : tokenAmount(fee, dec),
						symbol: net.symbol
					})}</strong
				>
			</div>
			{#if balance !== undefined}
				<p
					class="small"
					class:warn={fee !== undefined && balance < fee}
					class:muted={fee === undefined || balance >= fee}
				>
					{t(
						fee !== undefined && balance < fee
							? 'dashboard.balanceLineShort'
							: 'dashboard.balanceLine',
						{ balance: tokens(balance), symbol: net.symbol }
					)}
				</p>
			{/if}
			{#if regAttempted && regIssues.length}
				<ul class="issues" role="alert">
					{#each regIssues as issue (issue)}<li>{issue}</li>{/each}
				</ul>
			{/if}
			<button class="primary" onclick={register} disabled={!!busy}
				>{fee === undefined
					? t('dashboard.payAndRegisterNoFee')
					: t('dashboard.payAndRegister', { fee: money(fee, dec) })}</button
			>
		</div>
	{:else if view === 'merchant' && merchant}
		<button class="back" onclick={() => (view = 'merchants')}
			>{t('dashboard.backToMerchants')}</button
		>
		<div class="card stack">
			<div class="row between">
				<h2>@{handle}</h2>
				<span class="small muted"
					>{t('dashboard.merchantSince', { date: date(merchant.record.registeredAt) })}</span
				>
			</div>
			<div class="row stats">
				<div>
					<div class="big">{earned(merchant.stats)}</div>
					<div class="muted small">{t('dashboard.statEarned')}</div>
				</div>
				<div>
					<div class="big">{money(merchant.stats.revenue, dec)}</div>
					<div class="muted small">{t('dashboard.statPaidByCustomers')}</div>
				</div>
				<div>
					<div class="big">{number(merchant.stats.payments)}</div>
					<div class="muted small">{t('dashboard.statPayments')}</div>
				</div>
				<div>
					<div class="big">{number(merchant.stats.customers)}</div>
					<div class="muted small">{t('dashboard.statCustomers')}</div>
				</div>
			</div>
		</div>

		<div class="card stack">
			<div class="row between">
				<h3>{t('dashboard.productsTitle')}</h3>
				<button class="primary" onclick={startProduct} disabled={!isOwner || !!busy}
					>{t('dashboard.newProductButton')}</button
				>
			</div>
			{#if products.length === 0}<p class="muted">{t('dashboard.noProducts')}</p>{/if}
			<div class="grid">
				{#each products as p (p.productId)}
					<button class="card tile product" onclick={() => openProduct(p)}>
						<strong>{p.record.name || p.record.key}</strong>
						<code class="small">{handle}/{p.record.key}</code>
						<div class="row small muted">
							<span>{t('dashboard.tileEarned', { amount: earned(p.stats) })}</span>
							<span
								>{t('dashboard.tilePayments', {
									count: p.stats.payments,
									payments: number(p.stats.payments)
								})}</span
							>
							<span
								>{t('dashboard.tileCustomers', {
									count: p.stats.customers,
									customers: number(p.stats.customers)
								})}</span
							>
						</div>
					</button>
				{/each}
			</div>
		</div>

		<div class="card stack">
			<h3>{t('dashboard.domainTitle')}</h3>
			{#if merchant.verified}
				<p class="good">
					<img class="vlogo" src={merchant.verified.logo} alt="" width="20" height="20" />
					{t('dashboard.domainVerified', { domain: merchant.verified.domain })}
				</p>
			{:else}
				<p class="small">
					{t(
						merchant.verified === null
							? 'dashboard.domainNotVerified'
							: 'dashboard.domainStatusUnavailable'
					)}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
					{@html rich('dashboard.domainUnverifiedNote', { handle })}
				</p>
				<ol class="small steps">
					<li>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
						{@html domain
							? rich('dashboard.domainStepWebsiteNow', { domain })
							: rich('dashboard.domainStepWebsite')}
					</li>
					<li>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
						{@html rich('dashboard.domainStepPublish', {
							url: `https://${domain ?? t('dashboard.domainPlaceholderHost')}/.well-known/sub3.json`
						})}
						<pre class="code">{wellKnown(handle)}</pre>
					</li>
					<li>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
						{@html rich('dashboard.domainStepLogo')}
					</li>
					<li>{t('dashboard.domainStepCheck')}</li>
				</ol>
				<button class="small" onclick={() => copy(wellKnown(handle), 'json')}
					>{copied === 'json' ? t('dashboard.copied') : t('dashboard.copyWellKnown')}</button
				>
			{/if}
		</div>

		<div class="card stack">
			<h3>{t('dashboard.settingsTitle')}</h3>
			<div>
				<label for="set-payto">{t('dashboard.settingsPayToLabel')}</label>
				<input id="set-payto" class="mono" bind:value={settings.payTo} disabled={!isOwner} />
			</div>
			<div>
				<label for="set-url">{t('dashboard.settingsWebsiteLabel')}</label>
				<input
					id="set-url"
					bind:value={settings.url}
					placeholder="https://acme.com"
					disabled={!isOwner}
				/>
			</div>
			<button
				onclick={saveSettings}
				disabled={!isOwner ||
					!!busy ||
					(settings.payTo.toLowerCase() === merchant.record.payTo.toLowerCase() &&
						settings.url.trim() === merchant.record.url)}>{t('dashboard.saveSettings')}</button
			>
		</div>

		<div class="card stack">
			<h3>{t('dashboard.transferTitle')}</h3>
			<p class="small muted">{t('dashboard.transferText', { handle })}</p>
			{#if pending}
				{@const [before, after] = around('dashboard.transferWaiting')}
				<p class="notice small">
					{before}<span class="mono">{shortAddress(pending)}</span>{after}
				</p>
				<button onclick={() => startTransfer(ZERO_ADDRESS)} disabled={!isOwner || !!busy}
					>{t('dashboard.cancelTransfer')}</button
				>
			{:else}
				<div class="row">
					<input
						class="mono grow"
						bind:value={newOwner}
						placeholder={t('dashboard.newOwnerPlaceholder')}
					/>
					<button onclick={() => startTransfer(newOwner)} disabled={!isOwner || !!busy || !newOwner}
						>{t('dashboard.startTransfer')}</button
					>
				</div>
			{/if}
		</div>
	{:else if view === 'new-product' && merchant}
		<button class="back" onclick={() => (view = 'merchant')}>← @{handle}</button>
		<div class="card stack">
			<h2>{t('dashboard.newProductTitle')}</h2>
			<div class="two">
				<div>
					<label for="product-name">{t('dashboard.productNameLabel')}</label>
					<input
						id="product-name"
						bind:value={productForm.name}
						placeholder={t('dashboard.productNamePlaceholder')}
						maxlength="64"
					/>
				</div>
				<div>
					<label for="product-key">{t('dashboard.productKeyLabel')}</label>
					<input
						id="product-key"
						class="mono"
						bind:value={productForm.key}
						placeholder={slugKey(productForm.name) || 'app'}
						maxlength="32"
					/>
				</div>
			</div>
			<p class="small muted">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
				{@html rich('dashboard.productRefNote', {
					ref: `${handle}/${productKey(productForm) || '…'}`
				})}
			</p>
		</div>
		<div class="card stack">
			<div class="row between">
				<h3>{t('dashboard.itemsTitle')}</h3>
				<button
					onclick={() =>
						(editor = {
							draft: newItem(
								'tier',
								Math.max(
									0,
									...productForm.items.map((d) => (d.kind === 'tier' ? Number(d.level) : 0))
								) + 1
							),
							creating: true,
							target: 'draft'
						})}
					disabled={productForm.items.length >= 32}>{t('dashboard.addDraftItem')}</button
				>
			</div>
			<p class="small muted">{t('dashboard.itemsHelp')}</p>
			{#if productForm.items.length === 0}<p class="muted">{t('dashboard.noItems')}</p>{/if}
			<div class="table-wrap">
				<table>
					<tbody>
						{#each productForm.items as d, i (i)}
							{@const input = itemInput(d, dec)}
							<tr>
								<td><strong>{d.name}</strong></td>
								<td><code>{draftKey(d)}</code></td>
								<td>{kindText(d.kind, d.level)}</td>
								<td>{terms(input)}</td>
								<td class="row actions">
									<button
										class="small"
										onclick={() =>
											(editor = { draft: d, creating: true, target: 'draft', index: i })}
										>{t('dashboard.editItem')}</button
									>
									<button class="small" onclick={() => productForm.items.splice(i, 1)}
										>{t('dashboard.removeItem')}</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
		{#if productAttempted && formIssues.length}
			<ul class="issues" role="alert">
				{#each formIssues as issue (issue)}<li>{issue}</li>{/each}
			</ul>
		{/if}
		<div class="row">
			<button class="primary" onclick={createProduct} disabled={!!busy}
				>{t('dashboard.createProduct')}</button
			>
			<button class="ghost" onclick={() => (view = 'merchant')} disabled={!!busy}
				>{t('dashboard.cancelProduct')}</button
			>
		</div>
	{:else if view === 'product' && detail && merchant}
		<button class="back" onclick={() => (view = 'merchant')}>← @{handle}</button>
		<div class="card stack">
			<h2>{detail.record.name || detail.record.key}</h2>
			<div class="small">
				<code class="ref">{productRef}</code>
				<span class="muted">{t('dashboard.productIdLabel')}</span>
				<code class="break">{detail.productId}</code>
				<button class="linklike" onclick={() => copy(detail!.productId, 'id')}
					>{copied === 'id' ? t('dashboard.copiedId') : t('dashboard.copyId')}</button
				>
			</div>
			<div class="row stats">
				<div>
					<div class="big">{earned(detail.stats)}</div>
					<div class="muted small">{t('dashboard.statEarned')}</div>
				</div>
				<div>
					<div class="big">{money(detail.stats.revenue, dec)}</div>
					<div class="muted small">{t('dashboard.statPaidByCustomers')}</div>
				</div>
				<div>
					<div class="big">{number(detail.stats.payments)}</div>
					<div class="muted small">{t('dashboard.statPayments')}</div>
				</div>
				<div>
					<div class="big">{number(detail.stats.customers)}</div>
					<div class="muted small">{t('dashboard.statCustomers')}</div>
				</div>
			</div>
		</div>

		<div class="card stack">
			<h3>{t('dashboard.agentTitle')}</h3>
			<pre class="prompt">{prompt}</pre>
			<button onclick={() => copy(prompt, 'prompt')}
				>{copied === 'prompt' ? t('dashboard.copied') : t('dashboard.copyPrompt')}</button
			>
		</div>

		<div class="card stack">
			<div class="row between">
				<h3>{t('dashboard.itemsTitle')}</h3>
				<button
					onclick={() =>
						(editor = {
							draft: newItem(
								'tier',
								Math.max(
									0,
									...detail!.items.map((i) => (KIND_NAME[i.kind] === 'tier' ? i.level : 0))
								) + 1
							),
							creating: true,
							target: 'chain'
						})}
					disabled={!isOwner || !!busy || detail.items.length >= 32}
					>{t('dashboard.addItem')}</button
				>
			</div>
			<div class="table-wrap">
				<table>
					<thead
						><tr
							><th>{t('dashboard.colItem')}</th><th>{t('dashboard.colKey')}</th><th
								>{t('dashboard.colKind')}</th
							><th>{t('dashboard.colPrice')}</th><th>{t('dashboard.colSales')}</th><th
								>{t('dashboard.colOnSale')}</th
							><th></th></tr
						></thead
					>
					<tbody>
						{#each detail.items as item (item.itemId)}
							<tr>
								<td>{item.name}</td>
								<td><code>{item.key}</code></td>
								<td>{kindText(KIND_NAME[item.kind], item.level)}</td>
								<td>{terms(item)}</td>
								<td
									>{t('dashboard.itemSales', {
										count: item.stats.customers,
										payments: number(item.stats.payments),
										revenue: money(item.stats.revenue, dec),
										customers: number(item.stats.customers)
									})}</td
								>
								<td>{item.active ? t('dashboard.onSaleYes') : t('dashboard.onSaleNo')}</td>
								<td class="row actions">
									<button
										class="small"
										onclick={() =>
											(editor = {
												draft: draftFromItem(item, dec),
												creating: false,
												target: 'chain'
											})}
										disabled={!isOwner || !!busy}>{t('dashboard.editItem')}</button
									>
									<button
										class="small"
										onclick={() => toggleItem(item)}
										disabled={!isOwner || !!busy}
										>{item.active ? t('dashboard.stopSelling') : t('dashboard.sell')}</button
									>
									<button class="small" onclick={() => copy(checkoutLink(item.key), item.key)}
										>{copied === item.key
											? t('dashboard.copied')
											: t('dashboard.checkoutLink')}</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="small muted">{t('dashboard.itemsFootnote')}</p>
		</div>

		<div class="card stack">
			<h3>{t('dashboard.nameTitle')}</h3>
			<div class="row">
				<input class="grow" bind:value={rename} maxlength="64" disabled={!isOwner} />
				<button
					onclick={renameProduct}
					disabled={!isOwner || !!busy || !rename.trim() || rename.trim() === detail.record.name}
					>{t('dashboard.rename')}</button
				>
			</div>
		</div>

		<div class="card stack">
			<h3>{t('dashboard.paymentsTitle')}</h3>
			{#if receipts.length === 0}<p class="muted">{t('dashboard.noPayments')}</p>{/if}
			{#if receipts.length}
				<div class="table-wrap">
					<table class="small">
						<thead
							><tr
								><th>{t('dashboard.colWhen')}</th><th>{t('dashboard.colPaymentItem')}</th><th
									>{t('dashboard.colType')}</th
								><th>{t('dashboard.colFor')}</th><th>{t('dashboard.colPaid')}</th><th
									>{t('dashboard.colYouGot')}</th
								></tr
							></thead
						>
						<tbody>
							{#each receipts as r (r.payer + r.orderId)}
								{@const it = detail.items.find((i) => i.itemId === r.order.itemId)}
								{@const kind = KIND_NAME[r.order.kind]}
								<tr>
									<td>{date(r.order.paidAt, PAID_AT)}</td>
									<td
										>{kind === 'tier'
											? t('dashboard.paymentItemTier', {
													item: it?.name ?? '—',
													units: number(r.order.units)
												})
											: kind === 'pack'
												? t('dashboard.paymentItemPack', {
														item: it?.name ?? '—',
														units: number(r.order.units)
													})
												: (it?.name ?? '—')}</td
									>
									<td>{paymentType(kind, r.order.action)}</td>
									<td class="mono">{shortAddress(r.order.beneficiary)}</td>
									<td>{money(r.order.amount, dec)}</td>
									<td>{money(quote('pack', r.order.amount, 1, dec).net, dec)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</div>
	{/if}

	{#if editor}
		<ItemEditor
			item={editor.draft}
			decimals={dec}
			creating={editor.creating}
			takenKeys={editor.target === 'chain'
				? (detail?.items.map((i) => i.key) ?? [])
				: productForm.items
						.filter((_, i) => editor?.target !== 'draft' || i !== editor.index)
						.map(draftKey)}
			onclose={() => (editor = undefined)}
			onsave={saveItem}
		/>
	{/if}

	{#if origin}<PhoneStatus {link} {origin} onrelink={(l) => (link = l)} />{/if}

	{#if busy}<p class="notice" role="status">{busy}</p>{/if}
	{#if error}<p class="error" role="alert">{error}</p>{/if}
</main>

<style>
	.top {
		display: flex;
		align-items: center;
		gap: 16px;
		min-height: 72px;
	}
	.home {
		color: var(--text);
		display: inline-flex;
		flex: none;
	}
	.account {
		gap: 6px;
		margin-left: auto;
		flex-wrap: nowrap;
	}
	/* Phones: the logo and the wallet on the first line, the network switch across the second. */
	@media (max-width: 600px) {
		.top {
			flex-wrap: wrap;
			row-gap: 12px;
			min-height: 0;
			padding: 14px 0 8px;
		}
		.network {
			order: 3;
			flex: 1 0 100%;
		}
		.network :global(.switch) {
			display: flex;
		}
		.network :global(.switch a) {
			flex: 1;
			text-align: center;
			padding: 6px 12px;
		}
	}
	.globals {
		margin: 0;
	}
	.connect {
		max-width: 460px;
		margin: 48px auto;
	}
	.connect h1 {
		font-size: 2rem;
	}
	.empty {
		text-align: center;
		padding: 40px 24px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 12px;
	}
	.tile {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		text-align: left;
		background: var(--surface);
		height: auto;
	}
	.back {
		align-self: flex-start;
	}
	.register {
		max-width: 560px;
	}
	.prefixed {
		display: flex;
		align-items: center;
		border: 1px solid var(--line-strong);
		border-radius: 10px;
		background: var(--surface);
		padding-left: 12px;
	}
	.prefixed:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: -1px;
	}
	.prefixed span {
		color: var(--muted);
	}
	.prefixed input {
		border: none;
		outline: none;
		padding-left: 4px;
	}
	.fee {
		background: var(--surface-2);
		border-radius: 10px;
		padding: 12px;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.issues {
		color: var(--bad);
		padding-left: 18px;
		font-size: 0.85rem;
		line-height: 1.6;
	}
	.steps {
		padding-left: 18px;
		line-height: 1.7;
		margin: 0;
	}
	.code,
	.prompt {
		white-space: pre-wrap;
		background: var(--surface-2);
		padding: 10px 12px;
		border-radius: 8px;
		font-family: var(--mono);
		font-size: 0.85em;
		margin: 6px 0;
	}
	.vlogo {
		vertical-align: middle;
		border-radius: 4px;
	}
	.actions {
		gap: 6px;
		flex-wrap: nowrap;
	}
	.actions button {
		height: 30px;
		padding: 0 10px;
		white-space: nowrap;
	}
	.stats > div {
		flex: 1 1 120px;
	}
	.big {
		font-size: 1.5em;
		font-weight: 700;
	}
	.ref {
		font-weight: 600;
	}
	.break {
		word-break: break-all;
	}
	.grow {
		flex: 1;
	}
	.linklike {
		background: none;
		border: none;
		padding: 0 4px;
		height: auto;
		color: var(--accent);
		text-decoration: underline;
		font-size: inherit;
	}
	@media (max-width: 560px) {
		.two {
			grid-template-columns: 1fr;
		}
	}
</style>
