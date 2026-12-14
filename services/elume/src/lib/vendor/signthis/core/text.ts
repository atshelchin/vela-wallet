// Vendored from signthis.dev src/core/text.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Text as the page shows it (SPEC §4.4): invisible characters become code points such as "[U+202E]".

// Rendered as a code point: controls, format characters (bidi controls, zero-width characters),
// surrogates, private use, unassigned, every separator (all spaces but U+0020, line and paragraph
// separators) and default-ignorable code points (variation selectors, Hangul fillers, tags, …).
const INVISIBLE = /^[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Z}\p{Default_Ignorable_Code_Point}]$/u;

const SPACE = 0x20;
const LINE_FEED = 0x0a;

export function codePointLabel(codePoint: number): string {
  return `[U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}]`;
}

function render(text: string, keepLineFeed: boolean): string {
  let out = "";
  // for…of walks code points; a lone surrogate comes out as one unit and is rendered too.
  for (const char of text) {
    const codePoint = char.codePointAt(0)!;
    const shown = codePoint === SPACE || (keepLineFeed && codePoint === LINE_FEED) || !INVISIBLE.test(char);
    out += shown ? char : codePointLabel(codePoint);
  }
  return out;
}

/** A value shown as text (string values, eip191 messages, text challenges). Line feeds are kept. */
export function showText(text: string): string {
  return render(text, true);
}

/** A name (field, item, function, struct). Line feeds are rendered too: a name is one line. */
export function showName(text: string): string {
  return render(text, false);
}

/**
 * Strict UTF-8 decoding (RFC 3629): no overlong forms, no surrogates, nothing above U+10FFFF,
 * no truncated or stray sequences. Returns null for anything else.
 */
export function utf8Decode(bytes: Uint8Array): string | null {
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const first = bytes[i]!;
    let length: number;
    let codePoint: number;
    let min: number;
    if (first < 0x80) {
      out += String.fromCharCode(first);
      i++;
      continue;
    } else if (first >= 0xc2 && first <= 0xdf) {
      [length, codePoint, min] = [2, first & 0x1f, 0x80];
    } else if (first >= 0xe0 && first <= 0xef) {
      [length, codePoint, min] = [3, first & 0x0f, 0x800];
    } else if (first >= 0xf0 && first <= 0xf4) {
      [length, codePoint, min] = [4, first & 0x07, 0x10000];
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
      codePoint = (codePoint << 6) | (next & 0x3f);
    }
    if (codePoint < min || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
      return null;
    }
    out += String.fromCodePoint(codePoint);
    i += length;
  }
  return out;
}

/** The bytes as text, if they are non-empty, valid UTF-8 and have nothing `showText` would render as a code point. */
export function printableText(bytes: Uint8Array): string | null {
  const text = utf8Decode(bytes);
  if (text === null || text.length === 0 || showText(text) !== text) {
    return null;
  }
  return text;
}
