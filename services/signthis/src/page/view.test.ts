import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { type Strings, stringsFor } from "./i18n.ts";
import { explain, outcomeOf } from "./outcome.ts";
import { answerElsewhere, countFolded, countValues, foldHex, headline, needsAcknowledgement, recognisedCalls } from "./view-model.ts";

const vectors = [...(recipes as { name: string; recipe: unknown }[]), ...(policy as { name: string; recipe: unknown }[])];
const view = (name: string) => analyse(vectors.find((v) => v.name === name)!.recipe).view;

describe("view readings", () => {
  test("hex over 32 bytes folds; a hash or an address does not", () => {
    expect(foldHex(`0x${"ab".repeat(32)}`)).toBeNull();
    expect(foldHex(`0x${"ab".repeat(20)}`)).toBeNull();
    expect(foldHex("12345678901234567890123456789012345678901234567890123456789012345678901234567890")).toBeNull();
    expect(foldHex(`0x${"ab".repeat(33)}`)).toEqual({ head: `0x${"ab".repeat(8)}`, tail: "abababab", bytes: 33 });
  });

  test("an ERC-20 transfer in a SafeOp: its summary, its times, no acknowledgement", () => {
    const v = view("vela/safeop-erc20-send");
    expect(headline(v.root)).toEqual({ kind: "SafeOp" });
    const summaries = recognisedCalls(v.root).map((c) => c.summary).filter((s) => s !== undefined);
    expect(summaries.some((s) => s.includes("0x2222222222222222222222222222222222222222") && s.includes("25000000"))).toBe(true);
    expect(needsAcknowledgement(v)).toBe(false);
    expect(countFolded(v.root)).toBeGreaterThan(0);
    expect(countValues(v.root).folded).toBe(countFolded(v.root));
  });

  test("a dangerous call needs the acknowledgement", () => {
    const v = view("policy/three-ways/dangerous-addOwnerWithThreshold/call-steps");
    expect(v.findings.length).toBeGreaterThan(0);
    expect(recognisedCalls(v.root).some((c) => c.dangerous === true)).toBe(true);
    expect(needsAcknowledgement(v)).toBe(true);
  });

  test("opaque values need the acknowledgement", () => {
    const v = view("vela/registry-member-proof");
    expect(v.opaque).toBeGreaterThan(0);
    expect(needsAcknowledgement(v)).toBe(true);
    expect(headline(v.root)).toEqual({ kind: "keccak256" });
  });

  test("headlines of the other top steps", () => {
    expect(headline(view("text/vela-signin").root)).toEqual({ kind: "text" });
    expect(headline(view("eip191/hello").root)).toEqual({ kind: "eip191" });
    expect(headline(view("eip712/spec-mail-example").root)).toEqual({ kind: "eip712", primaryType: "Mail" });
  });

  test("the first screen says where the answer goes only when it is not back to who asked", () => {
    const a = { kind: "origin", origin: "https://wallet.example" } as const;
    expect(answerElsewhere(a, { kind: "origin", origin: "https://wallet.example" })).toBe(false);
    expect(answerElsewhere(a, { kind: "origin", origin: "https://other.example" })).toBe(true);
    expect(answerElsewhere({ kind: "app", app: "dev" }, { kind: "scheme", scheme: "signthis-dev" })).toBe(false);
    expect(answerElsewhere({ kind: "app", app: null }, { kind: "scheme", scheme: "signthis" })).toBe(false);
    expect(answerElsewhere({ kind: "unknown" }, { kind: "manual" })).toBe(true);
    expect(answerElsewhere(a, { kind: "manual" })).toBe(true);
  });

  test("the fingerprint comes from the core: the challenge's start for a hash, its SHA-256's start otherwise", () => {
    const hash = view("vela/safeop-erc20-send");
    expect(hash).toMatchObject({ fingerprintOf: "challenge", fingerprint: hash.challenge.slice(2, 10) });
    const text = view("text/vela-signin");
    expect(text.fingerprintOf).toBe("sha256");
    expect(text.fingerprint).not.toBe(text.challenge.slice(2, 10));
    expect(text.fingerprint).toMatch(/^[0-9a-f]{8}$/);
  });

  test("every vector the core accepts can be read", () => {
    for (const v of vectors) {
      let analysis;
      try {
        analysis = analyse(v.recipe);
      } catch {
        continue;
      }
      expect(() => [headline(analysis.view.root), countFolded(analysis.view.root), recognisedCalls(analysis.view.root)]).not.toThrow();
      // The opaque count of "All values" is the core's count (SPEC §4).
      expect(countValues(analysis.view.root).opaque).toBe(analysis.view.opaque);
    }
  });
});

