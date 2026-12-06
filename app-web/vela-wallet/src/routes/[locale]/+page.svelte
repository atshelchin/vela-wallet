<script lang="ts">
	/**
	 * Welcome — the v2 design (spec 019).
	 *
	 * One column at every width: brand, headline, and the two ways in. Desktop
	 * gets a wider column and a side-by-side button row; below the breakpoint
	 * the column narrows and the buttons stack. Nothing reflows into a second
	 * pane, because there is no second pane — the flow this page starts is a
	 * full page of its own.
	 *
	 * Creating a wallet NAVIGATES: it is a stepped journey, so it owns a URL and
	 * back works. Signing in runs here, in place: one passkey sheet, and — on a
	 * device that has not opened the wallet before — its address (spec 111 D5,
	 * address first: the wallet's keys are read from Ethereum and the passkey
	 * must be one of them). It speaks through the button's busy state, the
	 * address sheet and the refusal sheet.
	 *
	 * This page is also the site's landing page: prerendered in English and
	 * Simplified Chinese (spec 111 D7) with
	 * canonical + hreflang. The wasm the flow needs is fetched by the flow, not
	 * by this page — `e2e/welcome-ssr.e2e.ts` holds that line.
	 *
	 * On a FIRST run this page opens on the intro instead (spec 020): three
	 * slides that argue the product before asking for anything. It is decided
	 * in `onMount` and never on the server, for the same reason the launch
	 * animation is — the prerendered HTML is one document served to everybody,
	 * and what it must contain is the landing page. The intro's own two CTAs
	 * reach the same `signIn` and the same create href as the ones below it, so
	 * there is one implementation of "the two ways in", not two.
	 */
	import { onMount } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { replaceUrl } from '#lib/ui/history.ts';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	import BrandMark from '#lib/ui/BrandMark.svelte';
	import Button from '#lib/ui/Button.svelte';
	import OnboardingRail from '#lib/ui/onboarding/v2/OnboardingRail.svelte';
	import IntroCarousel from '#lib/ui/intro/IntroCarousel.svelte';
	import AddMethodPicker from '#lib/ui/onboarding/v2/AddMethodPicker.svelte';
	import AddressEntry from '#lib/ui/onboarding/v2/AddressEntry.svelte';
	import KeyCollection from '#lib/ui/onboarding/v2/KeyCollection.svelte';
	import WalletPicker from '#lib/ui/onboarding/v2/WalletPicker.svelte';
	import BottomSheet from '#lib/wallet/ui/BottomSheet.svelte';
	import SocialMeta from '#lib/ui/SocialMeta.svelte';
	import type { KeyMethod } from '#lib/onboarding/generated/KeyMethod.ts';
	import {
		SIGN_IN_PARAM,
		STAY_PARAM,
		markIntroSeen,
		shouldShowIntro,
		welcomeBelongsInWallet
	} from '#lib/intro/gate.ts';
	import PromptSheet from '#lib/ui/onboarding/v2/PromptSheet.svelte';
	import PageHandoffSheet from '#lib/signing/ui/PageHandoffSheet.svelte';
	import SignThisCeremonySheet from '#lib/signing/ui/SignThisCeremonySheet.svelte';
	import { ceremoniesOnSignThis, recoveryRpIdHere } from '#lib/onboarding/core/executor.ts';
	import { openRecoveryMode, recoveryMode } from '#lib/signing/signthis-recovery.svelte.ts';
	import RecoveryModeSheet from '#lib/signing/ui/RecoveryModeSheet.svelte';
	import RecoveryModeMark from '#lib/signing/ui/RecoveryModeMark.svelte';
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import { SUPPORTED_LOCALES, FALLBACK_LOCALE } from '#lib/i18n/locales.ts';
	import { SITE_ORIGIN } from '#lib/site.ts';
	import { loadOnboardingCore } from '#lib/onboarding/core/wasm-client.ts';
	import { createLoginSession, type LoginSession } from '#lib/onboarding/core/sessions.ts';
	import { promptCopy, type PromptCopy } from '#lib/onboarding/core/copy.ts';
	import { session } from '#lib/session/core/session.svelte.ts';
	import type { CompletionMode } from '#lib/onboarding/generated/CompletionMode.ts';
	import type { LoginView } from '#lib/onboarding/generated/LoginView.ts';
	import type { PromptKind } from '#lib/onboarding/generated/PromptKind.ts';
	import { track, type AnalyticsEventProps } from '#lib/analytics/index.ts';
	import { analyticsMethod } from '#lib/analytics/methods.ts';

	let { data }: PageProps = $props();

	const m = $derived(data.messages);
	const locale = $derived(data.locale);

	/** Serialized flow copy from the layout load; numbers filled here. */
	const strings = (key: string, params?: Record<string, string | number>) =>
		fillTemplate(data.flow[key] ?? key, params);

	const createHref = $derived(resolve('/[locale]/create', { locale }));
	const walletHref = $derived(resolve('/[locale]/wallet', { locale }));

	let loginView = $state<LoginView | null>(null);
	let login: LoginSession | null = null;
	let pending = $state<{
		copy: PromptCopy;
		resolve: (answer: boolean | 'alternative') => void;
	} | null>(null);

	/**
	 * The press has been accepted but the core is not up yet.
	 *
	 * `loginView.busy` cannot cover this window: the view does not exist until
	 * the 3.4 MB wasm has been fetched and the machine constructed, so the
	 * SLOWEST part of signing in was also the only part with no feedback at all
	 * — and the guard below could not hold, which let a second press build a
	 * second login session.
	 */
	let starting = $state(false);
	/**
	 * Spec 048: the core refused this browser's stored records (the retired
	 * client's spelling, or plain damage). The loop answered the machine with
	 * its failure; this is the sentence and the two ways out.
	 */
	let storageFault = $state<string | null>(null);
	const storageCopy: PromptCopy = $derived({
		title: strings('onboarding.storage.unreadableTitle'),
		message: strings('onboarding.storage.unreadableBody'),
		confirm: {
			confirmLabel: strings('onboarding.storage.resetCopy'),
			cancelLabel: strings('onboarding.storage.signInAgain')
		}
	});
	async function answerStorage(reset: boolean) {
		storageFault = null;
		session.fault = null;
		login?.dispose();
		login = null;
		loginView = null;
		starting = false;
		if (reset) await session.resetLocalCopy();
	}

	/**
	 * The sign-in method picker is open (spec 038 finding 20). The web used to
	 * dispatch `platform` and let the browser's own sheet cover the rest; a
	 * wallet living on a phone or a key deserves a row that says so — the same
	 * three rows creating a wallet shows, and the desktop's sign-in shows.
	 */
	let methodsOpen = $state(false);

	/**
	 * The first-run intro is up. Starts false so the prerendered document is the
	 * landing page; `onMount` raises it when this browser has not seen it.
	 */
	let intro = $state(false);

	function leaveIntro() {
		markIntroSeen();
		intro = false;
	}

	const signingIn = $derived(starting || (loginView?.busy ?? false));

	/**
	 * Spec 111 B13 — the sign-in sheet's two doors, one shape on every surface:
	 *
	 * - `sign_in`: **Sign in** — a wallet already on this device, by its
	 *   passkey (unchanged). A passkey that matches no wallet here falls into
	 *   the address path (`needs_address`), reusing its signature.
	 * - `add_address` → `add_method`: **Add a wallet** — the address FIRST,
	 *   then where the passkey is; the core reads Ethereum (`reading_chain`)
	 *   before the passkey is asked, so a refusal costs no prompt.
	 */
	let door = $state<'sign_in' | 'add_address' | 'add_method'>('sign_in');
	/** The address typed at Add a wallet, as typed — the core judges it. */
	let addAddress = $state('');

	function openSignIn(): void {
		door = 'sign_in';
		addAddress = '';
		methodsOpen = true;
	}

	/** The passkey signed and no account here knows it: the address sheet. */
	const needsAddress = $derived(loginView?.needs_address ?? false);
	/** The wallet's keys are being read from the chain. */
	const readingChain = $derived(loginView?.reading_chain ?? false);
	/** …from the legacy registry on Gnosis (D6), not from Ethereum. */
	const readingRegistry = $derived(loginView?.reading_registry ?? false);
	/** D6: the passkey's key founded several wallets — the person picks one. */
	const choosing = $derived(loginView?.choosing_wallet ?? null);
	/** The person closed the address sheet — not a passkey sheet closed (ob-13). */
	let addressCancelled = false;
	/**
	 * Spec 111 B14: no Safe on Ethereum and the passkey alone doesn't make the
	 * address — the core collects the wallet's passkeys, one by one.
	 */
	const collecting = $derived(loginView?.collecting_keys ?? null);

	function prompt(kind: PromptKind): Promise<boolean | 'alternative'> {
		if (kind.type === 'sign_in_failed') signInEnded('error');
		else if (kind.type === 'sign_in_refused') signInEnded('rejected');
		else if (kind.type === 'not_supported_login' || kind.type === 'incompatible_login')
			signInEnded('unsupported');
		return new Promise((settle) => {
			// Spec 110 step 3: a sign-in on SignThis fails in SignThis's words.
			pending = {
				copy: promptCopy(kind, strings, ceremoniesOnSignThis(null)),
				resolve: settle
			};
		});
	}

	/**
	 * Usage statistics (`#lib/analytics/index.ts`): one attempt per press of a method,
	 * ended by the wallet opening, a refusal the core words as a prompt, or —
	 * the one way out with no prompt — the passkey sheet closed (the core goes
	 * idle and says nothing). The method is the key the person reached for.
	 */
	let signInMethod: KeyMethod | null = null;
	let signInOpen = false;
	function signInEnded(reason: AnalyticsEventProps<'sign_in_failed'>['reason']): void {
		if (!signInOpen) return;
		signInOpen = false;
		track('sign_in_failed', { method: analyticsMethod(signInMethod), reason });
	}
	function noteLoginView(prev: LoginView | null, next: LoginView): void {
		// The prompt a refusal raises is requested in the same step that goes
		// idle; it reaches `prompt` before this timer fires, and closes the
		// attempt first. The address question, the wallet picker and the wait
		// for the next passkey of a wallet being assembled (B14) are not the
		// end of an attempt: the passkey signed, and the same attempt goes on.
		if (
			prev?.busy === true &&
			!next.busy &&
			!next.needs_address &&
			!next.collecting_keys &&
			!next.choosing_wallet
		)
			setTimeout(() => {
				// ob-13: still open means no prompt said anything — the passkey
				// sheet was closed or refused, or this device had no passkey to
				// offer. The person is told, not dropped back in silence — unless
				// it was the address sheet they closed themselves.
				if (signInOpen && !addressCancelled) signInCancelled = true;
				addressCancelled = false;
				signInEnded('cancelled');
			}, 0);
	}

	/** The last sign-in ended at the passkey sheet with nothing said (ob-13). */
	let signInCancelled = $state(false);

	async function complete(mode: CompletionMode): Promise<void> {
		if (signInOpen) {
			signInOpen = false;
			track('sign_in_completed', { method: analyticsMethod(signInMethod) });
		}
		await session.boot();
		session.accountEstablished(mode);
		// Signing in ends where the wallet is, not back on the page that
		// started it — the same landing all three native clients make.
		await goto(walletHref, { replace: true });
	}

	/**
	 * Sign-in loads the core on FIRST USE, never on mount: this page is
	 * prerendered and must stay wasm-free until someone commits.
	 */
	async function signIn(method: KeyMethod, address: string | null = null) {
		if (signingIn) return;
		methodsOpen = false;
		signInCancelled = false;
		starting = true;
		try {
			if (!login) {
				await loadOnboardingCore();
				login = createLoginSession({
					onView: (next) => {
						const prev = loginView;
						loginView = next;
						noteLoginView(prev, next);
					},
					deps: { prompt, complete },
					onError: (error) => {
						console.error('[login] core fault:', error);
						storageFault = error instanceof Error ? error.message : String(error);
						starting = false;
						signInEnded('error');
					}
				});
				login.start({ type: 'start' });
			}
			// Spec 110 D15: Recovery mode, where this shell can name its rpId —
			// on, the account is found with this shell's own passkey call for
			// that rpId, and filed under it.
			login.dispatch({ type: 'recovery_known', rp_id: recoveryRpIdHere() });
			signInMethod = method;
			signInOpen = true;
			track('sign_in_started', { method: analyticsMethod(method) });
			// `page: null` — no page chosen: the core names where it runs.
			// `address`: Add a wallet's, as typed — the core judges it
			// (`invalid_address` is its refusal, never this screen's guess);
			// `null` at Sign in, where the passkey goes first.
			login.dispatch({ type: 'sign_in', method, page: null, address });
		} finally {
			// Handed over to `loginView.busy` — or released, if the core never
			// came up, so the button can be pressed again.
			starting = false;
		}
	}

	/**
	 * `?stay` keeps a session that cannot read its wallets from being bounced
	 * back and forth (ob-6); once read it has done its job, and the address
	 * bar shows the plain Welcome address.
	 */
	afterNavigate(({ shallow, type }) => {
		if (shallow && type === 'goto') return;
		// The address as the browser holds it: the extension serves this page
		// as `en.html`, and only the query changes.
		const url = new URL(location.href);
		if (!url.searchParams.has(STAY_PARAM) && !url.searchParams.has(SIGN_IN_PARAM)) return;
		url.searchParams.delete(STAY_PARAM);
		url.searchParams.delete(SIGN_IN_PARAM);
		// After the router has started (ob-16): the first `afterNavigate` runs
		// inside its start, and SvelteKit refuses a shallow navigation there —
		// "Cannot call replaceState(...) before router is initialized", a page
		// error on every `?stay` load.
		queueMicrotask(() => replaceUrl(url.href));
	});

	onMount(() => {
		// ob-6: a signed-in person who opens `/`, `/en` or presses Back into
		// Welcome is taken to the wallet. `app.html` already hid this page
		// before paint on the same rule; the attribute goes once we have left.
		if (welcomeBelongsInWallet()) {
			void goto(walletHref, { replace: true }).finally(() => {
				delete document.documentElement.dataset.intro;
			});
			return () => {
				login?.dispose();
				login = null;
			};
		}
		if (shouldShowIntro()) intro = true;
		// Sent here to sign in (`/import`, vis-22): the way-in sheet, past the intro.
		if (new URLSearchParams(location.search).has(SIGN_IN_PARAM)) {
			if (intro) leaveIntro();
			openSignIn();
		}
		// The inline script in app.html hid Welcome before paint on the same
		// rule; whichever way the gate went, the decision is now this
		// component's, and the attribute must not outlive it.
		delete document.documentElement.dataset.intro;
		return () => {
			login?.dispose();
			login = null;
		};
	});
