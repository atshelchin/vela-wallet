/**
 * Spec 110 I4 — the core's every decision about an AirKeys owner
 * (`vela_core::airkeys`), JSON in and out, typed for the web, and the core's
 * Lumen Code sender and reader (`vela_core::lumen`, B47). Callable once
 * `loadCore()` has resolved, like every kernel. Nothing here decides.
 */
import * as wasm from '../../../../../../rust/pkg-web/vela_core.js';

/** An EVM account of an AirKeys phone: its number and its address as the phone spells it. */
export interface AirKeysAccount {
	index: number;
	address: string;
}

/** A request on screen (`airkeys::Pending`), kept until its answer is taken or the wait ends. */
export interface AirKeysPending {
	id: string;
	from: AirKeysAccount;
	chainId: number;
	safe: string;
	safeTxHash: string;
	/** The eight digits the phone (and Elume) show. */
	digits: string;
	/** The exact bytes of `airkeys-evm-sign.json`. */
	request: string;
}

/** Why a filmed file was not taken: one line each, and filming goes on (B43). */
export type AirKeysDrop = 'not_an_answer' | 'other_request' | 'no_match';

/** What one filmed file is to the request on screen. */
export type AirKeysFilmed =
	| { kind: 'approved'; approval: { owner: string; signature: string } }
	| { kind: 'dropped'; why: AirKeysDrop };

/** Why no request was made. */
export type AirKeysAskError =
	| { kind: 'too_large'; bytes: number }
	| { kind: 'random' | 'account' | 'mismatch' }
	| { kind: 'transaction' | 'malformed'; detail: string };

/** What a filmed file gave the "Scan AirKeys" screen. */
export type AirKeysAccountsRead = { ok: AirKeysAccount[] } | { error: 'not_accounts' | 'no_evm' };

interface Constants {
	requestFile: string;
	maxMessage: number;
	maxFilmed: number;
	waitMs: number;
	keptKey: string;
}

let constants: Constants | null = null;
/** The request's file name, the limits, the wait and the kept accounts' key. */
export function airkeysConstants(): Constants {
	return (constants ??= JSON.parse(wasm.airkeysConstants()) as Constants);
}

/** The EVM accounts of a filmed `accounts` code (AirKeys §4), read strictly. */
export function readAccounts(bytes: Uint8Array): AirKeysAccountsRead {
	return JSON.parse(wasm.airkeysReadAccounts(bytes)) as AirKeysAccountsRead;
}

/**
 * The `evm-sign` request asking `from` to approve `tx` (the machine's SafeTx)
 * on `safe`, its id made of 16 fresh random bytes.
 */
export function ask(
	from: AirKeysAccount,
	chainId: number,
	safe: string,
	tx: unknown
): { ok: AirKeysPending } | { error: AirKeysAskError } {
	const random = crypto.getRandomValues(new Uint8Array(16));
	return JSON.parse(
		wasm.airkeysAsk(random, JSON.stringify(from), chainId, safe, JSON.stringify(tx))
	) as { ok: AirKeysPending } | { error: AirKeysAskError };
}

/** One filmed file judged against the request on screen (by its content, not its name). */
export function judge(pending: AirKeysPending, bytes: Uint8Array): AirKeysFilmed {
	const out = JSON.parse(wasm.airkeysJudge(JSON.stringify(pending), bytes)) as {
		ok?: AirKeysFilmed;
	};
	return out.ok ?? { kind: 'dropped', why: 'not_an_answer' };
}

/** A Lumen Code speed (CHANNELS §3.1): the same cells, another frame rate. */
export type LumenSpeed = 'slow' | 'fast' | 'ultra';
export const SPEEDS: readonly LumenSpeed[] = ['slow', 'fast', 'ultra'];

/** The request as its code: the reference sender's low density at every size (B45). */
export function senderFor(pending: AirKeysPending, speed: LumenSpeed): wasm.LumenSender {
	const seed = crypto.getRandomValues(new Uint32Array(1))[0];
	return wasm.airkeysSender(JSON.stringify(pending), speed, seed);
}

/** Any file as a code at the reference density (tests, boards). */
export function senderOf(name: string, bytes: Uint8Array, speed: LumenSpeed): wasm.LumenSender {
	const seed = crypto.getRandomValues(new Uint32Array(1))[0];
	return new wasm.LumenSender(name, bytes, speed, seed, true);
}

/** The camera's reader for an AirKeys code: a transfer over 64 KiB is refused unread. */
export function receiver(): wasm.LumenReceiver {
	return wasm.airkeysReceiver();
}

export type {
	LumenSender,
	LumenReceiver,
	LumenFrame
} from '../../../../../../rust/pkg-web/vela_core.js';

/** What the reader said of one picture. */
export interface LumenReading {
	located: boolean;
	corners: [number, number][] | null;
	received: number;
	needed: number;
	refused: boolean;
	tip: { kind: 'cells'; closer: boolean; turn: boolean } | { kind: 'slower'; fast: boolean } | null;
	/** The name of a file this picture completed (its bytes: `takeFile()`). */
	file: string | null;
}

// ---------------------------------------------------------------- the accounts this device learned (B41)

function stored(): string | undefined {
	try {
		return localStorage.getItem(airkeysConstants().keptKey) ?? undefined;
	} catch {
		return undefined;
	}
}

/** Every AirKeys account this device learned, oldest first. */
export function keptAccounts(): AirKeysAccount[] {
	return JSON.parse(wasm.airkeysKept(stored())) as AirKeysAccount[];
}

/** The account this device learned for `address`, if any (only then is "Approve with AirKeys" offered). */
export function keptFor(address: string): AirKeysAccount | null {
	return JSON.parse(wasm.airkeysKeptFor(stored(), address)) as AirKeysAccount | null;
}

/** Keep `learned` on this device (labels, never authority). */
export function keep(learned: AirKeysAccount[]): void {
	try {
		localStorage.setItem(
			airkeysConstants().keptKey,
			wasm.airkeysKeep(stored(), JSON.stringify(learned))
		);
	} catch {
		// storage refused: nothing kept, nothing offered later
	}
}
