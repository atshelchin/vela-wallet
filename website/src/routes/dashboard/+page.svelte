<script lang="ts">
	// sub3.dev/dashboard: developers create products and plans on chain, change them, and see what they earn.
	// Everything shown is read from the contract; every change is a transaction from the developer's wallet.
	import { onMount } from 'svelte';
	import type { Address, Hex } from 'viem';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import PlanEditor from '#lib/components/PlanEditor.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import { send } from '#lib/dapp/pay.ts';
	import { liveChains, type ChainInfo } from '#lib/api.ts';
	import { parseUsd, periodLabel, randomBytes32, shortAddress, usd } from '#lib/format.ts';
	import {
		createProductData,
		keyOf,
		loadPayments,
		loadProducts,
		planKey,
		promptFor,
		setPlanData,
		setProductData,
		PERIOD_CHOICES,
		type PaymentRow,
		type PlanOnChain,
		type ProductSummary
	} from '#lib/dashboard.ts';

	const DAY = 86_400;
	let editing: PlanOnChain | undefined = $state();

	let origin = $state('');
	let link: WalletLink | undefined = $state();
	let chains: ChainInfo[] = $state([]);
	let products: ProductSummary[] = $state([]);
	let selected: ProductSummary | undefined = $state();
	let payments: PaymentRow[] = $state([]);
	let view: 'list' | 'new' | 'product' = $state('list');
	let busy = $state('');
	let error = $state('');
	let copied = $state('');

	// New product form
	let form = $state({
		name: '',
		payTo: '',
		plans: [{ name: 'Pro', price: '5.00', period: 30 * DAY }],
		chains: [] as string[]
	});

	// The networks this deployment serves; the wallet can connect before they arrive.
	let chainsReady: Promise<ChainInfo[]> = Promise.resolve([]);

	onMount(() => {
		origin = location.origin;
		chainsReady = liveChains().catch(() => []);
		chainsReady.then((list) => (chains = list));
	});

	const me = $derived((link?.accounts[0] ?? '') as Address);

	async function linked(l: WalletLink) {
		link = l;
		form.payTo = l.accounts[0];
		form.chains = (await chainsReady).map((c) => c.chainId);
		await refresh();
	}

	function disconnect() {
		link = undefined;
		products = [];
		selected = undefined;
		view = 'list';
	}

	async function refresh() {
		if (!me) return;
		busy = 'Loading your products…';
		try {
			products = await loadProducts(me);
			if (selected) selected = products.find((p) => p.productId === selected!.productId);
		} catch (e) {
			error = (e as Error).message;
		} finally {
			busy = '';
		}
	}

	async function open(p: ProductSummary) {
		selected = p;
		view = 'product';
		payments = [];
		payments = await loadPayments(p).catch(() => []);
	}

	function chainOf(id: string): ChainInfo {
		return chains.find((c) => c.chainId === id)!;
	}

	/** Runs `step` on each chain in turn, reporting progress; stops at the first failure. */
	async function onEach(targets: ChainInfo[], label: string, step: (chain: ChainInfo) => Promise<unknown>) {
		error = '';
		try {
			for (const [i, chain] of targets.entries()) {
				busy = `${label} on ${chain.name} (${i + 1}/${targets.length}): confirm in your wallet…`;
				await step(chain);
			}
		} catch (e) {
			error = (e as Error).message;
		} finally {
			busy = '';
		}
		await refresh();
	}

	async function create() {
		if (!link) return;
		const plans = form.plans.map((p) => ({ key: planKey(p.name), name: p.name.trim(), price: parseUsd(p.price), period: Number(p.period) }));
		if (!form.name.trim()) return void (error = 'Give the product a name.');
		if (plans.some((p) => p.price === null || p.price < 100_000n)) return void (error = 'Every price must be at least $0.10.');
		if (new Set(plans.map((p) => p.key)).size !== plans.length) return void (error = 'Plan names must differ.');
		if (form.chains.length === 0) return void (error = 'Choose at least one network.');
		const salt = randomBytes32();
		const data = createProductData(
			salt,
			form.payTo as Address,
			form.name.trim(),
			plans.map((p) => ({ ...p, price: p.price! }))
		);
		await onEach(form.chains.map(chainOf), 'Creating the product', (chain) => send(link!, chain, chain.contract!, data));
		view = 'list';
	}

	async function enableOn(chain: ChainInfo) {
		if (!link || !selected) return;
		const source = selected.chains[0];
		const data = createProductData(
			source.salt,
			source.payTo,
			source.name,
			source.plans.map((p) => ({ key: keyOf(p), name: p.name, price: p.price, period: p.period }))
		);
		await onEach([chain], 'Enabling the product', (c) => send(link!, c, c.contract!, data));
	}

	async function changePlan(planId: Hex, change: { name?: string; price?: bigint; period?: number; active?: boolean }) {
		if (!link || !selected) return;
		const product = selected;
		const targets = product.chains.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase());
		await onEach(
			targets.map((cp) => cp.chain),
			'Updating the plan',
			(chain) => {
				const plan = product.chains.find((cp) => cp.chain.chainId === chain.chainId)!.plans.find((p) => p.planId === planId)!;
				const data = setPlanData(product.productId, { ...plan, ...change });
				return send(link!, chain, chain.contract!, data);
			}
		);
	}

	async function changePayee(payTo: string) {
		if (!link || !selected || !/^0x[0-9a-fA-F]{40}$/.test(payTo)) return void (error = 'Enter an address.');
		const product = selected;
		await onEach(
			product.chains.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase()).map((cp) => cp.chain),
			'Changing the payout address',
			(chain) => send(link!, chain, chain.contract!, setProductData(product.productId, payTo as Address, product.name))
		);
	}

	async function copy(text: string, what: string) {
		await navigator.clipboard.writeText(text);
		copied = what;
		setTimeout(() => (copied = ''), 1500);
	}

	function describePlan(p: { price: bigint; period: number }): string {
		return `$${usd(p.price)} ${periodLabel(p.period)}`;
	}

	const missingChains = $derived(
		selected ? chains.filter((c) => !selected!.chains.some((cp) => cp.chain.chainId === c.chainId)) : []
	);
	const canEnable = $derived(!!selected && selected.chains[0]?.creator.toLowerCase() === me.toLowerCase());
	let newPayee = $state('');