</script>

<svelte:head>
	<title>{m.metaTitle}</title>
	<meta name="description" content={m.metaDescription} />
	<link rel="canonical" href="{SITE_ORIGIN}/{locale}" />
	{#each SUPPORTED_LOCALES as alternate (alternate)}
		<link rel="alternate" hreflang={alternate} href="{SITE_ORIGIN}/{alternate}" />
	{/each}
	<link rel="alternate" hreflang="x-default" href="{SITE_ORIGIN}/{FALLBACK_LOCALE}" />
</svelte:head>

<SocialMeta
	{locale}
	title={m.metaTitle}
	description={m.metaDescription}
	url="{SITE_ORIGIN}/{locale}"
/>

{#if intro}
	<IntroCarousel
		strings={data.intro}
		tagline={strings('onboarding.welcome.desktopTagline')}
		{signingIn}
		{createHref}
		onSkip={leaveIntro}
		onCreate={leaveIntro}
		onSignIn={() => {
			// Seen: whichever way this ends, they have read it. Marking it on the
			// press rather than on success means a cancelled passkey prompt drops
			// them on Welcome, not back into the introduction they just read —
			// where the method picker is waiting, open.
			leaveIntro();
			openSignIn();
		}}
	/>
{:else}
	<main class="welcome" data-intro-page>
		<OnboardingRail
			rail={{ kind: 'tagline', text: strings('onboarding.welcome.desktopTagline') }}
		/>

		<div class="column">
			<div class="top">
				<!-- The rail carries the brand at desktop widths; below the breakpoint
			     there is no rail, and it belongs here as it always did. -->
				<header class="brand">
					<BrandMark size={60} />
					<span class="wordmark">VELA WALLET</span>
				</header>

				<div class="hero">
					<h1 class="headline" class:long={m.heroTitleFit === 'long'}>{m.heroTitle}</h1>
					<p class="sub">{m.heroSubtitle}</p>
				</div>
			</div>

			<div class="actions">
				<Button variant="primary" shape="rounded" disabled={signingIn} href={createHref}>
					{m.createWallet}
				</Button>
				<Button
					variant="secondary"
					shape="rounded"
					loading={signingIn}
					onclick={() => (methodsOpen ? (methodsOpen = false) : openSignIn())}
				>
					{m.alreadyHaveWallet}
				</Button>
			</div>

			{#if readingChain && !needsAddress}
				<!-- Add a wallet: the core reads the wallet's keys from Ethereum
				     before any passkey is asked. Sign in: a passkey no wallet here
				     knows is looked up in the legacy registry on Gnosis first (D6)
				     — that read is not "from Ethereum". -->
				<p class="readingChain" role="status" data-testid="signin-reading-chain">
					{strings(
						readingRegistry
							? 'onboarding.login.statusReadingSetup'
							: 'onboarding.login.statusReadingChain'
					)}
				</p>
			{/if}

			{#if signInCancelled && !signingIn}
				<div class="signInNotice" role="status">
					<p class="noticeTitle">{strings('onboarding.login.statusCancelledTitle')}</p>
					<p class="noticeBody">
						{strings(
							ceremoniesOnSignThis(null)
								? 'onboarding.login.statusCancelledSignThis'
								: 'onboarding.login.statusCancelledBody'
						)}
						{strings('onboarding.login.noPasskeyHint')}
					</p>
				</div>
			{/if}
		</div>
	</main>
{/if}

{#if methodsOpen}
	<!-- Spec 111 B13: the two doors, in a sheet (a dialog on desktop). Sign in
	     names the three places a passkey can be (spec 038 SC-428); Add a
	     wallet asks for the address first, then the same three places. -->
	<BottomSheet
		title={strings('onboarding.login.header')}
		hideTitle
		variant="prompt"
		onclose={() => (methodsOpen = false)}
	>
		{#if door === 'add_address'}
			<AddressEntry
				{strings}
				reading={false}
				door="add"
				initial={addAddress}
				cancelLabel={strings('onboarding.common.back')}
				onSubmit={(address) => {
					addAddress = address;
					door = 'add_method';
				}}
				onCancel={() => (door = 'sign_in')}
			/>
		{:else if door === 'add_method'}
			<div class="methodsSheet" data-testid="signin-add-method">
				<h2 class="methodsTitle">{strings('onboarding.login.addWallet')}</h2>
				<p class="addAddress" data-testid="signin-add-address">{addAddress}</p>
				<AddMethodPicker
					open={true}
					chooser="sign_in"
					{strings}
					onPick={(method) => void signIn(method, addAddress)}
				/>
				<button type="button" class="recovery-link" onclick={() => (door = 'add_address')}
					>{strings('onboarding.common.back')}</button
				>
			</div>
		{:else}
			<div class="methodsSheet" data-testid="signin-doors">
				<h2 class="methodsTitle">{strings('onboarding.login.header')}</h2>
				<p class="doorBody">{strings('onboarding.login.signInBody')}</p>
				<AddMethodPicker
					open={true}
					chooser="sign_in"
					{strings}
					onPick={(method) => void signIn(method)}
				/>
				<!-- The second door: a wallet this device has not opened yet. -->
				<button
					type="button"
					class="door"
					data-testid="signin-add-wallet"
					onclick={() => (door = 'add_address')}
				>
					<span class="doorTitle">{strings('onboarding.login.addWallet')}</span>
					<span class="doorBody">{strings('onboarding.login.addWalletBody')}</span>
				</button>
				<!-- Spec 110 D15: finding an account in Recovery mode — its setting,
				     reachable before there is an account. -->
				<button
					type="button"
					class="recovery-link"
					data-testid="welcome-recovery-mode"
					onclick={openRecoveryMode}
					>{data.signthis.modeTitle}{recoveryMode.rpId() !== null
						? ` · ${data.signthis.modeOn}`
						: ''}</button
				>
			</div>
		{/if}
	</BottomSheet>
{/if}
{#if needsAddress}
	<!-- Spec 111 (D5): the passkey signed, and no account on this device knows
	     it — the wallet's address, then the same signature is checked against
	     the keys Ethereum holds for it. -->
	<BottomSheet
		title={strings('onboarding.login.addressTitle')}
		hideTitle
		variant="prompt"
		onclose={() => {
			addressCancelled = true;
			login?.dispatch({ type: 'cancel' });
		}}
	>
		<AddressEntry
			{strings}
			reading={readingChain}
			{readingRegistry}
			onSubmit={(address) => login?.dispatch({ type: 'address_entered', address })}
			onCancel={() => {
				addressCancelled = true;
				login?.dispatch({ type: 'cancel' });
			}}
		/>
	</BottomSheet>
{/if}
{#if choosing}
	<!-- Spec 111 D6: the passkey's key founded several wallets made before
	     spec 111 — each by its recorded name and short address. -->
	<BottomSheet
		title={strings('onboarding.login.chooseWallet.title')}
		hideTitle
		variant="prompt"
		onclose={() => {
			// Closed by the person, from a resting state: the attempt ends
			// here, without the "nothing was signed" notice.
			signInEnded('cancelled');
			login?.dispatch({ type: 'cancel' });
		}}
	>
		<WalletPicker
			{strings}
			wallets={choosing}
			onPick={(address) => login?.dispatch({ type: 'wallet_chosen', address })}
			onCancel={() => {
				signInEnded('cancelled');
				login?.dispatch({ type: 'cancel' });
			}}
		/>
	</BottomSheet>
{/if}
{#if collecting}
	<!-- Spec 111 B14: a wallet not activated yet, from each of its passkeys. -->
	<BottomSheet
		title={strings('onboarding.login.collect.title')}
		hideTitle
		variant="prompt"
		onclose={() => {
			// Closed by the person, from a resting state: no timer runs, so
			// the attempt ends here, without the "nothing was signed" notice.
			signInEnded('cancelled');
			login?.dispatch({ type: 'cancel' });
		}}
	>
		<KeyCollection
			{strings}
			collection={collecting}
			busy={loginView?.busy ?? false}
			onNext={(method) => login?.dispatch({ type: 'add_wallet_key', method })}
			onStop={() => login?.dispatch({ type: 'stop_collecting' })}
		/>
	</BottomSheet>
{/if}
<RecoveryModeSheet m={data.signthis} closeLabel={strings('common.cancel')} />
<RecoveryModeMark m={data.signthis} />

<!-- Spec 102 R3: a sign-in the core sends to the signing page — the hand-off
     card, under the ceremony's own title. -->
<PageHandoffSheet m={data.handoff} {locale} closeLabel={strings('common.cancel')} kind="ceremony" />

<!-- Spec 110 step 3: a getvela.app ceremony on SignThis — its line and its button. -->
<SignThisCeremonySheet m={data.signthis} closeLabel={strings('common.cancel')} />

{#if pending}
	<PromptSheet
		copy={pending.copy}
		dismissLabel={strings('common.gotIt')}
		onAnswer={(accepted) => {
			pending?.resolve(accepted);
			pending = null;
		}}
		onAlternative={() => {
			pending?.resolve('alternative');
			pending = null;
		}}
	/>
{/if}

{#if storageFault !== null || session.fault !== null}
	<PromptSheet
		copy={storageCopy}
		dismissLabel={strings('onboarding.storage.signInAgain')}
		onAnswer={(accepted) => void answerStorage(accepted)}
	/>
{/if}

<style>
	.welcome {
		display: flex;
		justify-content: center;
		min-height: 100dvh;
		padding: var(--space-4xl) var(--layout-screenPaddingX) var(--space-5xl);
		background: var(--color-bg-base);
	}

	/* The rail brings its own padding and has to reach both edges, so the page
	   gives up its own once the rail is showing. */
	@media (min-width: 1280px) {
		.welcome {
			justify-content: flex-start;
			padding: 0;
			/* Rail and column together, capped and centred past the widest the
			   mocks were drawn for (spec 038 T078). */
			width: 100%;
			max-width: var(--layout-frameMax);
			margin-inline: auto;
		}
	}

	/*
	 * PHONE WIDTHS: `space-between`, so the brand and headline sit at the top
	 * of the frame and the two ways in ride the bottom, within a thumb. That
	 * only works if the column fills the height — centre it and space-between
	 * has nothing to distribute, which is how the first pass ended up with the
	 * buttons riding up under the subtitle.
	 *
	 * At desktop widths it is centred instead, beside the rail. Stretching this
	 * rule to a desktop window is what opened the hole in the middle of the
	 * page and made it read like a phone screen pulled tall.
	 */
	.column {
		display: flex;
		flex: 1;
		flex-direction: column;
		justify-content: space-between;
		gap: var(--space-5xl);
		width: 100%;
		max-width: var(--layout-flowColumn);
	}

	.top {
		display: flex;
		flex-direction: column;
		gap: var(--space-3xl);
	}

	.brand {
		display: flex;
		gap: var(--space-lg);
		align-items: center;
	}

	.wordmark {
		color: var(--color-fg-base);
		font-size: calc(var(--text-xl) * var(--text-scale, 1));
		font-weight: var(--weight-bold);
		letter-spacing: 0.11em;
	}

	.hero {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.headline {
		margin: 0;
		color: var(--color-fg-base);
		font-size: var(--text-heroCompact);
		font-weight: var(--weight-bold);
		/* The design breaks the headline across two lines — three where a
		   locale's sentence fits no two-line split (fr, id, ja, ru). The break
		   lives in the corpus as a newline rather than as markup, so each
		   locale picks its own — a Chinese line length is not a German one. */
		white-space: pre-line;
		line-height: var(--leading-tight);
		letter-spacing: -0.02em;
	}

	/* A locale whose headline is too wide for its rung drops one step down the
	   ladder — 46 → 38 → 31 — rather than wrapping into a line it did not
	   author. Which locales those are is not guessed here: the corpus
	   carries `heroTitleFit` beside the string it describes. */
	.headline.long {
		font-size: var(--text-heroTight);
	}

	/* Two sentences that overrun the column by a word or two. Wrapped greedily
	   they leave that word alone on the last line («… never goes to / Vela.»,
	   «…ことはあ / りません。»); balanced, the lines come out near-even — the
	   desktop did the same with `balanced_wrap_width`. */
	.sub {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-lg) * var(--text-scale, 1));
		line-height: var(--leading-normal);
		text-wrap: balance;
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	/* No padding of its own any more: `BottomSheet` pads its content, and this rule
	   was the workaround that proved it should. */

	.methodsTitle {
		margin: 0 0 var(--space-lg);
		color: var(--color-fg-base);
		font-size: calc(var(--text-xl) * var(--text-scale, 1));
		font-weight: var(--weight-bold);
	}

	.signInNotice {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.noticeTitle,
	.noticeBody {
		margin: 0;
		font-size: var(--text-base);
		line-height: var(--leading-normal);
	}

	.noticeTitle {
		color: var(--color-fg-base);
		font-weight: var(--weight-semibold);
	}

	.noticeBody {
		color: var(--color-fg-muted);
	}

	.methodsSheet {
		display: flex;
		flex-direction: column;
	}

	/* Add a wallet's address, as typed, above the three places. */
	.addAddress {
		margin: 0 0 var(--space-lg);
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		overflow-wrap: anywhere;
	}

	/* The second door: a row under the three places, the same weight as one. */
	.door {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-xs);
		margin-top: var(--space-lg);
		padding: var(--space-md) var(--space-lg);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-lg);
		background: var(--color-bg-base);
		color: var(--color-fg-base);
		font: inherit;
		cursor: pointer;
	}

	.doorTitle {
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	/* What each door is for: under the sheet's title, and inside the second door. */
	.doorBody {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		line-height: var(--leading-normal);
	}

	.methodsTitle + .doorBody {
		margin: calc(var(--space-lg) * -0.5) 0 var(--space-lg);
	}

	.readingChain {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: var(--text-base);
		line-height: var(--leading-normal);
	}

	/* ------------------------------------------------------------------ */
	/* Desktop: a rail on the left, and the two ways in side by side.      */
	/* ------------------------------------------------------------------ */

	@media (min-width: 1280px) {
		/* Beside the rail: centred in the room the rail leaves, vertically
		   centred, and at its natural height. The mobile layout anchors the two
		   ways in to the bottom of the viewport, which is right on a phone and
		   opens a hole on a desktop. Hugging the rail (the first desktop pass)
		   left a 1920 window's right two thirds empty (vis-17); the text keeps
		   its left edge inside the column. */
		.column {
			flex: 0 1 auto;
			justify-content: center;
			gap: 0;
			/* box-sizing is border-box globally, so the measure has to carry its own
			   padding — 520 of text plus 72 a side. */
			max-width: calc(var(--layout-onboardingColumn) + var(--layout-onboardingFrameGutter) * 2);
			margin-inline: auto;
			padding: var(--space-5xl) var(--layout-onboardingFrameGutter);
		}

		/* The rail has it. */
		.brand {
			display: none;
		}

		.headline {
			font-size: var(--text-hero);
		}

		.headline.long {
			font-size: var(--text-heroCompact);
		}

		/* Side by side, each at ITS LABEL'S width. A desktop dialog sizes a
		   button to what it says; a full-width button is a phone's answer to a
		   thumb, and two of them stacked is what made this read as a phone. */
		.actions {
			flex-direction: row;
			margin-block-start: var(--space-4xl);
		}

		.actions :global(.button) {
			flex: 0 0 auto;
			/* The base button is a phone control and fills its column; here each
			   way in is sized to its label (the row's whole point), so the
			   inherited width: 100% has to be handed back. */
			width: auto;
			min-width: var(--layout-welcomeCtaMin);
		}
	}
	.recovery-link {
		align-self: center;
		margin-top: var(--space-md);
		padding: var(--space-xs);
		border: none;
		background: none;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
		text-decoration: underline;
		cursor: pointer;
	}
</style>
