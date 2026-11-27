// Runs the account vectors in vectors/accounts.json, if that file exists.
// Format: [ { "name", "recipe", "expect": "0x…", "source", "opaque"?: number, "shapes"?: string[],
//             "dangerous"?: string[], "creation"?: boolean }
//         | { "name", "recipe", "error": "malformed" | "refused" | "unsupported", "reason"?: string, "source" } ]
// `shapes` lists the recognised shapes (SafeTx, SafeOp) of analyse()'s view in display order;
// `dangerous` the function names of the dangerous findings; `creation` whether there is a creation finding.

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "./analyse.ts";
import { bytesToHex } from "./bytes.ts";
import { RecipeError } from "./errors.ts";
import { evaluate } from "./evaluate.ts";

// SIGNTHIS_ACCOUNT_VECTORS may point elsewhere, e.g. to try a draft file.
const PATH = process.env.SIGNTHIS_ACCOUNT_VECTORS ?? join(import.meta.dir, "..", "..", "vectors", "accounts.json");

interface AccountVector {
  name: string;
  recipe: unknown;
  source: string;
  expect?: string;
  opaque?: number;
  shapes?: string[];
  dangerous?: string[];
  creation?: boolean;
  error?: string;
  reason?: string;
}

/** The `shape` marks of a view, in the order the view lists them. */
function shapesOf(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    value.forEach((item) => shapesOf(item, out));
  } else if (typeof value === "object" && value !== null) {
    const object = value as Record<string, unknown>;
    if (typeof object.shape === "string") {
      out.push(object.shape);
    }
    Object.values(object).forEach((member) => shapesOf(member, out));
  }
  return out;
}

describe.skipIf(!existsSync(PATH))("vectors/accounts.json", () => {
  const vectors: AccountVector[] = existsSync(PATH) ? JSON.parse(readFileSync(PATH, "utf8")) : [];

  test("is not empty", () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  for (const [index, vector] of vectors.entries()) {
    test(`${index}: ${vector.name}`, () => {
      expect((vector.expect === undefined) !== (vector.error === undefined)).toBe(true);
      expect(typeof vector.source).toBe("string");
      if (vector.expect !== undefined) {
        expect(bytesToHex(evaluate(vector.recipe))).toBe(vector.expect);
        const { challenge, view } = analyse(vector.recipe);
        expect(bytesToHex(challenge)).toBe(vector.expect);
        if (vector.opaque !== undefined) {
          expect(view.opaque).toBe(vector.opaque);
        }
        if (vector.shapes !== undefined) {
          expect(shapesOf(view.root)).toEqual(vector.shapes);
        }
        if (vector.dangerous !== undefined) {
          const names = view.findings.filter((f) => f.kind === "dangerous").map((f) => f.function.slice(0, f.function.indexOf("(")));
          expect(names.sort()).toEqual(vector.dangerous.map((d) => (d.includes("(") ? d.slice(0, d.indexOf("(")) : d)).sort());
        }
        if (vector.creation !== undefined) {
          expect(view.findings.some((f) => f.kind === "creation")).toBe(vector.creation);
        }
        return;
      }
      let thrown: unknown;
      try {
        analyse(vector.recipe);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(RecipeError);
      expect((thrown as RecipeError).code).toBe(vector.error as RecipeError["code"]);
      if (vector.reason !== undefined) {
        expect((thrown as RecipeError).reason).toBe(vector.reason);
      }
    });
  }
});
