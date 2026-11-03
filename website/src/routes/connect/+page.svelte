<script lang="ts">
	// sub3.dev/connect: opened in a wallet app's dApp browser from a QR code. It is the Wallet side of WalletPair and
	// forwards every request to the wallet app, which holds the keys and asks the user.
	import { onMount } from 'svelte';
	import { discoverProviders, type ProviderDetail } from '#lib/eip6963.ts';
	import { Bridge, describe, inviteFromHash, type SessionView } from '#lib/bridge/sessions.ts';
	import { currentChain } from '#lib/bridge/injected.ts';
	import Logo from '#lib/components/Logo.svelte';

	// Do not wrap injected providers or their transport internals in Svelte proxies.
	let providers: ProviderDetail[] = $state.raw([]);
	let discovered = $state(false);
	let bridge: Bridge | undefined = $state();
	let sessions: SessionView[] = $state([]);
	let tick = $state(0);
	let invite: string | null = null;
	let copyLink = $state('');
	let error = $state('');

	onMount(async () => {
		// The invite is a bearer credential until paired: keep it out of the address bar and history.
		invite = inviteFromHash(location.hash);
		if (invite) {
			copyLink = location.href;
			history.replaceState(null, '', location.pathname);
		}
		providers = await discoverProviders();
		discovered = true;
		if (providers.length === 1) await start(providers[0]);
	});

	async function start(detail: ProviderDetail) {
		error = '';
		try {
			const accounts = ((await detail.provider.request({ method: 'eth_accounts' })) as string[]) ?? [];
			const chain = await currentChain(detail.provider);
			const b = new Bridge(
				detail.provider,
				accounts.map((a) => a.toLowerCase()),
				chain
			);
			const refresh = () => {
				sessions = b.sessions;
				tick++;
			};
			b.addEventListener('change', refresh);
			b.addEventListener('activity', refresh);
			b.addEventListener('prompt', refresh);
			b.resumeAll();
			if (invite) b.join(invite);
			invite = null;
			bridge = b;
			refresh();
		} catch (e) {
			error = (e as Error).message;
		}
	}

	// Keep the screen on while sessions are open: a phone that sleeps drops the page, and the computer waits.
	let wakeLock: { release(): Promise<void> } | undefined;
	async function holdScreen() {
		try {
			if (!wakeLock && document.visibilityState === 'visible' && sessions.length > 0) {
				wakeLock = await (navigator as unknown as { wakeLock: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock.request('screen');
				(wakeLock as unknown as EventTarget).addEventListener?.('release', () => (wakeLock = undefined));
			}
		} catch {
			// Not supported, or not allowed: the page still works while it stays in front.
		}
	}
	$effect(() => {
		if (sessions.length > 0) void holdScreen();
		const again = () => void holdScreen();
		document.addEventListener('visibilitychange', again);
		return () => document.removeEventListener('visibilitychange', again);
	});

	const prompt = $derived.by(() => {
		void tick;
		return bridge?.prompt;
	});
	const activity = $derived.by(() => {
		void tick;
		return [...(bridge?.activity ?? [])];
	});

	function stateLabel(state: string): string {
		return state === 'connected' ? 'connected' : state === 'waiting' ? 'waiting for the computer' : 'connecting';
	}

	async function copy() {
		await navigator.clipboard.writeText(copyLink);
	}
</script>

<svelte:head><title>sub3 connect</title></svelte:head>

<main class="narrow stack">
	<div class="row brand"><Logo size={24} /><span class="muted">connect</span></div>

	{#if !discovered}
		<p class="muted">Looking for your wallet…</p>
	{:else if providers.length === 0}
		<div class="card stack">
			<p><strong>Open this page in your wallet app.</strong></p>
			<p class="muted">
				This page needs a wallet's built-in browser (MetaMask, Coinbase Wallet, Trust, OKX, Rabby, Rainbow…). Scan the QR
				code with the wallet app's scanner, or copy this link into its browser.
			</p>
			{#if copyLink}<button class="block" onclick={copy}>Copy link</button>{/if}
		</div>
	{:else if !bridge}
		<div class="card stack">
			<p>Choose the wallet to use:</p>
			{#each providers as p (p.info.uuid)}
				<button class="block" onclick={() => start(p)}>
					{#if p.info.icon}<img src={p.info.icon} alt="" width="20" height="20" />{/if}
					{p.info.name}
				</button>
			{/each}
		</div>
	{:else}
		{#if prompt}
			<div class="card stack">
				<p>
					<span class="origin">{prompt.origin ?? prompt.params.url ?? 'A website'}</span> wants to use your wallet
					through sub3.
				</p>
				<p class="muted small">
					Only continue if you are looking at this site on your computer right now. The site name is what the site says
					about itself.
				</p>
				<div class="row">
					<button class="primary" onclick={() => prompt.answer(true)}>Connect</button>
					<button onclick={() => prompt.answer(false)}>Decline</button>
				</div>
			</div>
		{/if}

		<div class="card stack">
			<h3>Sessions</h3>
			{#if sessions.length === 0}
				<p class="muted">No computer is connected. Scan a sub3 QR code to connect one.</p>
			{/if}
			{#each sessions as s (s.id)}
				<div class="row session">
					<div class="grow">
						<div class="origin">{s.dapp?.origin ?? 'New session'}</div>
						<div class="small muted">
							{stateLabel(s.state)}{s.approved ? '' : ' · not approved'}
						</div>
					</div>
					<button onclick={() => bridge?.end(s.id)}>End</button>
				</div>
			{/each}
			<p class="muted small">Keep this page open while you use the site on your computer.</p>
		</div>

		{#if activity.length}
			<div class="card stack">
				<h3>Requests</h3>
				{#each activity as a (a.at + a.method)}
					<div class="small">
						<span class="mono">{new Date(a.at).toLocaleTimeString()}</span>
						{describe(a.method)} — <span class="origin">{a.origin ?? ''}</span>
						<span class="muted">· confirm in your wallet</span>
					</div>
				{/each}
			</div>
		{/if}
	{/if}

	{#if error}<p class="error">{error}</p>{/if}
</main>

<style>
	.brand {
		color: var(--text);
		gap: 8px;
		font-size: 1.1em;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}
	.session {
		justify-content: space-between;
	}
</style>
