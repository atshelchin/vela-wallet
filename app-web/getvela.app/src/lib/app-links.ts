/**
 * Where this site sends people to get Vela: the web wallet, untagged — the
 * wallet collects no usage statistics (spec 111 D10), so a campaign tag on
 * the link would be read by nobody. The browser extension is downloaded from
 * this site (`/download/<platform>`).
 *
 * There are no store links, and there will be none: an app store must never
 * be a precondition for a person to reach their assets (spec 111 D8). Vela has
 * no phone apps, and the extension is distributed by Vela itself, not through
 * the Chrome Web Store.
 */

export const WEB_WALLET = 'https://wallet.getvela.app/';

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
