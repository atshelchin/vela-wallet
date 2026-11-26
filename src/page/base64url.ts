// base64url without padding (RFC 4648 §5), strict: one encoding per byte string.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const VALUES = new Map<string, number>([...ALPHABET].map((char, i) => [char, i]));

export function base64urlEncode(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += ALPHABET[a >> 2];
    out += ALPHABET[((a & 0x03) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) {
      out += ALPHABET[((b & 0x0f) << 2) | ((c ?? 0) >> 6)];
    }
    if (c !== undefined) {
      out += ALPHABET[c & 0x3f];
    }
  }
  return out;
}

/**
 * Decodes unpadded base64url. Returns null for anything else: padding, other characters,
 * an impossible length, or unused low bits that are not zero.
 */
export function base64urlDecode(text: string): Uint8Array | null {
  if (text.length % 4 === 1) {
    return null;
  }
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let bits = 0;
  let bitCount = 0;
  let o = 0;
  for (const char of text) {
    const value = VALUES.get(char);
    if (value === undefined) {
      return null;
    }
    bits = (bits << 6) | value;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      out[o++] = (bits >> bitCount) & 0xff;
    }
    bits &= (1 << bitCount) - 1;
  }
  // The bits left over must be zero, or two strings would decode to the same bytes.
  if (bits !== 0) {
    return null;
  }
  return out;
}

/** Standard base64 with padding, as Subresource Integrity writes a hash. */
export function base64Encode(bytes: Uint8Array): string {
  const url = base64urlEncode(bytes).replaceAll("-", "+").replaceAll("_", "/");
  return url + "=".repeat((4 - (url.length % 4)) % 4);
}
