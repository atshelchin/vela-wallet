// Runs the shared conformance vectors in vectors/recipes.json, if that file exists.
// Format: [ { "name", "recipe", "expect": "0x…" } | { "name", "recipe", "error": code } ]

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex } from "./bytes.ts";
import { RecipeError } from "./errors.ts";
import { evaluate } from "./evaluate.ts";

// SIGNTHIS_VECTORS may point elsewhere, e.g. to try a draft file.
const VECTORS_PATH = process.env.SIGNTHIS_VECTORS ?? join(import.meta.dir, "..", "..", "vectors", "recipes.json");

interface Vector {
  name: string;
  recipe: unknown;
  expect?: string;
  error?: string;
}

function loadVectors(): Vector[] {
  const parsed: unknown = JSON.parse(readFileSync(VECTORS_PATH, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error("vectors/recipes.json must be a JSON array");
  }
  return parsed as Vector[];
}

describe.skipIf(!existsSync(VECTORS_PATH))("vectors/recipes.json", () => {
  const vectors = existsSync(VECTORS_PATH) ? loadVectors() : [];

  test("is not empty", () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  for (const [index, vector] of vectors.entries()) {
    // The rules of SPEC §5 are applied by the policy layer, not by the evaluator.
    if (vector.name.startsWith("refused/")) {
      test.todo(`${index}: ${vector.name}`);
      continue;
    }
    test(`${index}: ${vector.name}`, () => {
      // Exactly one of expect / error.
      expect((vector.expect === undefined) !== (vector.error === undefined)).toBe(true);
      if (vector.expect !== undefined) {
        expect(bytesToHex(evaluate(vector.recipe))).toBe(vector.expect);
        return;
      }
      let thrown: unknown;
      try {
        evaluate(vector.recipe);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(RecipeError);
      expect((thrown as RecipeError).code).toBe(vector.error as RecipeError["code"]);
    });
  }
});
