/**
 * The AirKeys request on /inspect, as SignThisState is for a SignThis request: what was received
 * (bytes, read, derivation) and which engine request stands for it. The page hands the engine
 * request to its normal pipeline, so the report below is Elume's ordinary report of that request;
 * this only remembers that it came from an AirKeys request, so the panel is shown while the report
 * is of it and goes once another request is inspected.
 */
import { withWalletChain } from '#lib/ui/deeplink.ts';
import type { SignThisLoad } from '#lib/signthis/state.svelte.ts';
import { deriveAirKeys, type AirKeysDerivation } from './derive.ts';
import { airKeysFragment, isAirKeysText, readAirKeys, type AirKeysRead } from './read.ts';

export class AirKeysState {
	read: AirKeysRead | null = $state(null);
	derivation: AirKeysDerivation | null = $state(null);
	/** The request's text as received (UTF-8), for the paste box when nothing is inspected. */
	text = '';

	/** The engine request the report is of, or null when none is derived (or it does not check). */
	get request(): string | null {
		const d = this.derivation;
		return d?.kind === 'derived' && d.checks ? d.request : null;
	}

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
		this.read = readAirKeys(bytes);
		this.derivation = deriveAirKeys(this.read);
		this.text = new TextDecoder().decode(bytes);
		return this.#load();
	}

	/** The paste box: an AirKeys message read as its UTF-8 bytes; null for anything else. */
	fromText(text: string): SignThisLoad | null {
		if (!isAirKeysText(text)) return null;
		if (this.read && text === this.text) return this.#load();
		const load = this.open(new TextEncoder().encode(text));
		this.text = text;
		return load;
	}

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

	shows(request: string | undefined): boolean {
		return !!this.read && (this.request === null || this.#isRequest(request));
	}

	/** Shown without any report: invalid, or a derivation that does not check. */
	get alone(): boolean {
		return !!this.read && this.request === null;
	}

	get fragment(): string | null {
		return this.read ? airKeysFragment(this.read.bytes) : null;
	}

	clear() {
		this.read = null;
		this.derivation = null;
		this.text = '';
	}
}
