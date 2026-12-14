// UTF-8 (RFC 3629) for the file name of the descriptor (PROTOCOL §8.4): an encoder, a strict
// decoder, and a cut at a character boundary.

/**
 * UTF-8 bytes of a JavaScript string. A lone surrogate has no UTF-8 encoding; it becomes
 * U+FFFD (as the UTF-8 encoder of the WHATWG Encoding Standard does), so that any name can be sent.
 */
export function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const low = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
        i++;
      } else {
        code = 0xfffd;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      code = 0xfffd;
    }
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return Uint8Array.from(out);
}

/**
 * Decodes UTF-8, or returns null if the bytes are not valid UTF-8 (RFC 3629 §3–4): a missing or
 * unexpected continuation byte, an overlong form, a surrogate (U+D800 … U+DFFF), a code point
 * above U+10FFFF, or a lead byte 0xC0, 0xC1, 0xF5 … 0xFF. A byte-order mark is kept.
 */
export function utf8DecodeStrict(bytes: Uint8Array): string | null {
  let text = "";
  let i = 0;
  while (i < bytes.length) {
    const lead = bytes[i]!;
    let length: number;
    let code: number;
    let min: number;
    if (lead < 0x80) {
      length = 1;
      code = lead;
      min = 0;
    } else if (lead >= 0xc2 && lead <= 0xdf) {
      length = 2;
      code = lead & 0x1f;
      min = 0x80;
    } else if (lead >= 0xe0 && lead <= 0xef) {
      length = 3;
      code = lead & 0x0f;
      min = 0x800;
    } else if (lead >= 0xf0 && lead <= 0xf4) {
      length = 4;
      code = lead & 0x07;
      min = 0x10000;
    } else {
      return null;
    }
    if (i + length > bytes.length) {
      return null;
    }
    for (let k = 1; k < length; k++) {
      const next = bytes[i + k]!;
      if ((next & 0xc0) !== 0x80) {
        return null;
      }
      code = (code << 6) | (next & 0x3f);
    }
    if (code < min || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
      return null;
    }
    text += String.fromCodePoint(code);
    i += length;
  }
  return text;
}

/** The longest prefix of `bytes` with at most `max` bytes that does not split a character. */
export function utf8Cut(bytes: Uint8Array, max: number): Uint8Array {
  if (bytes.length <= max) {
    return bytes;
  }
  let end = Math.max(0, max);
  // bytes[end] is the first byte that does not fit; move back while it is a continuation byte.
  while (end > 0 && (bytes[end]! & 0xc0) === 0x80) {
    end--;
  }
  return bytes.subarray(0, end);
}
