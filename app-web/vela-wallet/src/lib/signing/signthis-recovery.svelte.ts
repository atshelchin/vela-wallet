/**
 * Spec 110 D3, D14, D15 on the web: **Recovery mode** — a setting the person
 * turns on by hand, and the reminder that it exists.
 *
 * - **The setting** ({@link recoveryMode}): off by default; when on, the rpId
 *   it signs for (`getvela.app` unless the person set another domain, D15).
 *   Stored where the wallet keeps its other settings (localStorage, the
 *   core's key `vela.recoveryMode`), and read by the core
 *   (`recoveryMode(raw)`): anything but a domain as the core writes it reads
 *   as off. Nothing else turns it on — not a try, a count, a request, the
 *   account record, a venue or the parallel-space flag — and nothing here
 *   turns it off: the person does.
 * - **The route** (`signthis-route.ts` `routeHere` → the core's
 *   `signingRouteWebNow`): with the mode on, a signature for value by an
 *   account whose passkeys are under its rpId is made in Vela, from the full
 *   sheet, with the wallet's own passkey call for that rpId — where this
 *   shell can name it: Vela's Chrome extension for any rpId, the web wallet
 *   only for the rpId of the domain it is served from ({@link anyRpHere}).
 * - **The reminder** ({@link reportTry}): every try of the web page's check
 *   is reported to the core as facts — the hash or nothing, whether the
 *   fetch ended, whether another host the wallet already talks to answered,
 *   what the SignThis extension served. The core says whether the failure
 *   sheet may remind the person of the setting (three spaced failures…), and
 *   whether SignThis is back ({@link signThisBack}), for the reminder that
 *   the mode can be turned off.
 */
import {
	recoveryMode as coreRecoveryMode,
	recoveryModeKey,
	signThisReminder,
	signThisTryReport,
	type SignThisObservation,
	type SignThisReminder
} from '#lib/core/kernels.ts';
import { isPackagedApp } from '#lib/extension/page-url.ts';
import { SIGNING_SURFACE } from './surface';

const OFF = 'off';
/**
 * The core's key (`prefs::keys::RECOVERY_MODE`), for a screen that reads the
 * setting before the core is aboard; a test holds it equal to the core's.
 */
export const RECOVERY_MODE_KEY = 'vela.recoveryMode';

class RecoveryMode {
	/** Bumped on every change here or in another tab / window of this origin. */
	#version = $state(0);
	/** A choice made this visit, kept where storage refuses it (`undefined`: none). */
	#chosen: string | null | undefined = undefined;
	#listening = false;
	#loading = false;

	/**
	 * The core reads the setting; a screen that has not loaded it yet (the
	 * welcome screen) loads it here, and reads again once it is aboard — so
	 * the mark is never missing while the mode is on.
	 */
	#loadCore(): void {
		if (this.#loading || typeof window === 'undefined') return;
		this.#loading = true;
		void import('#lib/core/client.ts')
			.then(({ loadCore }) => loadCore())
			.then(() => {
				this.#version += 1;
			})
			.catch(() => {
				this.#loading = false;
			});
	}

	#listen(): void {
		if (this.#listening || typeof window === 'undefined' || !window.addEventListener) return;
		this.#listening = true;
		window.addEventListener('storage', (event) => {
			if (event.key !== null && event.key !== safeKey()) return;
			// Another document changed it: storage is the truth again.
			this.#chosen = undefined;
			this.#version += 1;
		});
	}

	/** The stored value as it is (`null`: none) — the core reads it, never this file. */
	raw(): string | null {
		void this.#version;
		this.#listen();
		if (this.#chosen !== undefined) return this.#chosen ?? OFF;
		if (typeof localStorage === 'undefined') return null;
		const key = safeKey();
		if (key === null) return null;
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	}

	/** The rpId it signs for, `null` when off (reactive): the core's reading. */
	rpId(): string | null {
		const raw = this.raw();
		// Nothing stored, or `off`: off, without asking the core (a screen that
		// has not loaded it — the welcome screen — need not load it for this).
		if (raw === null || raw === OFF) return null;
		try {
			return coreRecoveryMode(raw);
		} catch {
			// The core is not aboard yet: off until it reads the value.
			this.#loadCore();
			return null;
		}
	}

	on(): boolean {
		return this.rpId() !== null;
	}

	/** Read again (the core just came aboard). */
	refresh(): void {
		this.#version += 1;
	}

	/** Forget a choice held for this visit only (tests: storage is the truth again). */
	forgetVisit(): void {
		this.#chosen = undefined;
		this.#version += 1;
	}

	/** Turn it on for `rpId` (already the core's spelling), or off (`null`). */
	set(rpId: string | null): void {
		this.#chosen = rpId;
		this.#version += 1;
		const key = safeKey();
		if (typeof localStorage === 'undefined' || key === null) return;
		try {
			localStorage.setItem(key, rpId ?? OFF);
		} catch {
			/* Blocked storage: the choice holds for this visit (`#chosen`). */
		}
	}
}

/** The core's key; before the core is aboard, the same key as held here. */
function safeKey(): string | null {
	try {
		return recoveryModeKey();
	} catch {
		return RECOVERY_MODE_KEY;
	}
}

export const recoveryMode = new RecoveryMode();

/**
 * Whether this shell's own passkey call can name any rpId: Vela's Chrome
 * extension (it holds every host's permission). The web wallet can name only
 * the rpId of the domain it is served from; the Safari package none.
 */
export function anyRpHere(): boolean {
	return isPackagedApp() && SIGNING_SURFACE !== 'safari_extension';
}

class Tries {
	/** Moved on every report: what reads the reminder reads it again. */
	version = $state(0);
	/** What the core said last. */
	reminder = $state<SignThisReminder | null>(null);
}

export const signThisTries = new Tries();

/** Tell the core what one try saw, at `nowMs`. */
export function reportTry(observation: SignThisObservation, nowMs: number): void {
	try {
		signThisTries.reminder = signThisTryReport(observation, nowMs);
	} catch {
		// A core that would not read it counts nothing.
	}
	signThisTries.version += 1;
}

/** Whether the reminder is due now, from the tries reported. */
export function reminderNow(nowMs: number): SignThisReminder | null {
	try {
		return signThisReminder(nowMs);
	} catch {
		return null;
	}
}

/** The last try found an accepted SignThis: it is back (reactive). */
export function signThisBack(): boolean {
	const reminder = signThisTries.reminder;
	return reminder?.state === 'quiet' && reminder.quiet.why === 'answers';
}

/** The setting's own screen, wherever it is opened from (Settings, a reminder). */
class RecoveryModeSheet {
	open = $state(false);
}

export const recoveryModeSheet = new RecoveryModeSheet();

export function openRecoveryMode(): void {
	recoveryModeSheet.open = true;
}

export function closeRecoveryMode(): void {
	recoveryModeSheet.open = false;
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
