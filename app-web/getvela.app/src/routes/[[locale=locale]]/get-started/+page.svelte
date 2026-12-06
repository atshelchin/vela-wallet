<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import TranslationNotice from '#lib/components/TranslationNotice.svelte';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { megabytes, type DownloadsManifest, type PlatformId } from '#lib/downloads/platforms.ts';
	import { pathFor } from '#lib/i18n/locales.ts';
	import { rybbitEvent, webWalletLink } from '#lib/app-links.ts';
	import { catalog, namespaceState, translatedLocales } from '#lib/i18n/resolve.ts';
	import type { PageData } from './$types';

	/**
	 * "Get Vela" — the page the hero's first button now opens.
	 *
	 * It exists because the same wallet comes two ways, and the honest answer to
	 * "how do I start" is a question back: where. Web first, because it needs
	 * nothing installed; then the browser extension, for dApps.
	 *
	 * No store, ever (spec 111 D8): an app store must never be a precondition
	 * for a person to reach their assets. There are no phone apps and, since
	 * spec 111 D9, no desktop app. The extension is a download from this page
	 * (spec 065), and its install and update steps live here, under
	 * `#extension` — the extension's own "new version available" notice links
	 * to that anchor, through `/extension/latest.json`.
	 */
	let { data }: { data: PageData } = $props();

	const m = $derived(catalog(data.locale));
	// Not `state`: that name would shadow the `$state` rune used below.
	const translation = $derived(namespaceState('getStarted', data.locale));
	const alternates = $derived(translatedLocales('getStarted'));
	const d = $derived(m.getStarted.downloads);

	const RELEASES = 'https://github.com/mondaylabsltd/vela-wallet/releases';
	// The wallet reads these campaign tags into its own statistics, so a visit
	// sent from here is followed into it (`#lib/app-links.ts`).
	const WEB_WALLET_LOCATION = 'get-started-web';
	const WEB_WALLET = webWalletLink(WEB_WALLET_LOCATION);
	const fill = (s: string, vars: Record<string, string | number>) =>
		s.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ''));

	/**
	 * The extension's download (spec 065). This page is prerendered, so what it
	 * ships as HTML is a plain link to `/download/extension`, which decides per
	 * click whether the file is there. In a browser the latest Release's list is
	 * then read: if it does not carry the extension, the button says "coming
	 * shortly" instead of linking. If the list cannot be had, it stays a link.
	 */
	let manifest = $state<DownloadsManifest | null>(null);
	let unavailable = $state<string | null>(null);

	const ready = (id: PlatformId) => !manifest || id in manifest.files;
	const size = (id: PlatformId) => {
		const file = manifest?.files[id];
		return file ? megabytes(file.size) : '';
	};

	onMount(async () => {
		unavailable = new URLSearchParams(location.search).get('unavailable');

		try {
			const res = await fetch('/api/downloads');
			if (res.ok) manifest = (await res.json()) as DownloadsManifest;
		} catch {
			// No list: every row stays a link, and the Worker answers per click.
		}
	});
</script>

