import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { pickStrings, type Strings } from "./i18n.ts";
import { explain, outcomeOf } from "./outcome.ts";
import { challengeParts, countFolded, countValues, foldHex, headline, needsAcknowledgement, recognisedCalls } from "./view-model.ts";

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

  test("the challenge's first 8 hex digits", () => {
    expect(challengeParts("0xd9bcfc22dd323d54")).toEqual({ prefix: "0x", lead: "d9bcfc22", rest: "dd323d54" });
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
      // The opaque count of "All values" is the core's count (SPEC §4.3).
      expect(countValues(analysis.view.root).opaque).toBe(analysis.view.opaque);
    }
  });
});

/** The keys (and nested keys) of a dictionary, with the type of each leaf. */
function shape(value: unknown, prefix = ""): string[] {
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([k, v]) => shape(v, `${prefix}${k}.`));
  }
  return [`${prefix}:${typeof value}`];
}

describe("strings", () => {
  const en = pickStrings("en-US");
  const zh = pickStrings("zh-CN");

  test("language choice", () => {
    expect(pickStrings("zh").lang).toBe("zh-CN");
    expect(pickStrings("zh-TW").lang).toBe("zh-CN");
    expect(pickStrings("fr").lang).toBe("en");
    expect(pickStrings(undefined).lang).toBe("en");
  });

  test("Chinese has every English string", () => {
    expect(shape(zh).sort()).toEqual(shape(en).sort());
  });

  test("every refusal reason of SPEC §5 has an explanation", () => {
    for (const s of [en, zh]) {
      for (const reason of ["hash_of_signed_message", "bad_operation", "delegatecall_target", "delegatecall_data", "delegatecall_in_batch", "no_expiry"]) {
        expect(s.refusal[reason]).toBeString();
      }
    }
  });

  test("the acknowledgement names the counts", () => {
    expect(en.ack(2, 3)).toContain("2 dangerous calls");
    expect(en.ack(2, 3)).toContain("3 opaque values");
    expect(en.ack(0, 1)).toBe("I have checked the opaque value and still want to sign.");
    expect(zh.ack(1, 4)).toContain("4 个不透明数值");
  });

  test("explanations for every answer code", () => {
    const s: Strings = en;
    for (const code of ["malformed", "unsupported", "wrong_rp", "mismatch", "refused", "not_discoverable", "user_rejected", "failed"]) {
      expect(explain(s, code, "x", "signthis.dev").length).toBeGreaterThan(0);
    }
    expect(explain(s, "refused", "no_expiry", "")).toEqual([en.explain.refused, en.refusal.no_expiry!]);
    expect(explain(s, "user_rejected", "timeout", "")).toEqual([en.explain.user_rejected.timeout]);
    expect(outcomeOf(s, { v: 1, result: {} }, "get", "x")).toEqual({ ok: true, method: "get", explanation: [] });
    expect(outcomeOf(s, { v: 1, error: { code: "mismatch", reason: "bytes_differ" } }, null, "x")).toEqual({
      ok: false,
      method: null,
      code: "mismatch",
      reason: "bytes_differ",
      explanation: [en.explain.mismatch],
    });
  });
});

describe("page sources", () => {
  const dir = import.meta.dir;
  const sources = readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  const read = (f: string) => readFileSync(join(dir, f), "utf8");

  test("import only sibling files and the public surfaces of the core and of Lumen Code", () => {
    for (const file of sources) {
      for (const [, specifier] of read(file).matchAll(/\bfrom\s+"([^"]+)"/g)) {
        expect(`${file}: ${specifier}`).toMatch(/: (\.\/[a-z0-9-]+\.ts|\.\.\/(core|lumen)\/index\.ts)$/);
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
