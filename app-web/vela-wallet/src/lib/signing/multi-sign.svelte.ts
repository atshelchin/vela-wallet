/**
 * Spec 112 (K9, K10): a signature collected key by key — the state the
 * signing sheet draws while it is ("k of m signed", the deadline), and the
 * person's next step: another key here, a key on another device (the request
 * given by hand, its answer pasted back), or start over.
 *
 * Nothing here decides: each answer is checked by the core (SignThis §4.3
 * rules 1–8 in `signThisAccept`, then `signatureProgress` against the keys of
 * the network the operation is for). This holds the view and turns the
 * person's taps into the actions the collecting loop waits on.
 *
 * A browser opens a window only inside a press: "Sign with another key"
 * opens SignThis in the click itself (`openSignThisInPress`), and the loop's
 * hand-off adopts that window.
 */
// No imports: the root layout reads `multiSign.current` on every page, and
// must not pull the signing modules (or the core's glue) onto Welcome. The
// sheet that draws it is loaded only once there is something to draw, and
// hands `next` the opener (`openSignThisInPress`).

export interface MultiSignView {
	/** m: the signatures the network's owners need. */
	threshold: number;
	/** k: the accepted ones so far. */
	collected: number;
	/** The operation's deadline (its `validUntil`, ms), shown for m > 1; `null` for a message. */
	deadlineMs: number | null;
	/** A key's request is out (SignThis open, or the paste waiting). */
	busy: boolean;
	/** The last answer did not count: `refused` (not a key still needed / not this request). */
	notice: 'refused' | null;
	/** The request as text for a key on another device, once asked for. */
	requestText: string | null;
	/** Not yet updated on this network: the founding keys sign (K6). */
	foundingSigns: boolean;
	/** SignThis opens in a window here (else the wallet's own passkey prompt). */
	onSignThis: boolean;
}

export type MultiSignAction =
	| { type: 'next' }
	| { type: 'request_text' }
	| { type: 'paste'; text: string }
	| { type: 'cancel' };

class MultiSignSession {
	current = $state<MultiSignView | null>(null);
	#waiting: ((action: MultiSignAction) => void) | null = null;

	/** The loop: wait for the person's next step. */
	wait(): Promise<MultiSignAction> {
		return new Promise((resolve) => {
			this.#waiting = resolve;
		});
	}

	#act(action: MultiSignAction): void {
		const waiting = this.#waiting;
		this.#waiting = null;
		waiting?.(action);
	}

	/** "Sign with another key" — opens SignThis inside this press (`open`). */
	next(open: () => boolean): boolean {
		const view = this.current;
		if (view === null || view.busy) return false;
		if (view.onSignThis && !open()) return false;
		this.#act({ type: 'next' });
		return true;
	}

	/** "Key on another device": show the request as text. */
	askRequestText(): void {
		if (this.current === null) return;
		this.#act({ type: 'request_text' });
	}

	/** The answer pasted back from the other device. */
	paste(text: string): void {
		if (this.current === null || text.trim() === '') return;
		this.#act({ type: 'paste', text });
	}

	/** "Start over": nothing is signed; the operation can be built again. */
	cancel(): void {
		if (this.current === null) return;
		this.#act({ type: 'cancel' });
	}

	/** The loop ended (signed, abandoned or failed). */
	end(): void {
		this.#waiting = null;
		this.current = null;
	}
}

export const multiSign = new MultiSignSession();
