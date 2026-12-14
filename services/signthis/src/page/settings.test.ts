import { describe, expect, test } from "bun:test";
import { DEFAULT_RP_ID, isRpId, parseRpId, permissionPattern, RP_ID_KEY, rpIdFromStorage } from "./settings.ts";

describe("the extension's rpId (DEPLOY.md §2)", () => {
  test("the default is getvela.app, stored under one key", () => {
    expect(DEFAULT_RP_ID).toBe("getvela.app");
    expect(RP_ID_KEY).toBe("rpId");
    expect(isRpId(DEFAULT_RP_ID)).toBe(true);
  });

  test("nothing stored is the default; a stored rpId is the person's choice", () => {
    expect(rpIdFromStorage(undefined)).toEqual({ rpId: "getvela.app", chosen: false });
    expect(rpIdFromStorage("example.com")).toEqual({ rpId: "example.com", chosen: true });
    expect(rpIdFromStorage("getvela.app")).toEqual({ rpId: "getvela.app", chosen: true });
  });

  test("a damaged setting is no rpId, never the default", () => {
    for (const stored of ["Example.com", "https://example.com", "localhost", 42, null, {}, ""]) {
      expect(rpIdFromStorage(stored)).toEqual({ rpId: "", chosen: true });
    }
  });

  test("accepts host names of two labels or more", () => {
    for (const name of ["example.com", "sign.example.co.uk", "a-b.example", "xn--bcher-kva.de", "1password.com", `${"a".repeat(63)}.com`, `${"abcdefghi.".repeat(25)}com`]) {
      expect(parseRpId(name)).toEqual({ rpId: name });
    }
  });

  test("forgives spaces and capitals, nothing else", () => {
    expect(parseRpId("  Example.COM \n")).toEqual({ rpId: "example.com" });
    expect(isRpId("Example.com")).toBe(false);
    expect(isRpId(" example.com")).toBe(false);
  });

  test("refuses what is not a host name, with the reason", () => {
    const cases: [string, string][] = [
      ["", "empty"],
      ["   ", "empty"],
      ["https://example.com", "not_a_host"],
      ["example.com/", "not_a_host"],
      ["example.com:443", "not_a_host"],
      ["example.com.", "not_a_host"],
      [".example.com", "not_a_host"],
      ["exa mple.com", "not_a_host"],
      ["-example.com", "not_a_host"],
      ["example-.com", "not_a_host"],
      ["exa_mple.com", "not_a_host"],
      ["bücher.de", "not_a_host"],
      ["example..com", "not_a_host"],
      ["localhost", "single_label"],
      ["com", "single_label"],
      ["192.168.1.1", "ip_address"],
      ["example.123", "ip_address"],
      [`${"a".repeat(64)}.com`, "too_long"],
      [`${"abcdefghi.".repeat(26)}com`, "too_long"],
    ];
    for (const [text, problem] of cases) {
      expect(`${text} ${JSON.stringify(parseRpId(text))}`).toBe(`${text} ${JSON.stringify({ problem })}`);
    }
  });

  test("the host permission is https://<rpId>/*, which is what Chrome checks", () => {
    expect(permissionPattern("getvela.app")).toBe("https://getvela.app/*");
    expect(permissionPattern("sign.example.com")).toBe("https://sign.example.com/*");
  });
});
