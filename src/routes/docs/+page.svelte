<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Code from '#lib/ui/Code.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import SandboxBadge from '#lib/ui/SandboxBadge.svelte';
	import { BASIS, BASIS_ORDER } from '#lib/ui/basis.ts';
	import Rich from '#lib/ui/Rich.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Seo from '#lib/seo/Seo.svelte';
	import { breadcrumbs } from '#lib/seo/jsonld.ts';
	import { getConfig, type ApiError } from '#lib/account/api.ts';
	import ApiErrorLine from '#lib/ui/ApiErrorLine.svelte';
	import type { Config } from '#lib/account/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const origin = $derived(data.origin);
	let config: Config | null = $state(null);
	let configError: ApiError | null = $state(null);
	onMount(async () => {
		const answer = await getConfig();
		if (answer.ok) config = answer.data;
		else configError = answer;
	});

	const t = $derived(i18n.t);
	/**
	 * The console line that logs what a page asks its injected wallet (code, never translated): for
	 * developers on their own machine only (D4, round u23; the user guide never offers it).
	 */
	const CAPTURE =
		'const p=window.ethereum,o=p.request.bind(p);p.request=a=>{console.log(JSON.stringify(a));return o(a)}';
	const toc = $derived([
		['evidence', t.docs.toc.evidence],
		['deep-link', t.docs.toc.deepLink],
		['capture', t.docs.toc.capture],
		['embed', t.docs.toc.embed],
		['api', t.docs.toc.api],
		['x402', t.docs.toc.x402],
		['errors', t.docs.toc.errors]
	] as const);
	// The API's own document (OpenAPI), read at build time: examples and errors cannot drift.
	const ERRORS = $derived(
		data.api.errors.map((e) => ({
			status: e.status,
			code: /^[a-z_]+/.exec(e.description)?.[0] ?? e.description,
			note: e.description
		}))
	);
	const errorText = (code: string, note: string) =>
		t.docs.errors[code as keyof typeof t.docs.errors] ?? note;

	const inspectCurl = $derived(`curl -s ${origin}/api/v1/inspect \\
  -H 'authorization: Bearer <sub3 session token>' \\
  -H 'content-type: application/json' \\
  -d '{
    "request": {
      "method": "eth_sendTransaction",
      "params": [{
        "from": "0x45470961fb25789654fcfc391baf77019051ef78",
        "to": "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        "data": "0x095ea7b3…",
        "chainId": "0x1"
      }]
    },
    "at": "latest"
  }'`);

	const inspectResponse = $derived(data.api.inspectResponse);

	const explainCurl = $derived(`curl -s ${origin}/api/v1/explain \\
  -H 'authorization: Bearer <sub3 session token>' \\
  -H 'content-type: application/json' \\
  -d '{ "report": <report from /inspect or the browser>, "locale": "en" }'`);

	const explanationShape = $derived(data.api.explainResponse);

	const deepLink =
		$derived(`// {request, chain?, at?, appData?} as JSON, UTF-8, base64url, in the fragment.
const payload = {
  request: requestText,        // the JSON-RPC request; its exact text keeps numbers exact
  chain: "1",                  // optional: only if the request names no chain
  at: "0x13f3…51d2c9",         // optional: a block number, or a tx hash (state just before it)
};
const bytes = new TextEncoder().encode(JSON.stringify(payload));
const b64 = btoa(String.fromCharCode(...bytes))
  .replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
const url = "${origin}/inspect#r=" + b64;`);

	const embedSnippet = $derived(
		`<iframe id="elume" src="${origin}/embed" title="Elume report"
        style="width:100%;height:720px;border:0"></iframe>
<script>
  const frame = document.getElementById("elume");
  addEventListener("message", (event) => {
    if (event.origin !== "${origin}") return;
    const message = event.data;
    if (message.type === "elume:ready") {
      frame.contentWindow.postMessage(
        { type: "elume:inspect", request: requestText, chain: "1" },
        "${origin}"
      );
    }
    if (message.type === "elume:resize") frame.style.height = message.height + "px";
    if (message.type === "elume:report") console.log(message.report); // the core's result
  });
<` + `/script>`
	);
</script>

<Seo
	title={t.docs.metaTitle}
	description={t.docs.description}
	jsonld={[breadcrumbs(i18n.tag, [{ name: 'Elume', path: '/' }, { name: t.nav.docs }])]}
