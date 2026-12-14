/**
 * Shell adapters for `elume_core::waitlist`: codecs, typed constructors, and
 * the effect handlers each environment plugs in. No business logic lives here;
 * if you find yourself writing an `if` about emails or outcomes, it belongs in
 * rust/crates/elume-core/src/waitlist/.
 */
import { BincodeDeserializer, BincodeSerializer } from './generated/waitlist/bincode/index.ts';
import * as W from './generated/waitlist/waitlist.ts';
import * as J from './generated/waitlist_join/waitlist_join.ts';
import { Shell, encodeWith, type Codec } from './shell.svelte.ts';
import { WaitlistCore, WaitlistJoinCore, loadCore } from './wasm.ts';

export type {
	JoinOutcome,
	StatusView,
	ViewModel as WaitlistView
} from './generated/waitlist/waitlist.ts';
export type { StoreResult } from './generated/waitlist_join/waitlist_join.ts';

const bincode = () => new BincodeSerializer();
const decoder = (bytes: Uint8Array) => new BincodeDeserializer(bytes);

// ---------------------------------------------------------------------------
// The browser's machine
// ---------------------------------------------------------------------------

export const WaitlistEvent = {
	emailChanged: W.eventEmailChanged,
	submit: W.eventSubmit,
	reset: W.eventReset
};

export type WaitlistShell = Shell<W.Event, W.Effect, W.ViewModel>;

/** Where the browser's machine sends a join. */
export interface WaitlistBackend {
	/** Must not throw: an unreachable server is `{ kind: 'Unavailable' }`. */
	join(email: string): Promise<W.JoinOutcome>;
}

const waitlistCodec: Codec<W.Event, W.Effect, W.ViewModel> = {
	encodeEvent: encodeWith(bincode, W.serializeEvent),
	decodeRequests: (bytes) => W.Requests.deserialize(decoder(bytes)).value,
	decodeView: (bytes) => W.ViewModel.deserialize(decoder(bytes))
};
const encodeJoinOutcome = encodeWith(bincode, W.serializeJoinOutcome);

export async function createWaitlist(backend: WaitlistBackend): Promise<WaitlistShell> {
	await loadCore();
	return new Shell(new WaitlistCore(), waitlistCodec, {
		Api: ({ value }) =>
			W.matchWaitlistApi(value, {
				Join: ({ email }) => backend.join(email).then(encodeJoinOutcome)
			})
	});
}

// ---------------------------------------------------------------------------
// The server's use case
// ---------------------------------------------------------------------------

export interface SignupStore {
	/** Must not throw: a store error is `{ kind: 'Failed' }`. */
	insert(email: string): Promise<J.StoreResult>;
}

const joinCodec: Codec<J.Event, J.Effect, J.ViewModel> = {
	encodeEvent: encodeWith(bincode, J.serializeEvent),
	decodeRequests: (bytes) => J.Requests.deserialize(decoder(bytes)).value,
	decodeView: (bytes) => J.ViewModel.deserialize(decoder(bytes))
};
const encodeStoreResult = encodeWith(bincode, J.serializeStoreResult);

/** Runs one `JoinRequest` to completion and returns the outcome the core decided. */
export async function runJoin(email: string, store: SignupStore): Promise<J.JoinOutcome> {
	await loadCore();
	const shell = new Shell(new WaitlistJoinCore(), joinCodec, {
		Store: ({ value }) =>
			J.matchSignupStore(value, {
				Insert: ({ email }) => store.insert(email).then(encodeStoreResult)
			})
	});
	try {
		shell.dispatch(J.eventJoin(email));
		await shell.settled();
		const { outcome } = shell.view;
		if (!outcome) throw new Error('JoinRequest settled without an outcome');
		return outcome;
	} finally {
		shell.dispose();
	}
}