{#snippet external()}
	<svg
		width="13"
		height="13"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		aria-hidden="true"
	>
		<path d="M15 3h6v6M10 14 21 3" stroke-linecap="round" stroke-linejoin="round" />
		<path
			d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
{/snippet}

<Seo
	title={m.getStarted.meta.title}
	description={m.getStarted.meta.description}
	canonical={pathFor(data.locale, '/get-started')}
	locale={data.locale}
	{alternates}
	englishPath="/get-started"
/>

{#if translation === 'fallback'}
	<TranslationNotice locale={data.locale} />
{/if}

<SiteHeader locale={data.locale} />

<main class="wrap">
	<header class="intro">
		<h1>{m.getStarted.heading}</h1>
		<p class="lede">{m.getStarted.lede}</p>
	</header>

	<ol class="platforms">
		<!-- Web — the recommended one, and the only row with a live primary action. -->
		<li class="platform primary">
			<div class="meta">
				<div class="line">
					<h2>{m.getStarted.platforms.web.title}</h2>
					<span class="tag tag-now">{m.getStarted.recommended}</span>
				</div>
				<p>{m.getStarted.platforms.web.blurb}</p>
			</div>
			<div class="actions">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- another origin: the web wallet -->
				<a
					class="btn btn-primary"
					href={WEB_WALLET}
					target="_blank"
					rel="noopener"
					data-rybbit-event="cta_click"
					data-rybbit-prop-location="get-started-web"
					onclick={() => rybbitEvent('web_wallet_open', { location: WEB_WALLET_LOCATION })}
				>
					{m.getStarted.platforms.web.action}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		</li>

		<!-- Which platforms download from here is a ruling, not a layout choice
		     (spec 063 §0, 065 §0.3, 111 D8/D9): only the extension does. There are
		     no phone or desktop apps, and no row may ever offer one. -->
		<!-- `#extension` is linked from the extension's own "new version
		     available" notice (and from /docs/install): keep the id. -->
		<li class="platform stacked" id="extension">
			<div class="row">
				<div class="meta">
					<div class="line">
						<h2>{m.getStarted.platforms.extension.title}</h2>
						<span class="systems">{m.getStarted.platforms.extension.systems}</span>
					</div>
					<p>{m.getStarted.platforms.extension.blurb}</p>
				</div>
				<div class="actions">
					{#if ready('extension')}
						<a
							class="btn btn-secondary"
							href={resolve('/download/[platform]', { platform: 'extension' })}
							rel="nofollow"
							data-sveltekit-reload
							data-rybbit-event="download_click"
							data-rybbit-prop-platform="extension"
							data-rybbit-prop-location="get-started-extension"
						>
							{d.extension.action}
						</a>
						{#if manifest}
							<span class="version">
								{fill(d.versionLine, { version: manifest.version })} · {size('extension')}
							</span>
						{/if}
					{:else}
						<span class="store">
							<span class="store-name">{d.labels.extension}</span>
							<span class="tag tag-soon">{d.comingShortly}</span>
						</span>
					{/if}
				</div>
			</div>
			{#if unavailable}
				<p class="unavailable" role="status">{d.unavailable}</p>
			{/if}
			<div class="steps">
				<p>{d.extension.stepsTitle}</p>
				<ol>
					{#each d.extension.steps as step (step)}
						<li>{step}</li>
					{/each}
				</ol>
				<p>{d.extension.updateTitle}</p>
				<ol>
					{#each d.extension.update as step (step)}
						<li>{step}</li>
					{/each}
				</ol>
				<p class="caveat">{d.extension.warning}</p>
				<p class="caveat">{d.extension.why}</p>
			</div>
			<a class="github" href={RELEASES} target="_blank" rel="noopener">
				{d.verify}
				{@render external()}
			</a>
		</li>
	</ol>

	<p class="note">{m.getStarted.noStores}</p>
</main>

<SiteFooter locale={data.locale} />

<style>
	.wrap {
		max-width: 860px;
		margin: 0 auto;
		padding: 64px 24px 40px;
	}
	.intro h1 {
		font-size: clamp(2.1rem, 4.5vw, 2.9rem);
		letter-spacing: -0.02em;
		line-height: 1.1;
		margin-bottom: 16px;
	}
	.lede {
		color: var(--text-secondary);
		font-size: 1.02rem;
		line-height: 1.7;
		max-width: 60ch;
	}

	/* Hairline-separated rows, no cards: the page is a list of four answers to
	   one question, and boxing each of them would make them look like four
	   products. */
	.platforms {
		list-style: none;
		margin: 48px 0 0;
		padding: 0;
		border-top: 1px solid var(--border);
	}
	.platform {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 32px;
		padding: 28px 0;
		border-bottom: 1px solid var(--border);
	}
	.platform.primary {
		padding-top: 30px;
		padding-bottom: 30px;
	}
	.meta {
		min-width: 0;
	}
	.line {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 10px;
		margin-bottom: 8px;
	}
	.line h2 {
		font-size: 1.22rem;
		letter-spacing: -0.01em;
	}
	.systems {
		font-size: max(0.8rem, var(--floor-meta));
		color: var(--text-tertiary);
	}
	.meta p {
		color: var(--text-secondary);
		font-size: max(0.92rem, var(--floor-read));
		line-height: 1.65;
		max-width: 52ch;
	}

	.actions {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 10px;
		flex-shrink: 0;
	}
	.btn {
		display: inline-block;
		padding: 11px 22px;
		border-radius: 10px;
		font-size: max(0.88rem, var(--floor-note));
		font-weight: 600;
		white-space: nowrap;
		transition: all 0.15s;
	}
	.btn-primary {
		background: var(--accent);
		color: var(--text-on-accent);
	}
	.btn-primary:hover {
		transform: translateY(-1px);
		box-shadow: 0 4px 16px color-mix(in srgb, var(--accent) 30%, transparent);
	}

	.store {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: max(0.85rem, var(--floor-note));
		color: var(--text-tertiary);
		white-space: nowrap;
	}
	.store-name {
		font-weight: 500;
	}

	.tag {
		display: inline-block;
		padding: 2px 8px;
		border-radius: 999px;
		font-size: max(0.66rem, var(--floor-label));
		font-weight: 600;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.tag-now {
		color: var(--accent);
		background: var(--accent-soft);
	}
	.tag-soon {
		color: var(--text-tertiary);
		border: 1px solid var(--border);
	}
	:global(html[lang^='zh']) .tag {
		text-transform: none;
		letter-spacing: 0.02em;
	}

	.github {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: max(0.82rem, var(--floor-note));
		color: var(--text-secondary);
		text-decoration: underline;
		text-underline-offset: 3px;
		white-space: nowrap;
	}
	.github:hover {
		color: var(--accent);
	}

	/* A card with a second, full-width row under its two columns: the list of
	   systems, or the extension's three steps. */
	.platform.stacked {
		display: block;
	}
	.row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 32px;
	}
	.btn-secondary {
		border: 1px solid var(--border);
		color: var(--text);
	}
	.btn-secondary:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	.version {
		font-size: max(0.78rem, var(--floor-meta));
		color: var(--text-tertiary);
		font-variant-numeric: tabular-nums;
	}
	.caveat,
	.unavailable {
		font-size: max(0.8rem, var(--floor-note));
		line-height: 1.6;
		color: var(--text-tertiary);
		max-width: 62ch;
	}
	.caveat {
		margin: 18px 0 10px;
	}
	.unavailable {
		margin-top: 14px;
	}
	.unavailable {
		color: var(--text-secondary);
		border-left: 2px solid var(--accent);
		padding-left: 12px;
	}

	.steps {
		margin-top: 16px;
		font-size: max(0.85rem, var(--floor-note));
		line-height: 1.65;
		color: var(--text-secondary);
		max-width: 62ch;
	}
	.steps ol {
		margin: 6px 0 0;
		padding-left: 1.3em;
	}
	.steps li {
		padding: 2px 0;
	}
	.steps ol + p:not(.caveat) {
		margin-top: 14px;
	}

	.note {
		margin-top: 28px;
		color: var(--text-muted);
		font-size: max(0.85rem, var(--floor-note));
		line-height: 1.7;
		max-width: 62ch;
	}

	@media (max-width: 720px) {
		.platform,
		.row {
			flex-direction: column;
			gap: 16px;
		}
		.actions {
			align-items: flex-start;
		}
		.meta p {
			max-width: none;
		}
	}
</style>
