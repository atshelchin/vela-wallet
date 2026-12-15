/**
 * An AirKeys message received over Lumen Code (AirKeys shows an `evm-sign` request as
 * `airkeys-evm-sign.json`). Read by its content, never by the sender's file name, and kept byte
 * for byte: /inspect is handed these exact bytes (`#r=<base64url(bytes)>`), and reads them there,
 * an invalid one included (it then says why).
 */
import type { Received } from '#lib/lumen/validate.ts';
import { isAirKeysBytes } from './read.ts';

/** A received AirKeys message, or null when the bytes are not one (then the usual rules apply). */
export function airKeysReceived(bytes: Uint8Array): Received | null {
	if (!isAirKeysBytes(bytes)) return null;
	const text = new TextDecoder().decode(bytes);
	const type = (JSON.parse(text) as { type: string }).type;
	return {
		ok: true,
		value: { text, method: `AirKeys ${type.slice(0, 20)}`, airkeys: bytes.slice() }
	};
}