describe("strings", () => {
  const en = stringsFor("en");
  const zh = stringsFor("zh-CN");

  test("every refusal reason of SPEC §5 has an explanation", () => {
    for (const s of [en, zh]) {
      for (const reason of ["hash_of_signed_message", "bad_operation", "delegatecall_target", "delegatecall_data", "delegatecall_in_batch", "no_expiry"]) {
        expect(s.t.refusal[reason as keyof Strings["t"]["refusal"]]).toBeString();
      }
    }
  });

  test("explanations for every answer code", () => {
    const s: Strings = en;
    for (const code of ["malformed", "unsupported", "wrong_rp", "mismatch", "refused", "not_discoverable", "user_rejected", "failed"]) {
      expect(explain(s, code, "x", "signthis.dev").length).toBeGreaterThan(0);
    }
    expect(explain(s, "refused", "no_expiry", "")).toEqual([en.t.explain.refused, en.t.refusal.no_expiry]);
    expect(explain(s, "user_rejected", "timeout", "")).toEqual([en.t.explain.timeout]);
    expect(explain(s, "wrong_rp", "", "signthis.dev")).toEqual(["The request is for the passkeys of another site; this page signs for signthis.dev."]);
    expect(explain(s, "wrong_rp", "", "")).toEqual([en.t.explain.wrong_rp_none]);
    // On the web, a domain the host is under: refused, and its passkeys sign in the extension (DEPLOY.md §2).
    expect(explain(s, "wrong_rp", "rp_id_differs", "signthis.getvela.app", "getvela.app")).toEqual([
      "This page signs only for signthis.getvela.app. For passkeys of getvela.app, use the SignThis extension for Chrome.",
    ]);
    expect(explain(s, "wrong_rp", "rp_id_differs", "signthis.getvela.app", "evil.example")).toEqual([
      "The request is for the passkeys of another site; this page signs for signthis.getvela.app.",
    ]);
    // In the extension, an rpId not in its list.
    expect(explain(s, "wrong_rp", "rp_id_differs", "getvela.app", "example.com", true)).toEqual(["This extension is not set up for the passkeys of example.com."]);
    expect(outcomeOf(s, { v: 1, result: {} }, "get", "x")).toEqual({ ok: true, method: "get", explanation: [] });
    expect(outcomeOf(s, { v: 1, error: { code: "mismatch", reason: "bytes_differ" } }, null, "x")).toEqual({
      ok: false,
      method: null,
      code: "mismatch",
      reason: "bytes_differ",
      explanation: [en.t.explain.mismatch],
    });
  });
});

describe("page sources", () => {
  const dir = import.meta.dir;
  const sources = [...readdirSync(dir), ...readdirSync(join(dir, "i18n")).map((f) => `i18n/${f}`)].filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  const read = (f: string) => readFileSync(join(dir, f), "utf8");

  test("import only sibling files, the dictionaries, the locale rules and the public surfaces of the core and of Lumen Code", () => {
    for (const file of sources) {
      const allowed = file.startsWith("i18n/")
        ? /: \.\.\/i18n\.ts$/
        : /: (\.\/[a-z0-9-]+\.ts|\.\/i18n\/[a-zA-Z-]+\.ts|\.\.\/(core|lumen)\/index\.ts|\.\.\/locale\/(locales|remember)\.ts)$/;
      for (const [, specifier] of read(file).matchAll(/\bfrom\s+"([^"]+)"/g)) {
        expect(`${file}: ${specifier}`).toMatch(allowed);
      }
      expect(read(file)).not.toMatch(/\bimport\s*\(|\brequire\s*\(/);
    }
  });

  test("no HTML-string APIs, no network, no eval", () => {
    const forbidden = [
      /\.innerHTML\b/,
      /\.outerHTML\s*=/,
      /insertAdjacentHTML/,
      /document\.write/,
      /createContextualFragment/,
      /DOMParser/,
      /\bfetch\s*\(/,
      /XMLHttpRequest/,
      /WebSocket/,
      /EventSource/,
      /sendBeacon/,
      /\beval\s*\(/,
      /new Function\b/,
      /\.style\b/,
      /setAttribute\(\s*["']style/,
    ];
    for (const file of sources) {
      for (const pattern of forbidden) {
        expect(`${file}: ${pattern.test(read(file)) ? pattern.source : "ok"}`).toBe(`${file}: ok`);
      }
    }
  });

  test("no development stub is left", () => {
    expect(sources).not.toContain("dev-stub-request.ts");
  });
});
