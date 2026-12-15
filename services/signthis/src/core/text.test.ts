import { describe, expect, test } from "bun:test";
import { utf8Encode } from "./bytes.ts";
import { utcTime } from "./display.ts";
import { codePointLabel, printableText, showName, showText, utf8Decode } from "./text.ts";

describe("invisible characters as code points (SPEC §4.4)", () => {
  test("bidi controls, zero-width and format characters", () => {
    expect(showText("abc‮def")).toBe("abc[U+202E]def");
    expect(showText("a​b‌c‍d⁠e﻿")).toBe("a[U+200B]b[U+200C]c[U+200D]d[U+2060]e[U+FEFF]");
    expect(showText("⁦x⁩")).toBe("[U+2066]x[U+2069]");
    expect(showText("­")).toBe("[U+00AD]");
  });

  test("controls; line feed kept in text, rendered in names", () => {
    expect(showText("a\u0000b\tc\rd\u007Fe\u0085")).toBe("a[U+0000]b[U+0009]c[U+000D]d[U+007F]e[U+0085]");
    expect(showText("line 1\nline 2")).toBe("line 1\nline 2");
    expect(showName("amount\nto")).toBe("amount[U+000A]to");
  });

  test("every space but U+0020, and line/paragraph separators", () => {
    expect(showText("a b")).toBe("a b");
    expect(showText("a b c　d e ")).toBe("a[U+00A0]b[U+2009]c[U+3000]d[U+2028]e[U+2029]");
  });

  test("default-ignorable, private use, tags, lone surrogates", () => {
    expect(showText("ㅤ️ᅟ")).toBe("[U+3164][U+FE0F][U+115F]");
    expect(showText("")).toBe("[U+E000]");
    expect(showText("\u{E0041}")).toBe("[U+E0041]");
    expect(showName("\uD800x")).toBe("[U+D800]x");
  });

  test("ordinary text is unchanged", () => {
    const text = "Hello, 世界! café — ¥100 ✓ 😀";
    expect(showText(text)).toBe(text);
    expect(showName("transfer(address,uint256)")).toBe("transfer(address,uint256)");
  });

  test("labels use at least four uppercase digits", () => {
    expect(codePointLabel(0x9)).toBe("[U+0009]");
    expect(codePointLabel(0x10ffff)).toBe("[U+10FFFF]");
  });
});

describe("strict UTF-8 decoding", () => {
  test("round-trips valid text", () => {
    for (const text of ["", "abc", "é", "世界", "😀", "\u{10FFFF}"]) {
      expect(utf8Decode(utf8Encode(text))).toBe(text);
    }
  });

  test("rejects invalid sequences", () => {
    const invalid = [
      [0x80], // stray continuation
      [0xc0, 0x80], // overlong NUL
      [0xc1, 0xbf], // overlong
      [0xe0, 0x80, 0x80], // overlong 3-byte
      [0xf0, 0x80, 0x80, 0x80], // overlong 4-byte
      [0xed, 0xa0, 0x80], // surrogate U+D800
      [0xf4, 0x90, 0x80, 0x80], // above U+10FFFF
      [0xf5, 0x80, 0x80, 0x80],
      [0xe4, 0xb8], // truncated
      [0xe4, 0x41, 0x96], // bad continuation
      [0xff],
    ];
    for (const bytes of invalid) {
      expect(utf8Decode(Uint8Array.from(bytes))).toBeNull();
    }
  });

  test("printable text: non-empty, valid, nothing rendered as a code point", () => {
    expect(printableText(utf8Encode("Hello\nworld"))).toBe("Hello\nworld");
    expect(printableText(new Uint8Array())).toBeNull();
    expect(printableText(utf8Encode("a‮b"))).toBeNull();
    expect(printableText(utf8Encode("a\tb"))).toBeNull();
    expect(printableText(Uint8Array.from([0x41, 0x00]))).toBeNull();
    expect(printableText(Uint8Array.from([0xc3]))).toBeNull();
  });
});

describe("UTC times", () => {
  test("agrees with Date where Date reaches", () => {
    for (const seconds of [0, 1, 59, 86399, 86400, 951782400, 1800001800, 4102444800, 253402300799]) {
      expect(utcTime(BigInt(seconds))).toBe(new Date(seconds * 1000).toISOString().replace(".000Z", "Z"));
    }
  });

  test("covers every uint48", () => {
    expect(utcTime(1800001800n)).toBe("2027-01-15T08:30:00Z");
    expect(utcTime((1n << 48n) - 1n)).toMatch(/^8921556-12-07T10:44:15Z$/);
  });
});
