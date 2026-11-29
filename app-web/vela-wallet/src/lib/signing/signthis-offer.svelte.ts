/**
 * Spec 110 D13, S6, B3: a web wallet that finds SignThis's Chrome extension
 * asks once per account which to use, and remembers.
 *
 * - **Finding it**: the extension's `sign.html` is fetched and hashed, and
 *   the core rules (`checkSignThisExtension` → `signThisExtensionAdmit`). A
 *   shell never compares hashes. Not there: the web page is used and
 *   nothing is said. There, at a version the core does not accept: never
 *   offered, never opened.
 * - **The offer**: for an account that signs on SignThis's web page from
 *   here, not offered before. The answer is remembered: "Use the extension"
 *   writes the account's venue (`SignThis { extension }`, through the core,
 *   which rules on it, R1); either answer marks the account offered
 *   (`vela.signthis.extensionOffered`), so it is never asked again. The
 *   person changes it later in Settings.
 * - **It disappears**: the door checks the extension when a sheet opens; gone
 *   (or no longer accepted), the web page opens, the sheet says so once, and
 *   the account goes back to the web page (`signthis-route.ts`).
 */
import { checkSignThisExtension, type FoundExtension } from './signthis-handoff.svelte';
import { signThisChannelHere } from './signthis-route';

/** Where the accounts already offered the extension are remembered. */
export const OFFERED_KEY = 'vela.signthis.extensionOffered';

class Finding {
	/** What the last look found; `unknown` before one. */
	found = $state<FoundExtension['found'] | 'unknown'>('unknown');
	/** The account the offer is shown for now. */
	offering = $state<string | null>(null);
}

export const signThisExtension = new Finding();

let looking: Promise<FoundExtension['found']> | null = null;

/** Look for the extension (once per page, unless `again`). */
export function findSignThisExtension(again = false): Promise<FoundExtension['found']> {
	if (looking !== null && !again) return looking;
	looking = checkSignThisExtension().then(
		(found) => (signThisExtension.found = found.found),
		() => (signThisExtension.found = 'absent')
	);
	return looking;
}

function offered(): string[] {
	try {
		const list = JSON.parse(localStorage.getItem(OFFERED_KEY) ?? '[]') as unknown;
		return Array.isArray(list) ? list.filter((a): a is string => typeof a === 'string') : [];
	} catch {
		return [];
	}
}

/** Remember that `address` was asked. */
export function markOffered(address: string): void {
	const all = offered();
	const key = address.toLowerCase();
	if (all.includes(key)) return;
	try {
		localStorage.setItem(OFFERED_KEY, JSON.stringify([...all, key]));
	} catch {
		/* storage refused: asked again next time, nothing worse */
	}
}

/** Whether `address` was asked already. */
export function wasOffered(address: string): boolean {
	return offered().includes(address.toLowerCase());
}

/**
 * Offer the extension to `address` if it is due: the extension found and
 * accepted, the account signing on SignThis's web page from here, and not
 * asked before.
 */
export async function maybeOffer(address: string | null | undefined): Promise<void> {
	if (!address || wasOffered(address)) return;
	if (signThisChannelHere(address, '') !== 'web') return;
	const found = await findSignThisExtension();
	if (found !== 'accepted' || wasOffered(address)) return;
	signThisExtension.offering = address;
}

/** The person answered: the extension (`true`) or the web page. */
export async function answerOffer(useExtension: boolean): Promise<void> {
	const address = signThisExtension.offering;
	signThisExtension.offering = null;
	if (address === null) return;
	markOffered(address);
	if (!useExtension) return;
	const { session } = await import('#lib/session/core/session.svelte.ts');
	session.chooseVenue(address, { type: 'signthis', channel: 'extension' });
}
