// Runs the policy vectors in vectors/policy.json with analyse(), if that file exists.
// Format: [ { "name", "recipe", "expect": "0x…", "dangerous"?: string[], "opaque"?: number }
//         | { "name", "recipe", "error": "refused" | "malformed" | "unsupported", "reason"?: string } ]
// `dangerous` lists function names expected among the findings, in any order.

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "./analyse.ts";
import { bytesToHex } from "./bytes.ts";
import { RecipeError } from "./errors.ts";

// SIGNTHIS_POLICY_VECTORS may point elsewhere, e.g. to try a draft file.
const POLICY_PATH = process.env.SIGNTHIS_POLICY_VECTORS ?? join(import.meta.dir, "..", "..", "vectors", "policy.json");

interface PolicyVector {
  name: string;
  recipe: unknown;
  expect?: string;
  dangerous?: string[];
  opaque?: number;
  error?: string;
  reason?: string;
}

function loadVectors(): PolicyVector[] {
  const parsed: unknown = JSON.parse(readFileSync(POLICY_PATH, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error("vectors/policy.json must be a JSON array");
  }
  return parsed as PolicyVector[];
}

/** "addOwnerWithThreshold(address,uint256)" → "addOwnerWithThreshold". */
const functionName = (signature: string) => signature.slice(0, signature.indexOf("("));

describe.skipIf(!existsSync(POLICY_PATH))("vectors/policy.json", () => {
  const vectors = existsSync(POLICY_PATH) ? loadVectors() : [];

  test("is not empty", () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  for (const [index, vector] of vectors.entries()) {
    test(`${index}: ${vector.name}`, () => {
      // Exactly one of expect / error.
      expect((vector.expect === undefined) !== (vector.error === undefined)).toBe(true);
      if (vector.expect !== undefined) {
        const { challenge, view } = analyse(vector.recipe);
        expect(bytesToHex(challenge)).toBe(vector.expect);
        const found = view.findings.map((finding) => functionName(finding.function));
        for (const name of vector.dangerous ?? []) {
          // A full signature is accepted as well as a bare name.
          expect(found.includes(name) || view.findings.some((finding) => finding.function === name)).toBe(true);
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
