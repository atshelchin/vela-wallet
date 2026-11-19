<script lang="ts">
	// sub3.dev/dashboard: merchants register a handle, create products and their items, and see what they earn.
	// Everything shown is read from the contract; every change is a transaction from the owner's wallet.
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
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
		date,
		isAddress,
		KIND_NAME,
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
		promptFor,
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
			netError = `Could not load the payment network: ${friendly(e)}`;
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

	const STEP_TEXT: Record<Step, string> = {
		switching: 'Switching your wallet’s network…',
		approving: 'Approve the $20 registration fee in your wallet…',
		paying: 'Confirm the registration in your wallet…',
		confirming: 'Waiting for the network to confirm…'
	};

	/** Runs one change from the wallet, showing `label` while it waits, then reloads. */
	async function run(label: string, action: () => Promise<unknown>): Promise<boolean> {
		error = '';
		busy = link?.kind === 'local' ? `${label}…` : `${label}: confirm in your wallet…`;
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
				? `Not enough ${net!.symbol}: the fee is $${usd(f, dec)}, your balance $${usd(balance, dec)}.`
				: undefined;
		if (fee !== undefined && short(fee)) return void (error = short(fee)!);
		wallet();
		fee ??= await merchantFee(net).catch(() => undefined);
		if (fee === undefined) {
			link.close?.();
			return void (error = 'Could not read the registration fee. Try again.');
		}
		if (short(fee)) {
			link.close?.();
			return void (error = short(fee)!);
		}
		const amount = fee;
		const n = net;
		const wanted = reg.handle;
		try {
			if (await findMerchant(n, wanted)) return void (error = `@${wanted} is already registered.`);
		} catch (e) {
			return void (error = friendly(e));
		}
		const ok = await run(`Registering @${wanted}`, () =>
			approveAndSend(
				link!,
				n,
				amount,
				registerMerchantData(wanted, reg.url.trim(), reg.payTo as Address),
				(s) => (busy = STEP_TEXT[s])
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
		await run('Saving merchant settings', () =>
			tx(setMerchantData(merchant!.merchantId, settings.payTo as Address, settings.url.trim()))
		);
	}

	async function startTransfer(to: string) {
		if (!merchant) return;
		if (!isAddress(to)) return void (error = 'Enter the new owner’s address.');
		wallet();
		await run(to === ZERO_ADDRESS ? 'Cancelling the transfer' : 'Starting the transfer', () =>
			tx(transferMerchantData(merchant!.merchantId, to as Address))
		);
		newOwner = '';
	}

	async function accept() {
		if (!net) return;
		const wanted = acceptHandle.trim().toLowerCase().replace(/^@/, '');
		if (!wanted) return;
		wallet();
		const record = await findMerchant(net, wanted).catch(() => null);
		if (!record) return void (error = `@${wanted} is not registered.`);
		if (record.pendingOwner.toLowerCase() !== me.toLowerCase())
			return void (error = `@${wanted} has no pending transfer to this wallet.`);
		if (await run(`Accepting @${wanted}`, () => tx(acceptMerchantData(merchantIdOf(wanted)))))
			acceptHandle = '';
	}

	function startProduct() {
		productForm = {
			key: '',
			name: '',
			items: [{ ...newItem('tier', 1), name: 'Pro', price: '5.00' }]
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
		const ok = await run(`Creating ${handle}/${key}`, () =>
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
		await run('Renaming the product', () => tx(setProductData(detail!.productId, rename.trim())));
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
		await run(target.creating ? `Adding ${draft.name}` : `Saving ${draft.name}`, () =>
			tx(setItemData(detail!.productId, itemInput(draft, dec)))
		);
	}

	async function toggleItem(item: ItemSummary) {
		if (!detail) return;
		wallet();
		const draft = { ...draftFromItem(item, dec), active: !item.active };
		await run(item.active ? `Stopping sales of ${item.name}` : `Selling ${item.name}`, () =>
			tx(setItemData(detail!.productId, itemInput(draft, dec)))
		);
	}

	async function copy(text: string, what: string) {
		await navigator.clipboard.writeText(text);
		copied = what;
		setTimeout(() => (copied = ''), 1500);
	}

	const earned = (s: StatsRecord) => usd(s.revenue - s.fees, dec);

	function terms(i: { kind: number; price: bigint; credits: bigint; level: number }): string {
		const kind = KIND_NAME[i.kind];
		if (kind === 'tier') return `$${usd(i.price, dec)}/mo · $${usd(i.price * 10n, dec)}/yr`;
		if (kind === 'lifetime') return `$${usd(i.price, dec)} once`;
		return `$${usd(i.price, dec)} · ${i.credits} credits`;
	}

	const productRef = $derived(detail ? `${handle}/${detail.record.key}` : '');
	const prompt = $derived(productRef ? promptFor(productRef) : '');
	const domain = $derived(merchant ? domainOf(merchant.record.url, LOCAL) : null);
	const pending = $derived(
		merchant && merchant.record.pendingOwner.toLowerCase() !== ZERO_ADDRESS
			? merchant.record.pendingOwner
			: ''
	);
	const checkoutLink = (itemKey: string) =>
		// This network's own checkout page: https://sub3.dev/checkout, https://sub3.dev/sandbox/checkout.
		`${origin}${resolve('/checkout')}?${new URLSearchParams({ product: productRef, item: itemKey })}`;
</script>

<svelte:head><title>Dashboard · sub3</title></svelte:head>

<main class="page stack">
	<header class="top">
		<a href={resolve('/')} class="home" aria-label="sub3 home"><Logo size={24} /></a>
		<div class="network"><EnvironmentSwitch /></div>
		{#if link}
			<div class="row account">
				{#if link.kind === 'local'}<span class="pill">Local test wallet</span>{/if}
				<span class="pill mono">{shortAddress(me)}</span>
				{#if LOCAL_ANVIL && import.meta.env.DEV && link.kind !== 'local'}<button
						class="ghost small"
						onclick={useLocalWallet}
						disabled={!!busy}>Use local test wallet</button
					>{/if}
				<button class="ghost small" onclick={disconnect}>Disconnect</button>
			</div>
		{/if}
	</header>

	{#if netLoading}
		<p class="notice" role="status">Loading the payment network…</p>
	{:else if netError}
		<div class="card stack" role="alert">
			<p class="error">{netError}</p>
			<p class="small muted">API: {API}</p>
			<button onclick={retryNetwork}>Retry</button>
		</div>
	{:else if globals && net}
		<p class="small muted globals">
			{net.name} · {globals.merchants}
			{globals.merchants === 1 ? 'merchant' : 'merchants'} · {globals.products}
			{globals.products === 1 ? 'product' : 'products'} · ${usd(globals.totals.revenue, dec)} paid through
			sub3
		</p>
	{/if}

	{#if !link}
		<div class="connect">
			<h1>Dashboard</h1>
			<p class="muted">
				Connect the wallet that owns your merchant, or the one to register it with.
			</p>
			{#if ENVIRONMENT === 'production'}
				<p class="small muted">
					New to sub3? Try everything first on the
					<a href="{SANDBOX_SITE}/dashboard" rel="external">sandbox</a>, with free test USDC. This
					is Arc Mainnet: registering and paying use real USDC.
				</p>
			{/if}
			<div class="card raised">
				{#if origin}<ConnectWallet {origin} purpose="manage your merchant" onlinked={linked} />{/if}
			</div>
		</div>
	{:else if view === 'merchants'}
		<div class="row between">
			<h2>Merchants</h2>
			<button class="primary" onclick={startRegister} disabled={!net}>Register a merchant</button>
		</div>
		{#if merchants.length === 0}
			<div class="card empty">
				<h3>No merchant yet</h3>
				<p class="muted">
					A merchant is your permanent handle, such as <code>@acme</code>. Your products live under
					it: <code>acme/app</code>. Registration costs $20 once.
				</p>
				<button class="primary" onclick={startRegister} disabled={!net}>Register a merchant</button>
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
								? 'domain not verified'
								: 'no website'}</span
					>
					<div class="row small muted">
						<span>${earned(m.stats)} earned</span>
						<span>{m.stats.payments} payments</span>
						<span>{m.stats.customers} customers</span>
					</div>
				</button>
			{/each}
		</div>
		<div class="card stack accept">
			<h3>Accept a transfer</h3>
			<p class="small muted">If someone is moving a merchant to this wallet, accept it here.</p>
			<div class="row">
				<input class="grow" bind:value={acceptHandle} placeholder="handle, e.g. acme" />
				<button onclick={accept} disabled={!!busy || !acceptHandle.trim()}>Accept</button>
			</div>
		</div>
	{:else if view === 'register' && net}
		<button class="back" onclick={() => (view = 'merchants')}>← Merchants</button>
		<div class="card stack register">
			<h2>Register a merchant</h2>
			<div>
				<label for="handle">Handle</label>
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
					3–32 lowercase letters, digits or hyphens. <strong>Permanent</strong>: it can never be
					changed. Products are named after it, e.g. <code>{reg.handle || 'acme'}/app</code>.
				</p>
			</div>
			<div>
				<label for="url">Website (optional)</label>
				<input id="url" bind:value={reg.url} placeholder="https://acme.com" />
				<p class="small muted">
					Its domain can be verified to show your logo and a ✓ at checkout. You can change it later.
				</p>
			</div>
			<div>
				<label for="payto">Payout address</label>
				<input id="payto" class="mono" bind:value={reg.payTo} />
				<p class="small muted">
					Every payment for your products goes here. You can change it later.
				</p>
			</div>
			<div class="fee row between">
				<span>Registration fee (one-time, to sub3)</span>
				<strong>{fee === undefined ? '…' : `$${usd(fee, dec)}`} {net.symbol}</strong>
			</div>
			{#if balance !== undefined}
				<p
					class="small"
					class:warn={fee !== undefined && balance < fee}
					class:muted={fee === undefined || balance >= fee}
				>
					Your balance: {usd(balance, dec)}
					{net.symbol}{fee !== undefined && balance < fee ? ' — not enough for the fee.' : ''}
				</p>
			{/if}
			{#if regAttempted && regIssues.length}
				<ul class="issues" role="alert">
					{#each regIssues as issue (issue)}<li>{issue}</li>{/each}
				</ul>
			{/if}
			<button class="primary" onclick={register} disabled={!!busy}
				>Pay {fee === undefined ? '' : `$${usd(fee, dec)} `}and register</button
			>
		</div>
	{:else if view === 'merchant' && merchant}
		<button class="back" onclick={() => (view = 'merchants')}>← Merchants</button>
		<div class="card stack">
			<div class="row between">
				<h2>@{handle}</h2>
				<span class="small muted">since {date(merchant.record.registeredAt)}</span>
			</div>
			<div class="row stats">
				<div>
					<div class="big">${earned(merchant.stats)}</div>
					<div class="muted small">earned</div>
				</div>
				<div>
					<div class="big">${usd(merchant.stats.revenue, dec)}</div>
					<div class="muted small">paid by customers</div>
				</div>
				<div>
					<div class="big">{merchant.stats.payments}</div>
					<div class="muted small">payments</div>
				</div>
				<div>
					<div class="big">{merchant.stats.customers}</div>
					<div class="muted small">customers</div>
				</div>
			</div>
		</div>

		<div class="card stack">
			<div class="row between">
				<h3>Products</h3>
				<button class="primary" onclick={startProduct} disabled={!isOwner || !!busy}
					>New product</button
				>
			</div>
			{#if products.length === 0}<p class="muted">No products yet.</p>{/if}
			<div class="grid">
				{#each products as p (p.productId)}
					<button class="card tile product" onclick={() => openProduct(p)}>
						<strong>{p.record.name || p.record.key}</strong>
						<code class="small">{handle}/{p.record.key}</code>
						<div class="row small muted">
							<span>${earned(p.stats)} earned</span>
							<span>{p.stats.payments} payments</span>
							<span>{p.stats.customers} customers</span>
						</div>
					</button>
				{/each}
			</div>
		</div>

		<div class="card stack">
			<h3>Domain verification</h3>
			{#if merchant.verified}
				<p class="good">
					<img class="vlogo" src={merchant.verified.logo} alt="" width="20" height="20" />
					{merchant.verified.domain} ✓ verified. Checkout shows your logo and domain.
				</p>
			{:else}
				<p class="small">
					{merchant.verified === null ? 'Not verified.' : 'Verification status unavailable.'}
					Checkout shows <code>@{handle}</code> with “domain not verified” until you verify.
				</p>
				<ol class="small steps">
					<li>
						Set your website below to an <code>https://</code> address{domain
							? ` (now ${domain})`
							: ''}.
					</li>
					<li>
						Publish <code>https://{domain ?? 'your-domain'}/.well-known/sub3.json</code>:
						<pre class="code">{wellKnown(handle)}</pre>
					</li>
					<li>
						<code>logo</code> is a path on the same host, or an <code>https</code> URL: a png, jpeg, webp
						or svg image of at most 256 KB.
					</li>
					<li>sub3 checks it within 10 minutes. Subdomains of the domain are covered too.</li>
				</ol>
				<button class="small" onclick={() => copy(wellKnown(handle), 'json')}
					>{copied === 'json' ? 'Copied' : 'Copy sub3.json'}</button
				>
			{/if}
		</div>

		<div class="card stack">
			<h3>Settings</h3>
			<div>
				<label for="set-payto">Payout address</label>
				<input id="set-payto" class="mono" bind:value={settings.payTo} disabled={!isOwner} />
			</div>
			<div>
				<label for="set-url">Website</label>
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
						settings.url.trim() === merchant.record.url)}>Save settings</button
			>
		</div>

		<div class="card stack">
			<h3>Transfer ownership</h3>
			<p class="small muted">
				Moves @{handle} and all its products to another wallet. The new owner must accept it in their
				dashboard.
			</p>
			{#if pending}
				<p class="notice small">
					Waiting for <span class="mono">{shortAddress(pending)}</span> to accept.
				</p>
				<button onclick={() => startTransfer(ZERO_ADDRESS)} disabled={!isOwner || !!busy}
					>Cancel transfer</button
				>
			{:else}
				<div class="row">
					<input class="mono grow" bind:value={newOwner} placeholder="New owner 0x…" />
					<button onclick={() => startTransfer(newOwner)} disabled={!isOwner || !!busy || !newOwner}
						>Start transfer</button
					>
				</div>
			{/if}
		</div>
	{:else if view === 'new-product' && merchant}
		<button class="back" onclick={() => (view = 'merchant')}>← @{handle}</button>
		<div class="card stack">
			<h2>New product</h2>
			<div class="two">
				<div>
					<label for="product-name">Name</label>
					<input
						id="product-name"
						bind:value={productForm.name}
						placeholder="My App"
						maxlength="64"
					/>
				</div>
				<div>
					<label for="product-key">Key</label>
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
				Permanent reference: <code>{handle}/{productKey(productForm) || '…'}</code>. The name can
				change later; the key cannot.
			</p>
		</div>
		<div class="card stack">
			<div class="row between">
				<h3>Items</h3>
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
					disabled={productForm.items.length >= 32}>+ Add item</button
				>
			</div>
			<p class="small muted">
				Tiers are monthly memberships (12 months cost 10); a higher level upgrades at once. Lifetime
				items are bought once. Credit packs can be bought again and again.
			</p>
			{#if productForm.items.length === 0}<p class="muted">
					No items yet. You can add them later too.
				</p>{/if}
			<div class="table-wrap">
				<table>
					<tbody>
						{#each productForm.items as d, i (i)}
							{@const input = itemInput(d, dec)}
							<tr>
								<td><strong>{d.name}</strong></td>
								<td><code>{draftKey(d)}</code></td>
								<td>{d.kind}{d.kind === 'tier' ? ` · level ${d.level}` : ''}</td>
								<td>{terms(input)}</td>
								<td class="row actions">
									<button
										class="small"
										onclick={() =>
											(editor = { draft: d, creating: true, target: 'draft', index: i })}
										>Edit</button
									>
									<button class="small" onclick={() => productForm.items.splice(i, 1)}
										>Remove</button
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
			<button class="primary" onclick={createProduct} disabled={!!busy}>Create product</button>
			<button class="ghost" onclick={() => (view = 'merchant')} disabled={!!busy}>Cancel</button>
		</div>
	{:else if view === 'product' && detail && merchant}
		<button class="back" onclick={() => (view = 'merchant')}>← @{handle}</button>
		<div class="card stack">
			<h2>{detail.record.name || detail.record.key}</h2>
			<div class="small">
				<code class="ref">{productRef}</code>
				<span class="muted">· id</span>
				<code class="break">{detail.productId}</code>
				<button class="linklike" onclick={() => copy(detail!.productId, 'id')}
					>{copied === 'id' ? 'copied' : 'copy'}</button
				>
			</div>
			<div class="row stats">
				<div>
					<div class="big">${earned(detail.stats)}</div>
					<div class="muted small">earned</div>
				</div>
				<div>
					<div class="big">${usd(detail.stats.revenue, dec)}</div>
					<div class="muted small">paid by customers</div>
				</div>
				<div>
					<div class="big">{detail.stats.payments}</div>
					<div class="muted small">payments</div>
				</div>
				<div>
					<div class="big">{detail.stats.customers}</div>
					<div class="muted small">customers</div>
				</div>
			</div>
		</div>

		<div class="card stack">
			<h3>Give this to your agent</h3>
			<pre class="prompt">{prompt}</pre>
			<button onclick={() => copy(prompt, 'prompt')}
				>{copied === 'prompt' ? 'Copied' : 'Copy prompt'}</button
			>
		</div>

		<div class="card stack">
			<div class="row between">
				<h3>Items</h3>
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
					disabled={!isOwner || !!busy || detail.items.length >= 32}>Add item</button
				>
			</div>
			<div class="table-wrap">
				<table>
					<thead
						><tr
							><th>Item</th><th>Key</th><th>Kind</th><th>Price</th><th>Sales</th><th>On sale</th><th
							></th></tr
						></thead
					>
					<tbody>
						{#each detail.items as item (item.itemId)}
							<tr>
								<td>{item.name}</td>
								<td><code>{item.key}</code></td>
								<td
									>{KIND_NAME[item.kind]}{KIND_NAME[item.kind] === 'tier'
										? ` · level ${item.level}`
										: ''}</td
								>
								<td>{terms(item)}</td>
								<td
									>{item.stats.payments} · ${usd(item.stats.revenue, dec)} · {item.stats.customers}
									{item.stats.customers === 1 ? 'customer' : 'customers'}</td
								>
								<td>{item.active ? 'yes' : 'no'}</td>
								<td class="row actions">
									<button
										class="small"
										onclick={() =>
											(editor = {
												draft: draftFromItem(item, dec),
												creating: false,
												target: 'chain'
											})}
										disabled={!isOwner || !!busy}>Edit</button
									>
									<button
										class="small"
										onclick={() => toggleItem(item)}
										disabled={!isOwner || !!busy}>{item.active ? 'Stop selling' : 'Sell'}</button
									>
									<button class="small" onclick={() => copy(checkoutLink(item.key), item.key)}
										>{copied === item.key ? 'Copied' : 'Checkout link'}</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="small muted">
				Items can be stopped and resumed, never deleted. Kind and key never change.
			</p>
		</div>

		<div class="card stack">
			<h3>Name</h3>
			<div class="row">
				<input class="grow" bind:value={rename} maxlength="64" disabled={!isOwner} />
				<button
					onclick={renameProduct}
					disabled={!isOwner || !!busy || !rename.trim() || rename.trim() === detail.record.name}
					>Rename</button
				>
			</div>
		</div>

		<div class="card stack">
			<h3>Latest payments</h3>
			{#if receipts.length === 0}<p class="muted">None yet.</p>{/if}
			{#if receipts.length}
				<div class="table-wrap">
					<table class="small">
						<thead
							><tr
								><th>When</th><th>Item</th><th>Type</th><th>For</th><th>Paid</th><th>You got</th
								></tr
							></thead
						>
						<tbody>
							{#each receipts as r (r.payer + r.orderId)}
								{@const it = detail.items.find((i) => i.itemId === r.order.itemId)}
								{@const kind = KIND_NAME[r.order.kind]}
								<tr>
									<td>{new Date(r.order.paidAt * 1000).toLocaleString()}</td>
									<td
										>{it?.name ?? '—'}{kind === 'tier'
											? ` × ${r.order.units} mo`
											: kind === 'pack'
												? ` × ${r.order.units}`
												: ''}</td
									>
									<td>{kind === 'tier' ? ACTION_NAME[r.order.action] : kind}</td>
									<td class="mono">{shortAddress(r.order.beneficiary)}</td>
									<td>${usd(r.order.amount, dec)}</td>
									<td>${usd(quote('pack', r.order.amount, 1, dec).net, dec)}</td>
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
