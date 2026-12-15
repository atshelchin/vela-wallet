/**
 * The SignThis request on /inspect, beside the inspection the page runs as usual: what was
 * received (bytes, read, derivation) and which engine request stands for it. The page hands the
 * engine request to its normal pipeline (`load`), so the report below is Elume's ordinary report
 * of that request; this only remembers that it came from a SignThis request, so the panel is
 * shown while the report is of it and goes once another request is inspected.
 */
import { withWalletChain } from '#lib/ui/deeplink.ts';
import { derive, type Derivation } from './derive.ts';
import { isSignThisText, readSignThis, signThisFragment, type SignThisRead } from './read.ts';

/** What the page loads for a SignThis request: an engine request, or only the text in the box. */
export type SignThisLoad =
	{ kind: 'inspect'; request: string; chain?: string } | { kind: 'show'; text: string };

export class SignThisState {
	read: SignThisRead | null = $state(null);
	derivation: Derivation | null = $state(null);
	mode: 'calls' | 'userOp' = $state('calls');
	/** The request's text as received (UTF-8), for the paste box when nothing is inspected. */
	text = '';

	/** The engine request the report is of (per `mode`), or null when none is derived. */
	get request(): string | null {
		const d = this.derivation;
		if (!d || d.kind !== 'derived') return null;
		if (this.mode === 'userOp' && d.asUserOp) return d.asUserOpChecks ? d.asUserOp : null;
		return d.checks ? d.request : null;
	}

	/**
	 * Whether this is the engine request as the page holds it: a link's loader gives typed data
	 * the wallet's chain as its envelope's `chainId` (deeplink.ts `withWalletChain`).
	 */
	#isRequest(input: string | undefined): boolean {
		const r = this.request;
		if (r === null || input === undefined) return false;
		const chain =
			this.derivation?.kind === 'derived' ? (this.derivation.chain ?? undefined) : undefined;
		return input === r || input === withWalletChain(r, chain);
	}

	#load(): SignThisLoad {
		const request = this.request;
		const d = this.derivation;
		if (request && d?.kind === 'derived')
			return { kind: 'inspect', request, chain: d.chain ?? undefined };
		return { kind: 'show', text: this.text };
	}

	/** Reads the bytes (a link's fragment, a scan) and says what the page loads. */
	open(bytes: Uint8Array): SignThisLoad {
		this.read = readSignThis(bytes);
		this.derivation = derive(this.read);
		this.mode = 'calls';
		this.text = new TextDecoder().decode(bytes);
		return this.#load();
	}

	/** The paste box: a SignThis request read as its UTF-8 bytes; null for anything else. */
	fromText(text: string): SignThisLoad | null {
		if (!isSignThisText(text)) return null;
		if (this.read && text === this.text) return this.#load();
		const load = this.open(new TextEncoder().encode(text));
		this.text = text;
		return load;
	}

	/** The other engine request of a SafeOp. */
	switchTo(mode: 'calls' | 'userOp'): SignThisLoad {
		this.mode = mode;
		return this.#load();
	}

	/** True when these bytes are the request already shown. */
	same(bytes: Uint8Array): boolean {
		const r = this.read?.bytes;
		return !!r && r.length === bytes.length && r.every((b, i) => b === bytes[i]);
	}

	/** Another request was inspected: the panel goes unless it is this one's engine request. */
	leave(input: string) {
		if (!this.read) return;
		if (this.#isRequest(input) || (this.request === null && input === this.text)) return;
		this.clear();
	}

	/** The panel stands only for the report of its own engine request (or for no report). */
	shows(request: string | undefined): boolean {
		return !!this.read && (this.request === null || this.#isRequest(request));
	}

	/** Shown without any report: the request gets no engine explanation. */
	get alone(): boolean {
		return !!this.read && this.request === null;
	}

	/** `r=…` of the request bytes, as the signing page links to Elume. */
	get fragment(): string | null {
		return this.read ? signThisFragment(this.read.bytes) : null;
	}

	clear() {
		this.read = null;
		this.derivation = null;
		this.mode = 'calls';
		this.text = '';
	}
}