</script>

<svelte:head><title>Dashboard · sub3</title></svelte:head>

<main class="page stack">
	<header class="top">
		<a href="/" class="home" aria-label="sub3 home"><Logo size={24} /></a>
		{#if link}
			<div class="row account">
				<span class="pill mono">{shortAddress(me)}</span>
				<button class="ghost small" onclick={disconnect}>Disconnect</button>
			</div>
		{/if}
	</header>

	{#if !link}
		<div class="connect">
			<h1>Dashboard</h1>
			<p class="muted">Connect the wallet that owns your products, or the one to create them with.</p>
			<div class="card raised">
				{#if origin}<ConnectWallet {origin} purpose="manage your products" onlinked={linked} />{/if}
			</div>
		</div>
	{:else if view === 'list'}
		<div class="row between">
			<h2>Products</h2>
			<button class="primary" onclick={() => (view = 'new')}>New product</button>
		</div>
		{#if products.length === 0 && busy}
			<div class="grid">
				{#each [0, 1, 2] as i (i)}<div class="skeleton" style="height:118px;border-radius:14px"></div>{/each}
			</div>
		{:else if products.length === 0}
			<div class="card empty">
				<h3>No products yet</h3>
				<p class="muted">Create one to start getting paid: a name, a price, and the networks you want.</p>
				<button class="primary" onclick={() => (view = 'new')}>Create your first product</button>
			</div>
		{/if}
		<div class="grid">
			{#each products as p (p.productId)}
				<button class="card product" onclick={() => open(p)}>
					<strong>{p.name || 'Untitled'}</strong>
					<div class="row small">
						{#each p.chains as cp (cp.chain.chainId)}<span class="pill">{cp.chain.name}</span>{/each}
					</div>
					<div class="row small muted">
						<span>${usd(p.totals.revenue - p.totals.fees)} earned</span>
						<span>{p.totals.payments} payments</span>
						<span>{p.totals.subscribers} subscribers</span>
					</div>
				</button>
			{/each}
		</div>
	{:else if view === 'new'}
		<div class="card stack">
			<h2>New product</h2>
			<div>
				<label for="name">Name</label>
				<input id="name" bind:value={form.name} placeholder="My App" maxlength="64" />
			</div>
			<div>
				<label for="payto">Payout address</label>
				<input id="payto" class="mono" bind:value={form.payTo} />
				<p class="small muted">Payments go here, minus the fee. You can change it later.</p>
			</div>
			<div class="stack">
				<span class="label">Plans</span>
				{#each form.plans as plan, i (i)}
					<div class="row plan-row">
						<input aria-label="Plan name" bind:value={plan.name} placeholder="Pro" maxlength="64" />
						<input aria-label="Price in dollars" bind:value={plan.price} inputmode="decimal" placeholder="5.00" />
						<select aria-label="Period" bind:value={plan.period}>
							{#each PERIOD_CHOICES as [seconds, label] (seconds)}<option value={seconds}>{label}</option>{/each}
						</select>
						{#if form.plans.length > 1}
							<button onclick={() => form.plans.splice(i, 1)} aria-label="Remove plan">✕</button>
						{/if}
					</div>
					<div class="small muted">Key in links and code: <code>{planKey(plan.name)}</code></div>
				{/each}
				<button onclick={() => form.plans.push({ name: '', price: '', period: 30 * DAY })}>Add a plan</button>
			</div>
			<div class="stack">
				<span class="label">Networks</span>
				{#each chains as c (c.chainId)}
					<label class="check"><input type="checkbox" value={c.chainId} bind:group={form.chains} /> {c.name} · {c.symbol}</label>
				{/each}
				<p class="small muted">One transaction per network, paid with that network's gas. You can add networks later.</p>
			</div>
			<div class="row">
				<button class="primary" onclick={create} disabled={!!busy}>Create</button>
				<button onclick={() => (view = 'list')} disabled={!!busy}>Cancel</button>
			</div>
		</div>
	{:else if selected}
		<button onclick={() => (view = 'list')}>← Products</button>
		<div class="card stack">
			<h2>{selected.name || 'Untitled'}</h2>
			<div class="small">
				<span class="muted">Product id</span>
				<code class="break">{selected.productId}</code>
				<button class="linklike" onclick={() => copy(selected!.productId, 'id')}>{copied === 'id' ? 'copied' : 'copy'}</button>
			</div>
			<div class="row stats">
				<div><div class="big">${usd(selected.totals.revenue - selected.totals.fees)}</div><div class="muted small">earned</div></div>
				<div><div class="big">${usd(selected.totals.revenue)}</div><div class="muted small">paid by users</div></div>
				<div><div class="big">{selected.totals.payments}</div><div class="muted small">payments</div></div>
				<div><div class="big">{selected.totals.subscribers}</div><div class="muted small">subscribers</div></div>
			</div>
		</div>

		<div class="card stack">
			<h3>Give this to your agent</h3>
			<pre class="prompt">{promptFor(selected, describePlan)}</pre>
			<button onclick={() => copy(promptFor(selected!, describePlan), 'prompt')}>{copied === 'prompt' ? 'Copied' : 'Copy prompt'}</button>
		</div>

		<div class="card stack">
			<h3>Plans</h3>
			<div class="table-wrap">
				<table>
					<thead><tr><th>Plan</th><th>Key</th><th>Price</th><th>Payments</th><th>On sale</th><th></th></tr></thead>
					<tbody>
						{#each selected.chains[0].plans as plan (plan.planId)}
							<tr>
								<td>{plan.name}</td>
								<td><code>{keyOf(plan)}</code></td>
								<td>{describePlan(plan)}</td>
								<td>{selected.chains.reduce((n, cp) => n + (cp.plans.find((p) => p.planId === plan.planId)?.stats.payments ?? 0), 0)}</td>
								<td>{plan.active ? 'yes' : 'no'}</td>
								<td class="row">
									<button onclick={() => (editing = plan)} disabled={!!busy}>Edit</button>
									<button onclick={() => changePlan(plan.planId, { active: !plan.active })} disabled={!!busy}
										>{plan.active ? 'Stop selling' : 'Sell'}</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="small muted">Changes apply on every network where you own the product.</p>
		</div>

		<div class="card stack">
			<h3>Networks</h3>
			{#each selected.chains as cp (cp.chain.chainId)}
				<div class="row between small">
					<span><strong>{cp.chain.name}</strong> · pays {shortAddress(cp.payTo)} · owner {shortAddress(cp.owner)}</span>
					<span class="muted">${usd(cp.stats.revenue - cp.stats.fees)} · {cp.stats.payments} payments</span>
				</div>
			{/each}
			{#if missingChains.length}
				<div class="row">
					{#each missingChains as c (c.chainId)}
						<button onclick={() => enableOn(c)} disabled={!!busy || !canEnable}>Enable on {c.name}</button>
					{/each}
				</div>
				{#if !canEnable}<p class="small muted">Only the wallet that created the product can enable it on more networks.</p>{/if}
			{/if}
			<div class="row">
				<input class="mono grow" bind:value={newPayee} placeholder="New payout address 0x…" />
				<button onclick={() => changePayee(newPayee)} disabled={!!busy}>Change payout address</button>
			</div>
		</div>

		<div class="card stack">
			<h3>Latest payments</h3>
			{#if payments.length === 0}<p class="muted">None yet.</p>{/if}
			<div class="table-wrap">
				<table class="small">
					<thead><tr><th>When</th><th>Network</th><th>Plan</th><th>For</th><th>Paid</th><th>You got</th></tr></thead>
					<tbody>
						{#each payments as pay, i (i)}
							<tr>
								<td>{new Date(pay.paidAt * 1000).toLocaleString()}</td>
								<td>{pay.chain.name}</td>
								<td>{selected.chains[0].plans.find((p) => p.planId === pay.planId)?.name ?? '—'} ×{pay.periods}</td>
								<td class="mono">{shortAddress(pay.beneficiary)}</td>
								<td>${usd(pay.amount)}</td>
								<td>${usd(pay.amount - pay.fee)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}

	{#if editing && selected}
		<PlanEditor
			plan={editing}
			networks={selected.chains.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase()).map((cp) => cp.chain.name)}
			onclose={() => (editing = undefined)}
			onsave={(change) => {
				const planId = editing!.planId;
				editing = undefined;
				changePlan(planId, change);
			}}
		/>
	{/if}

	{#if origin}<PhoneStatus {link} {origin} onrelink={(l) => (link = l)} />{/if}

	{#if busy}<p class="notice">{busy}</p>{/if}
	{#if error}<p class="error">{error}</p>{/if}
</main>

<style>
	.between {
		justify-content: space-between;
	}
	.home {
		color: var(--text);
		display: inline-flex;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 72px;
	}
	.account {
		gap: 6px;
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
	.product {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		text-align: left;
		background: var(--surface);
	}
	.plan-row > * {
		flex: 1 1 120px;
		width: auto;
	}
	.label {
		font-size: 0.85em;
		color: var(--muted);
	}
	.check {
		display: flex;
		gap: 8px;
		align-items: center;
		color: var(--text);
		font-size: 1em;
	}
	.check input {
		width: auto;
	}
	.stats > div {
		flex: 1 1 120px;
	}
	.big {
		font-size: 1.5em;
		font-weight: 700;
	}
	.prompt {
		white-space: pre-wrap;
		background: var(--surface-2);
		padding: 12px;
		border-radius: 8px;
		font-family: var(--mono);
		font-size: 0.85em;
		margin: 0;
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
		color: var(--accent);
		text-decoration: underline;
		font-size: inherit;
	}
</style>
