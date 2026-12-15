// Guards the premise of src/core: no dependencies, no runtime-specific APIs.

import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const CORE_DIR = import.meta.dir;
const ROOT = join(CORE_DIR, "..", "..");

const sourceFiles = readdirSync(CORE_DIR).filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"));

test("package.json has no dependencies", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  for (const key of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
    expect(pkg[key]).toBeUndefined();
  }
});

test("core sources import only sibling files", () => {
  expect(sourceFiles.length).toBeGreaterThan(0);
  for (const file of sourceFiles) {
    const source = readFileSync(join(CORE_DIR, file), "utf8");
    const specifiers = [...source.matchAll(/\b(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"/g)].map((match) => match[1]);
    for (const specifier of specifiers) {
      expect(`${file}: ${specifier}`).toMatch(/: \.\/[a-z0-9-]+\.ts$/);
    }
    expect(source).not.toMatch(/\bimport\s*\(/);
    expect(source).not.toMatch(/\brequire\s*\(/);
  }
});

test("core sources use no runtime-specific or asynchronous APIs", () => {
  for (const file of sourceFiles) {
    const source = readFileSync(join(CORE_DIR, file), "utf8");
    for (const forbidden of [/\bBun\./, /\bprocess\./, /\bnode:/, /\bDeno\./, /\bcrypto\./, /\basync\b/, /\bawait\b/]) {
      expect(`${file}: ${forbidden.test(source) ? forbidden.source : "ok"}`).toBe(`${file}: ok`);
    }
  }
});
