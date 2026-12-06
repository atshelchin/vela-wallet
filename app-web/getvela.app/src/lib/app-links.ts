/**
 * Where this site sends people to get Vela, with the campaign tags that let
 * the place count the visit as coming from here.
 *
 * The web wallet (`wallet.getvela.app`) reads `utm_source=getvela.app`,
 * `utm_medium=site`, `utm_campaign=<location>` and reports them with its own
 * usage statistics, so a visit sent from a button here can be followed into
 * the wallet. The desktop app and the browser extension are downloaded from
 * this site (`/download/<platform>`).
 *
 * There are no store links, and there will be none: an app store must never
 * be a precondition for a person to reach their assets (spec 111 D8). Vela has
 * no phone apps, and the extension is distributed by Vela itself, not through
 * the Chrome Web Store.
 */

export const WEB_WALLET = 'https://wallet.getvela.app/';

/** The web wallet, tagged with the place on this site that linked to it. */
export function webWalletLink(location: string): string {
	const query = new URLSearchParams({
		utm_source: 'getvela.app',
		utm_medium: 'site',
		utm_campaign: location
	});
	return `${WEB_WALLET}?${query}`;
}

/**
 * A named event through the page's Rybbit tag (`window.rybbit`), for a link
 * that already carries a `data-rybbit-event` of its own — Rybbit fires only
 * the nearest one, so a second event has to be sent by hand. Nothing happens
 * where the tag is not loaded (the chain-setup page).
 */
export function rybbitEvent(name: string, properties: Record<string, string>): void {
	const rybbit = (globalThis as { rybbit?: { event?: (n: string, p: object) => void } }).rybbit;
	try {
		rybbit?.event?.(name, properties);
	} catch {
		/* Analytics never breaks a link. */
	}
}
