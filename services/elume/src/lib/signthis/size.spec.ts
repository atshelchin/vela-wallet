/**
 * SPEC §1: a request is at most 1 MiB. Wherever a SignThis request arrives (the signing page's
 * link, the paste box, a scan of `signthis-request.json`), one of exactly 1 MiB is read and one
 * byte more is read as SignThis's and refused by its core (`malformed`, `too_large`).
 */
import { describe, expect, it } from 'vitest';
import { readReceived, MAX_REQUEST_BYTES } from '#lib/lumen/validate.ts';
import { requestFor, VELA } from './fixtures.ts';
import {
	isSignThisBytes,
	isSignThisText,
	MAX_SIGNTHIS_BYTES,
	readSignThis,
	signThisFragment,
	signThisInFragment
} from './read.ts';

/** The transfer request, padded with trailing whitespace (still the same JSON) to `size` bytes. */
function padded(size: number): Uint8Array {
	const text = JSON.stringify(requestFor(VELA.transfer));
	return new TextEncoder().encode(text + ' '.repeat(size - text.length));
}

describe('a SignThis request of up to 1 MiB', () => {
	it('the limit is the SignThis core’s: 1 MiB', () => {
		expect(MAX_SIGNTHIS_BYTES).toBe(1024 * 1024);
		expect(MAX_REQUEST_BYTES).toBe(1024 * 1024);
	});

	it('exactly 1 MiB: read, its challenge built, its hash taken', () => {
		const bytes = padded(MAX_SIGNTHIS_BYTES);
		expect(bytes.length).toBe(1024 * 1024);
		const read = readSignThis(bytes);
		expect(read.stopped).toBeNull();
		expect(read.matches).toBe(true);
		expect(read.requestHash).toMatch(/^0x[0-9a-f]{64}$/);
		expect(read.reading?.wrappers[0]?.network?.name).toBe('Base');
	});

	it('exactly 1 MiB arrives by the link, the paste box and a scan', () => {
		const bytes = padded(MAX_SIGNTHIS_BYTES);
		const fromLink = signThisInFragment(`#${signThisFragment(bytes)}`);
		expect(fromLink?.length).toBe(bytes.length);
		expect(isSignThisText(new TextDecoder().decode(bytes))).toBe(true);
		const received = readReceived(bytes);
		expect(received.ok && received.value.signthis?.length).toBe(bytes.length);
	});

	it('1 MiB and one byte: still SignThis’s, refused by its core as too large', () => {
		const bytes = padded(MAX_SIGNTHIS_BYTES + 1);
		expect(isSignThisBytes(bytes)).toBe(true);
		expect(signThisInFragment(`#${signThisFragment(bytes)}`)?.length).toBe(bytes.length);
		const read = readSignThis(bytes);
		expect(read.stopped).toEqual({ code: 'malformed', reason: 'too_large', detail: null });
		expect(read.requestHash).toBeNull();
		expect(read.challenge).toBeNull();
	});
});