/>

<main id="main" class="container docs">
	<header class="head">
		<p class="eyebrow">{t.docs.eyebrow}</p>
		<h1>{t.docs.title}</h1>
		<p class="lede"><Rich text={t.docs.lede} /></p>
		<p class="links">
			<a href={resolve('/llms.txt')}><code>/llms.txt</code></a>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a server endpoint, not a page -->
			<a href={`${origin}/api/v1/openapi.json`}><code>/api/v1/openapi.json</code></a>
		</p>
		<p class="shortcut muted">{t.docs.shortcut}</p>
	</header>

	<div class="layout">
		<nav class="toc" aria-label={t.docs.onPage}>
			<p class="eyebrow">{t.docs.onPage}</p>
			<ol>
				{#each toc as [id, title] (id)}
					<li><a href="#{id}">{title}</a></li>
				{/each}
			</ol>
		</nav>

		<article class="prose">
			<section id="evidence" aria-labelledby="evidence-h">
				<h2 id="evidence-h">{t.docs.toc.evidence}</h2>
				<p><Rich text={t.docs.evidenceText} /></p>
				<dl class="bases">
					{#each BASIS_ORDER as kind (kind)}
						<div data-basis={kind}>
							<dt><span class="chip"><Icon name={BASIS[kind].icon} size={13} />{kind}</span></dt>
							<dd>{t.basis.meaning[kind]}</dd>
						</div>
					{/each}
				</dl>
				<ul>
					{#each t.docs.evidencePoints as point (point)}<li><Rich text={point} /></li>{/each}
				</ul>
			</section>

			<div class="server" aria-live="polite">
				<span class="eyebrow">{t.docs.server}</span>
				{#if config}
					<span class="pill"
						>{t.docs.billing}{t.docs.colon}<strong>{t.docs.billingMode[config.billing]}</strong
						></span
					>
					{#if config.billing === 'sandbox'}<SandboxBadge />{/if}
					<span class="pill"
						>{t.docs.aiAvailable}{t.docs.colon}<strong
							>{config.ai.enabled ? t.docs.available : t.docs.notConfigured}</strong
						></span
					>
					<span class="pill">{t.docs.prices(config.prices.perRequest)}</span>
				{:else if configError}
					<span class="pill" data-testid="docs-api-error"
						>{t.docs.notAvailable}<ApiErrorLine error={configError} /></span
					>
				{:else}
					<span class="skeleton" style:width="16rem"></span>
				{/if}
			</div>

			<section id="deep-link" aria-labelledby="deep-link-h">
				<h2 id="deep-link-h">{t.docs.toc.deepLink}</h2>
				<p><Rich text={t.docs.deepLinkText} /></p>
				<Code title={t.docs.deepLinkCode} lang="js" code={deepLink} />
			</section>

			<section id="capture" aria-labelledby="capture-h">
				<h2 id="capture-h">{t.docs.toc.capture}</h2>
				<p><Rich text={t.docs.captureText} /></p>
				<Code title={t.docs.captureCode} lang="js" code={CAPTURE} />
				<ul>
					{#each t.docs.captureCaveats as c (c)}<li>{c}</li>{/each}
				</ul>
			</section>

			<section id="embed" aria-labelledby="embed-h">
				<h2 id="embed-h">{t.docs.toc.embed}</h2>
				<p><Rich text={t.docs.embedText} /></p>
				<Code title={t.docs.embedCode} lang="html" code={embedSnippet} />
				<table class="data">
					<thead
						><tr
							><th>{t.docs.embedTable.message}</th><th>{t.docs.embedTable.direction}</th><th
								>{t.docs.embedTable.body}</th
							></tr
						></thead
					>
					<tbody>
						<tr
							><td><code>elume:inspect</code></td><td>{t.docs.embedTable.toFrame}</td><td
								><Rich text={t.docs.embedTable.inspect} /></td
							></tr
						>
						<tr
							><td><code>elume:ready</code></td><td>{t.docs.embedTable.fromFrame}</td><td
								>{t.docs.embedTable.ready}</td
							></tr
						>
						<tr
							><td><code>elume:report</code></td><td>{t.docs.embedTable.fromFrame}</td><td
								><Rich text={t.docs.embedTable.report} /></td
							></tr
						>
						<tr
							><td><code>elume:resize</code></td><td>{t.docs.embedTable.fromFrame}</td><td
								><Rich text={t.docs.embedTable.resize} /></td
							></tr
						>
					</tbody>
				</table>
				<p class="small muted"><Rich text={t.docs.embedNote} /></p>
			</section>

			<section id="api" aria-labelledby="api-h">
				<h2 id="api-h">{t.docs.toc.api}</h2>
				<p><Rich text={t.docs.apiText} /></p>
				<div class="config-note">
					<Icon name="info" size={15} />
					<p>
						<strong>{t.docs.configNoteStrong}</strong>{t.docs.sentenceGap}<Rich
							text={t.docs.configNote}
						/>
					</p>
				</div>

				<table class="data endpoints">
					<thead
						><tr
							><th>{t.docs.endpoints.endpoint}</th><th>{t.docs.endpoints.auth}</th><th
								>{t.docs.endpoints.what}</th
							></tr
						></thead
					>
					<tbody>
						<tr
							><td><code>GET /api/v1/config</code></td><td>{t.docs.endpoints.public}</td><td
								>{t.docs.endpoints.config}</td
							></tr
						>
						<tr
							><td><code>POST /api/v1/inspect</code></td><td>{t.docs.endpoints.bearerOrX402}</td><td
								><Rich text={t.docs.endpoints.inspect} /></td
							></tr
						>
						<tr
							><td><code>POST /api/v1/explain</code></td><td>{t.docs.endpoints.bearer}</td><td
								>{t.docs.endpoints.explain}</td
							></tr
						>
						<tr
							><td><code>GET /api/v1/account</code></td><td>{t.docs.endpoints.bearer}</td><td
								>{t.docs.endpoints.account}</td
							></tr
						>
						<tr
							><td><code>GET /api/v1/openapi.json</code></td><td>{t.docs.endpoints.public}</td><td
								>{t.docs.endpoints.openapi}</td
							></tr
						>
					</tbody>
				</table>

				<h3>{t.docs.inspectTitle}</h3>
				<p><Rich text={t.docs.inspectText} /></p>
				<Code title={t.docs.request} lang="sh" code={inspectCurl} />
				<Code title="200" lang="json" code={inspectResponse} />
				<p><Rich text={t.docs.deadline} /></p>

				<h3>{t.docs.explainTitle}</h3>
				<Code title={t.docs.request} lang="sh" code={explainCurl} />
				<Code title="200" lang="json" code={explanationShape} />

				<h3>{t.docs.signInTitle}</h3>
				<p><Rich text={t.docs.signInText} /></p>
			</section>

			<section id="x402" aria-labelledby="x402-h">
				<h2 id="x402-h">{t.docs.toc.x402}</h2>
				<p><Rich text={t.docs.x402Cost(config?.prices.perRequest ?? 1)} /></p>
				<ol class="steps">
					{#each t.docs.x402Steps as step (step)}<li><Rich text={step} /></li>{/each}
				</ol>
				<p><Rich text={t.docs.x402More} /></p>
			</section>

			<section id="errors" aria-labelledby="errors-h">
				<h2 id="errors-h">{t.docs.toc.errors}</h2>
				<p><Rich text={t.docs.errorsShape} /></p>
				<table class="data">
					<thead
						><tr
							><th>{t.docs.errorCols.status}</th><th>{t.docs.errorCols.code}</th><th
								>{t.docs.errorCols.meaning}</th
							></tr
						></thead
					>
					<tbody>
						{#each ERRORS as e (e.status)}
							<tr
								><td>{e.status}</td><td
									><code>{e.code}{e.code === 'not_configured' ? ' / upstream' : ''}</code></td
								><td><Rich text={errorText(e.code, e.note)} /></td></tr
							>
						{/each}
					</tbody>
				</table>
			</section>
		</article>
	</div>
</main>

<style>
	.docs {
		padding-top: var(--space-6);
		padding-bottom: var(--space-8);
	}
	.head {
		display: grid;
		gap: var(--space-3);
		max-width: 50rem;
		margin-bottom: var(--space-7);
	}
	h1 {
		font-size: var(--text-3xl);
		font-weight: 720;
		letter-spacing: -0.035em;
	}
	.lede {
		font-size: var(--text-md);
		color: var(--ink-2);
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
	}
	.server {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	.shortcut {
		font-size: var(--text-sm);
	}

	.pill {
		padding: 0.15rem 0.6rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.layout {
		display: grid;
		grid-template-columns: 13rem minmax(0, 1fr);
		gap: var(--space-7);
		align-items: start;
	}
	.toc {
		position: sticky;
		top: 5rem;
		display: grid;
		gap: var(--space-2);
	}
	.toc ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.15rem;
		border-left: 1px solid var(--line);
	}
	.toc a {
		display: block;
		padding: 0.3rem 0.8rem;
		margin-left: -1px;
		border-left: 2px solid transparent;
		color: var(--ink-2);
		font-size: var(--text-sm);
		text-decoration: none;
	}
	.toc a:hover {
		color: var(--ink);
		border-left-color: var(--line-strong);
	}
	.prose {
		max-width: 50rem;
		min-width: 0;
		display: grid;
		gap: var(--space-8);
	}
	.prose section {
		display: grid;
		gap: var(--space-3);
		scroll-margin-top: 5rem;
		min-width: 0;
	}
	.prose h2 {
		font-size: var(--text-xl);
		font-weight: 680;
		letter-spacing: -0.02em;
		padding-bottom: var(--space-2);
		border-bottom: 1px solid var(--line);
	}
	.prose h3 {
		margin-top: var(--space-4);
		font-size: var(--text-md);
	}
	.prose p,
	.prose li {
		color: var(--ink-2);
		line-height: 1.65;
	}
	.prose ul,
	.prose ol {
		margin: 0;
		padding-left: 1.2rem;
		display: grid;
		gap: var(--space-2);
	}
	.prose code {
		padding: 0.05rem 0.3rem;
		border-radius: 0.25rem;
		background: var(--surface-2);
		color: var(--ink);
		font-size: 0.86em;
	}
	.small {
		font-size: var(--text-sm);
	}
	.bases {
		margin: var(--space-2) 0;
		display: grid;
		border-top: 1px solid var(--line);
	}
	.bases div {
		display: grid;
		grid-template-columns: 9.5rem minmax(0, 1fr);
		gap: var(--space-4);
		align-items: baseline;
		padding: var(--space-3) 0;
		border-bottom: 1px solid var(--line);
	}
	.bases dd {
		margin: 0;
		color: var(--ink-2);
	}
	.chip {
		--c: var(--basis-inference);
		--bg: var(--basis-inference-bg);
		--ln: var(--basis-inference-line);
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.05rem 0.5rem 0.05rem 0.4rem;
		border: 1px solid var(--ln);
		border-radius: 999px;
		background: var(--bg);
		color: var(--c);
		font-size: var(--text-sm);
		font-weight: 600;
	}
	[data-basis='Verified'] .chip {
		--c: var(--basis-verified);
		--bg: var(--basis-verified-bg);
		--ln: var(--basis-verified-line);
	}
	[data-basis='Rpc'] .chip {
		--c: var(--basis-rpc);
		--bg: var(--basis-rpc-bg);
		--ln: var(--basis-rpc-line);
	}
	[data-basis='Claim'] .chip {
		--c: var(--basis-claim);
		--bg: var(--basis-claim-bg);
		--ln: var(--basis-claim-line);
	}
	[data-basis='Simulated'] .chip {
		--c: var(--basis-simulated);
		--bg: var(--basis-simulated-bg);
		--ln: var(--basis-simulated-line);
	}
	[data-basis='Inference'] .chip {
		border-style: dashed;
	}
	[data-basis='Inconclusive'] .chip {
		--c: var(--basis-inconclusive);
		--bg: var(--basis-inconclusive-bg);
		--ln: var(--basis-inconclusive-line);
		border-style: dotted;
		border-width: 1.5px;
	}
	.config-note {
		display: flex;
		gap: var(--space-3);
		padding: var(--space-4);
		border: 1px solid var(--line-strong);
		border-left: 3px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
	}
	.config-note :global(.icon) {
		margin-top: 0.25rem;
		color: var(--accent);
	}
	.endpoints td:first-child {
		white-space: nowrap;
	}
	.steps li::marker {
		font-weight: 700;
		color: var(--ink);
	}
	@media (max-width: 56rem) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.toc {
			position: static;
		}
		.bases div {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--space-2);
		}
		.endpoints td:first-child {
			white-space: normal;
		}
	}
</style>
