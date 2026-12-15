/**
 * Canonical production origin for absolute URLs (hreflang/canonical need
 * fully-qualified hrefs at prerender time).
 *
 * The web wallet is served at `wallet.getvela.app` — the host the iOS and
 * Android pay-link parsers and the repository README already name.
 */
export const SITE_ORIGIN = 'https://wallet.getvela.app';
