// Runs the round-2 policy vectors in vectors/policy2.json, if that file exists (rules L1–L4:
// a packed challenge, Safe 1.5.0 MultiSend, account creation, other account interfaces).
// Format: [ { "name", "recipe", "expect": "0x…", "dangerous": string[], "opaque"?: number, "creation"?: boolean, "source" }
//         | { "name", "recipe", "error": "refused" | "malformed" | "unsupported", "reason"?: string } ]
// `dangerous` lists function names expected among the findings; `creation`, when present, says
// whether a finding of kind "creation" is expected.

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "./analyse.ts";
import { bytesToHex } from "./bytes.ts";
import { RecipeError } from "./errors.ts";
import { evaluate } from "./evaluate.ts";

// SIGNTHIS_POLICY2_VECTORS may point elsewhere, e.g. to try a draft file.
const PATH = process.env.SIGNTHIS_POLICY2_VECTORS ?? join(import.meta.dir, "..", "..", "vectors", "policy2.json");

interface Vector {
  name: string;
  recipe: unknown;
  expect?: string;
  dangerous?: string[];
  opaque?: number;
  creation?: boolean;
  error?: string;
  reason?: string;
}

const functionName = (signature: string) => signature.slice(0, signature.indexOf("("));

describe.skipIf(!existsSync(PATH))("vectors/policy2.json", () => {
  const vectors: Vector[] = existsSync(PATH) ? JSON.parse(readFileSync(PATH, "utf8")) : [];

  test("is not empty", () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  for (const [index, vector] of vectors.entries()) {
    test(`${index}: ${vector.name}`, () => {
      expect((vector.expect === undefined) !== (vector.error === undefined)).toBe(true);
      if (vector.expect !== undefined) {
        expect(bytesToHex(evaluate(vector.recipe))).toBe(vector.expect);
        const { challenge, view } = analyse(vector.recipe);
        expect(bytesToHex(challenge)).toBe(vector.expect);
        const dangerous = view.findings.filter((f) => f.kind === "dangerous");
        for (const name of vector.dangerous ?? []) {
          expect(`${name}: ${dangerous.some((f) => f.function === name || functionName(f.function) === name)}`).toBe(`${name}: true`);
        }
        if (vector.dangerous !== undefined) {
          expect(dangerous.length).toBe(vector.dangerous.length);
        }
        if (vector.creation !== undefined) {
          expect(view.findings.some((f) => f.kind === "creation")).toBe(vector.creation);
        }
        if (vector.opaque !== undefined) {
          expect(view.opaque).toBe(vector.opaque);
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
