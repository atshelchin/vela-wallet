// Guards the premise of src/lumen (as src/core/purity.test.ts does for src/core): no
// dependencies, imports only from sibling files, no runtime-specific, DOM or asynchronous APIs.

import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const LUMEN_DIR = import.meta.dir;
const ROOT = join(LUMEN_DIR, "..", "..");

const sourceFiles = readdirSync(LUMEN_DIR).filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"));

test("package.json has no dependencies", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  for (const key of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
    expect(pkg[key]).toBeUndefined();
  }
});

test("lumen sources import only sibling files", () => {
  expect(sourceFiles.length).toBeGreaterThan(0);
  for (const file of sourceFiles) {
    const source = readFileSync(join(LUMEN_DIR, file), "utf8");
    const specifiers = [...source.matchAll(/\b(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"/g)].map((match) => match[1]);
    for (const specifier of specifiers) {
      expect(`${file}: ${specifier}`).toMatch(/: \.\/[a-z0-9-]+\.ts$/);
    }
    expect(source).not.toMatch(/\bimport\s*\(/);
    expect(source).not.toMatch(/\brequire\s*\(/);
  }
});

test("lumen sources use no runtime-specific, DOM, clock or asynchronous APIs", () => {
  const forbidden = [
    /\bBun\./,
    /\bprocess\./,
    /\bnode:/,
    /\bDeno\./,
    /\bcrypto\./,
    /\basync\b/,
    /\bawait\b/,
    /\bPromise\b/,
    /\bwindow\./,
    /\bdocument\./,
    /\bnavigator\./,
    /\bglobalThis\b/,
    /\bfetch\s*\(/,
    /\bsetTimeout\b/,
    /\bsetInterval\b/,
    /\bDate\b/,
    /\bperformance\./,
    /\bMath\.random\b/,
    /\bTextEncoder\b/,
    /\bTextDecoder\b/,
    /\b(?:Compression|Decompression)Stream\b/,
    /\beval\s*\(/,
    /\bFunction\s*\(/,
  ];
  for (const file of sourceFiles) {
    const source = readFileSync(join(LUMEN_DIR, file), "utf8");
    for (const pattern of forbidden) {
      expect(`${file}: ${pattern.test(source) ? pattern.source : "ok"}`).toBe(`${file}: ok`);
    }
  }
});
