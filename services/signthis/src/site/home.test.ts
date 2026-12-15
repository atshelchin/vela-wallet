import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALE_CODES } from "../locale/locales.ts";
import { CSP } from "../page/html.ts";
import { TEXT } from "./i18n/index.ts";

const ROOT = join(import.meta.dir, "..", "..");

// The homepage prints four counts. Each is a fact about the repository, and is held here.
describe("the homepage's counts", () => {
  test("0 dependencies: package.json names none, of any kind", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as Record<string, unknown>;
    for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
      expect(pkg[field]).toBeUndefined();
    }
  });

  test("0 requests once loaded: the page's policy starts from default-src 'none' and opens no connection", () => {
    expect(CSP.startsWith("default-src 'none'")).toBe(true);
    expect(CSP).not.toContain("connect-src");
    expect(CSP).not.toMatch(/https?:/);
  });

  test("3 files: a version is sign.html, one script and one stylesheet", () => {
    const build = readFileSync(join(ROOT, "build.ts"), "utf8");
    expect(build).toContain("sign.html");
    // build.test.ts checks the three files of a real build; here only that the text agrees with it.
    for (const code of LOCALE_CODES) expect(TEXT[code].strings.countFiles).toContain("3");
  });

  test("every locale prints the same numerals", () => {
    for (const code of LOCALE_CODES) {
      const s = TEXT[code].strings;
      expect(s.countDeps).toContain("**0**");
      expect(s.countRequests).toContain("**0**");
      expect(s.countFiles).toContain("**3**");
      expect(s.countHash).toContain("**1**");
    }
  });
});
