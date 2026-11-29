/**
 * Spec 110 D3 on the web: recovery — the one way to sign outside SignThis,
 * for when no accepted SignThis can be had for `getvela.app`.
 *
 * Three parts, and none of them is this shell's to decide:
 *
 * 1. **What was seen** ({@link reportTry}): every try of the web page's
 *    check (`signthis-handoff.svelte.ts` `prepareSignThis`) is reported to
 *    the core as facts — the hash of what came back or nothing, whether the
 *    fetch ended, whether a host the wallet already talks to answered then
 *    ({@link probeOtherHost}: the web wallet's own origin; in the Chrome
 *    extension, whose origin is local, the networks the wallet already
 *    reads), and what the SignThis extension's page served. The core reads
 *    them by its own pins and keeps them in its own memory
 *    (`signThisRecoveryReport`); it answers whether recovery may be offered.
 *    Nothing is written to storage, and nothing in storage is read.
 * 2. **The offer, and the person's choice** ({@link chooseRecovery}): the
 *    sheet whose door failed shows the offer only when the core says so for
 *    that signature (`signThisRecoveryOffered`), and the person takes it —
 *    for that sheet only, in memory. The wallet never takes it by itself.
 * 3. **The route** (`signthis-route.ts` `routeHere` → `signingRouteWebNow`):
 *    `recovery` only when the person chose it AND the core's tries still say
 *    no accepted SignThis can be had, at that moment; never for a key
 *    ceremony. The core answers again on every request: once SignThis
 *    answers a check, the route is SignThis, chosen or not.
 */
import {
	signThisRecoveryReport,
	signThisRecoveryStanding,
	type SignThisObservation,
	type SignThisRecoveryStanding
} from '#lib/core/kernels.ts';

class SignThisRecovery {
	/** Moved on every report and every choice: what reads the route reads it again. */
	version = $state(0);
	/** What the core said last. */
	standing = $state<SignThisRecoveryStanding | null>(null);
	/**
	 * The sheet the person chose recovery on — its own key (`sign:<request
	 * id>`, `send`, `proposal:<id>`), `null` for none. In memory only.
	 */
	chosenFor = $state<string | null>(null);
}

export const signThisRecovery = new SignThisRecovery();

/** Tell the core what one try saw, at `nowMs`. */
export function reportTry(observation: SignThisObservation, nowMs: number): void {
	try {
		signThisRecovery.standing = signThisRecoveryReport(observation, nowMs);
	} catch {
		// A core that would not read it counts nothing.
	}
	signThisRecovery.version += 1;
}

/** What stands now, from the tries reported. */
export function recoveryStanding(nowMs: number): SignThisRecoveryStanding | null {
	try {
		return signThisRecoveryStanding(nowMs);
	} catch {
		return null;
	}
}

/**
 * The person took the offer on the sheet `key`. The core still decides, on
 * each request, whether that gives recovery (`signingRouteWebNow`).
 */
export function chooseRecovery(key: string): void {
	signThisRecovery.chosenFor = key;
	signThisRecovery.version += 1;
}

/** The sheet `key` went (or any sheet, with no key): its choice goes with it. */
export function forgetRecoveryChoice(key?: string): void {
	if (signThisRecovery.chosenFor === null) return;
	if (key !== undefined && signThisRecovery.chosenFor !== key) return;
	signThisRecovery.chosenFor = null;
	signThisRecovery.version += 1;
}

/**
 * The sheet `key` is the one on screen now: a choice made on any other sheet
 * goes — a request that arrives over a confirm in recovery never inherits
 * that confirm's choice ("the wallet never enters it by itself").
 */
export function recoveryOnlyFor(key: string): void {
	if (signThisRecovery.chosenFor !== null && signThisRecovery.chosenFor !== key) {
		forgetRecoveryChoice();
	}
}

/** Whether the person chose recovery on the sheet on screen. Reactive. */
export function recoveryChosen(): boolean {
	return signThisRecovery.chosenFor !== null;
}

/**
 * Did a host the wallet already talks to answer just now? No new host and no
 * new permission: the web wallet asks its own origin for `robots.txt`; the
 * Chrome extension, whose own origin is its package on this disk, asks one
 * of the networks it already reads for its latest block. Bounded by `ms`.
 */
export async function probeOtherHost(ms = 8_000): Promise<boolean> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), ms);
	try {
		if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
			const response = await fetch(`${location.origin}/robots.txt`, {
				cache: 'no-store',
				credentials: 'omit',
				redirect: 'error',
				signal: controller.signal
			});
			return response.ok;
		}
		const { poolRpcCall } = await import('#lib/services/rpc-pool.ts');
		const answer = await Promise.race([
			poolRpcCall('eth_blockNumber', [], 1),
			new Promise<null>((resolve) =>
				controller.signal.addEventListener('abort', () => resolve(null))
			)
		]);
		return typeof answer?.result === 'string';
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
	}
}
