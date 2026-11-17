<script lang="ts">
	// sub3.dev/connect: opened in a wallet app's dApp browser from a QR code. It is the Wallet side of WalletPair and
	// forwards every request to the wallet app, which holds the keys and asks the user.
	import { onMount } from 'svelte';
	import { discoverProviders, type ProviderDetail } from '#lib/eip6963.ts';
	import type { Bridge, SessionView } from '#lib/bridge/sessions.ts';
	import { currentChain } from '#lib/bridge/injected.ts';
	import Logo from '#lib/components/Logo.svelte';
	import OpenInWallet from '#lib/components/OpenInWallet.svelte';

	// Do not wrap injected providers or their transport internals in Svelte proxies.
	let providers: ProviderDetail[] = $state.raw([]);
	let discovered = $state(false);
	let bridge: Bridge | undefined = $state();
	let sessions: SessionView[] = $state([]);
	let tick = $state(0);
	let invite: string | null = null;
	let copyLink = $state('');
	let error = $state('');
	// The bridge runs its transport in WebAssembly. It is loaded here rather than with the page, so that a wallet
	// browser without WebAssembly (iPhone Lockdown Mode, some embedded browsers) gets a reason, not a blank error.
	let bridgeModule: typeof import('#lib/bridge/sessions.ts') | undefined = $state.raw();
	let failed = $state('');

	onMount(async () => {
		// The invite is a bearer credential until paired: keep it out of the address bar and history.
		copyLink = location.href; // Preserve the complete invite URL for the explicit wallet handoff.
		try {
			bridgeModule = await import('#lib/bridge/sessions.ts');
		} catch (e) {
			console.error(e);
			failed =
				typeof WebAssembly === 'undefined'
					? 'This browser cannot run WebAssembly, which sub3 connect needs. iPhone Lockdown Mode turns it off for websites. Copy the link into another wallet app, or sign in with a browser wallet on your computer.'
					: `sub3 connect could not start in this browser: ${(e as Error)?.message ?? e}. Copy the link into another wallet app, or sign in with a browser wallet on your computer.`;
			return;
		}
		invite = bridgeModule.inviteFromHash(location.hash);
		if (invite) {
			history.replaceState(null, '', location.pathname);
		}
		await detectWallets();
	});

	async function detectWallets() {
		discovered = false;
		providers = await discoverProviders();
		discovered = true;
		if (providers.length === 1) await start(providers[0]);
	}

	async function start(detail: ProviderDetail) {
		error = '';
		try {
			const accounts =
				((await detail.provider.request({ method: 'eth_accounts' })) as string[]) ?? [];
			const chain = await currentChain(detail.provider);
			const b = new bridgeModule!.Bridge(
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
				wakeLock = await (
					navigator as unknown as {
						wakeLock: { request(t: 'screen'): Promise<{ release(): Promise<void> }> };
					}
				).wakeLock.request('screen');
				(wakeLock as unknown as EventTarget).addEventListener?.(
					'release',
					() => (wakeLock = undefined)
				);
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
		return state === 'connected'
			? 'connected'
			: state === 'waiting'
				? 'waiting for the computer'
				: 'connecting';
	}
</script>

<svelte:head><title>sub3 connect</title></svelte:head>

<main class="narrow stack">
	<div class="row brand"><Logo size={24} /><span class="muted">connect</span></div>

	{#if failed}
		<div class="card stack">
			<p class="error">{failed}</p>
			<OpenInWallet url={copyLink} compact />
		</div>
	{:else if !discovered}
		<p class="muted">Looking for your wallet…</p>
	{:else if providers.length === 0}
		<div class="card stack">
			<OpenInWallet url={copyLink} onretry={detectWallets} />
		</div>
	{:else if !bridge}
		<div class="card stack">
			<h2>Choose your wallet</h2>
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
				<h2>
					Connect to <span class="origin">{prompt.origin ?? prompt.params.url ?? 'a website'}</span
					>?
				</h2>
				<p class="muted small">
					Approve only if you are using this site on your computer right now. The name is what the
					site says about itself.
				</p>
				<div class="row">
					<button class="primary" onclick={() => prompt.answer(true)}>Connect</button>
					<button onclick={() => prompt.answer(false)}>Decline</button>
				</div>
			</div>
		{:else if sessions.length === 0}
			<div class="card stack">
				<h2>Nothing connected</h2>
				<p class="muted">
					On your computer, choose <em>Phone wallet</em> on sub3 and scan its code with your phone’s camera.
				</p>
			</div>
		{:else}
			<div class="card stack">
				<h2>{sessions.some((s) => s.state === 'connected') ? 'Connected' : 'Connecting…'}</h2>
				<p class="muted">
					Keep this page open and use the site on your computer. Each request appears here, in your
					wallet, to approve.
				</p>
				{#each sessions as s (s.id)}
					<div class="row session">
						<div class="grow">
							<div class="origin">{s.dapp?.origin ?? 'Your computer'}</div>
							<div class="small muted">
								{stateLabel(s.state)}{s.approved ? '' : ' · not approved yet'}
							</div>
						</div>
						<button class="small" onclick={() => bridge?.end(s.id)}>Disconnect</button>
					</div>
				{/each}
			</div>
		{/if}

		{#if activity.length}
			<div class="card stack">
				<h3>Recent requests</h3>
				{#each activity as a (a.at + a.method)}
					<div class="small">
						<span class="mono">{new Date(a.at).toLocaleTimeString()}</span>
						{bridgeModule?.describe(a.method) ?? a.method} —
						<span class="origin">{a.origin ?? ''}</span>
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
	h2 {
		font-size: 1.25rem;
		margin: 0;
		overflow-wrap: anywhere;
	}
	em {
		font-style: normal;
		color: var(--text);
	}
</style>
