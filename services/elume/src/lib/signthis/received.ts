/**
 * A SignThis request received over Lumen Code (the signing page shows it as
 * `signthis-request.json`, SPEC §4.1). Read by its content, never by the sender's file name,
 * which stays display text only (lumen/validate.ts). Kept byte for byte: /inspect is handed these
 * exact bytes, as the signing page's own link would (`#r=<base64url(bytes)>`).
 */
import type { Received } from '#lib/lumen/validate.ts';
import { isSignThisBytes } from './read.ts';

/** A received SignThis request, or null when the bytes are not one (then the usual rules apply). */
export function signThisReceived(bytes: Uint8Array): Received | null {
	if (!isSignThisBytes(bytes)) return null;
	const text = new TextDecoder().decode(bytes);
	const method = (JSON.parse(text) as { method: string }).method;
	return {
		ok: true,
		value: { text, method: `SignThis ${method.slice(0, 20)}`, signthis: bytes.slice() }
	};
}
