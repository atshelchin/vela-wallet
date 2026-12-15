<script lang="ts">
	// sub3.dev/connect: opened in a wallet app's dApp browser from a QR code. It is the Wallet side of WalletPair and
	// forwards every request to the wallet app, which holds the keys and asks the user.
	import { onMount } from 'svelte';
	import { discoverProviders, type ProviderDetail } from '#lib/eip6963.ts';
	import type { Bridge, SessionView } from '#lib/bridge/sessions.ts';
	import { currentChain } from '#lib/bridge/injected.ts';
	import Logo from '#lib/components/Logo.svelte';
	import OpenInWallet from '#lib/components/OpenInWallet.svelte';
	import { locale, rich, t, type Key } from '#lib/i18n/index.ts';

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
					? t('connect.failedNoWebAssembly')
					: t('connect.failedStart', { reason: String((e as Error)?.message ?? e) });
			return;
		}
		invite = bridgeModule.inviteFromHash(location.hash);
		if (invite) {
			history.replaceState(null, '', location.pathname + location.search); // keeps ?lang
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

	/** A session's state, and whether the computer's site was approved yet: one whole label each. */
	function stateLabel(state: string, approved: boolean): Key {
		if (state === 'connected')
			return approved ? 'connect.stateConnected' : 'connect.stateConnectedUnapproved';
		if (state === 'waiting')
			return approved ? 'connect.stateWaiting' : 'connect.stateWaitingUnapproved';
		return approved ? 'connect.stateConnecting' : 'connect.stateConnectingUnapproved';
	}

	/** English keeps the browser's own time format, as before; other languages use theirs. */
	const time = (at: number) =>
		new Date(at).toLocaleTimeString(locale() === 'en' ? undefined : locale());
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
		<p class="muted">{t('connect.lookingForWallet')}</p>
	{:else if providers.length === 0}
		<div class="card stack">
			<OpenInWallet url={copyLink} onretry={detectWallets} />
		</div>
	{:else if !bridge}
		<div class="card stack">
			<h2>{t('connect.chooseWallet')}</h2>
			{#each providers as p (p.info.uuid)}
				<button class="block" onclick={() => start(p)}>
					{#if p.info.icon}<img src={p.info.icon} alt="" width="20" height="20" />{/if}
					{p.info.name}
				</button>
			{/each}
		</div>
	{:else}
		{#if prompt}
			<!-- One sentence; the site goes in its own element where the message has {site}. -->
			{@const site = prompt.origin ?? prompt.params.url}
			{@const [before, after] = t('connect.promptTitle').split('{site}')}
			<div class="card stack">
				<h2>
					{#if site !== undefined}{before}<span class="origin">{site}</span>{after}{:else}{t(
							'connect.promptTitleUnknown'
						)}{/if}
				</h2>
				<p class="muted small">
					{t('connect.promptNote')}
				</p>
				<div class="row">
					<button class="primary" onclick={() => prompt.answer(true)}
						>{t('connect.promptConnect')}</button
					>
					<button onclick={() => prompt.answer(false)}>{t('connect.promptDecline')}</button>
				</div>
			</div>
		{:else if sessions.length === 0}
			<div class="card stack">
				<h2>{t('connect.emptyTitle')}</h2>
				<p class="muted">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message, no parameters -->
					{@html rich('connect.emptyDetail')}
				</p>
			</div>
		{:else}
			<div class="card stack">
				<h2>
					{sessions.some((s) => s.state === 'connected')
						? t('connect.connectedTitle')
						: t('connect.connectingTitle')}
				</h2>
				<p class="muted">
					{t('connect.sessionsDetail')}
				</p>
				{#each sessions as s (s.id)}
					<div class="row session">
						<div class="grow">
							<div class="origin">{s.dapp?.origin ?? t('connect.sessionUnknown')}</div>
							<div class="small muted">
								{t(stateLabel(s.state, s.approved))}
							</div>
						</div>
						<button class="small" onclick={() => bridge?.end(s.id)}
							>{t('connect.disconnect')}</button
						>
					</div>
				{/each}
			</div>
		{/if}

		{#if activity.length}
			<div class="card stack">
				<h3>{t('connect.recentTitle')}</h3>
				{#each activity as a (a.at + a.method)}
					<div class="small">
						<span class="mono">{time(a.at)}</span>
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
	/* The option named in connect.emptyDetail (rendered with rich()). */
	main :global(em) {
		font-style: normal;
		color: var(--text);
	}
</style>
