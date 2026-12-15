<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
	import SiteFooter from '#lib/components/SiteFooter.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import TranslationNotice from '#lib/components/TranslationNotice.svelte';
	import { pathFor } from '#lib/i18n/locales.ts';
	import { localHref } from '#lib/i18n/links.ts';
	import { WEB_WALLET, rybbitEvent } from '#lib/app-links.ts';
	import { catalog, namespaceState, translatedLocales } from '#lib/i18n/resolve.ts';
	import type { PageData } from './$types';

	/**
	 * "Get Vela" — the page the hero's first button opens.
	 *
	 * Vela is the web wallet (spec 111 D15): nothing to install, no store, no
	 * app and no extension of its own. What a person may add is optional and
	 * not Vela's: SignThis's own Chrome extension, the signing path that does
	 * not need `getvela.app` to answer (principle 4.5). Its install steps are a
	 * docs page; `#extension` stays the anchor of that row, because old pages
	 * and the retired extension's notice link to it.
	 */
	let { data }: { data: PageData } = $props();

	const m = $derived(catalog(data.locale));
	// Not `state`: that name would shadow the `$state` rune.
	const translation = $derived(namespaceState('getStarted', data.locale));
	const alternates = $derived(translatedLocales('getStarted'));

	// The website's own click count names the button (the wallet counts nothing).
	const WEB_WALLET_LOCATION = 'get-started-web';
</script>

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

		<!-- Optional, and not Vela's: SignThis's own extension (spec 111 D15).
		     `#extension` is linked from old pages and the retired extension's
		     notice: keep the id. -->
		<li class="platform" id="extension">
			<div class="meta">
				<div class="line">
					<h2>{m.getStarted.platforms.extension.title}</h2>
					<span class="systems">{m.getStarted.platforms.extension.systems}</span>
				</div>
				<p>{m.getStarted.platforms.extension.blurb}</p>
			</div>
			<div class="actions">
				<a
					class="btn btn-secondary"
					href={localHref(data.locale, '/docs/signthis-extension')}
					data-rybbit-event="cta_click"
					data-rybbit-prop-location="get-started-signthis-extension"
				>
					{m.getStarted.platforms.extension.action}
				</a>
			</div>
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
	:global(html[lang^='zh']) .tag {
		text-transform: none;
		letter-spacing: 0.02em;
	}

	.btn-secondary {
		border: 1px solid var(--border);
		color: var(--text);
	}
	.btn-secondary:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	.note {
		margin-top: 28px;
		color: var(--text-muted);
		font-size: max(0.85rem, var(--floor-note));
		line-height: 1.7;
		max-width: 62ch;
	}

	@media (max-width: 720px) {
		.platform {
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
