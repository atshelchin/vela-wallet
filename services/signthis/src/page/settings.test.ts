import { describe, expect, test } from "bun:test";
import { DEFAULT_RP_IDS, extensionRpId, isRpId, MAX_RP_IDS, parseRpId, permissionPattern, RP_ID_KEY, RP_IDS_KEY, rpIdsFromStorage } from "./settings.ts";

describe("the extension's rpIds (DEPLOY.md §2)", () => {
  test("the default is getvela.app then signthis.getvela.app, stored as a list under one key", () => {
    expect(DEFAULT_RP_IDS).toEqual(["getvela.app", "signthis.getvela.app"]);
    expect(RP_IDS_KEY).toBe("rpIds");
    expect(RP_ID_KEY).toBe("rpId");
    expect(DEFAULT_RP_IDS.every(isRpId)).toBe(true);
  });

  test("nothing stored is the default; a stored list is the person's choice", () => {
    expect(rpIdsFromStorage(undefined)).toEqual({ rpIds: ["getvela.app", "signthis.getvela.app"], chosen: false });
    expect(rpIdsFromStorage(["example.com"])).toEqual({ rpIds: ["example.com"], chosen: true });
    expect(rpIdsFromStorage(["signthis.getvela.app", "getvela.app"])).toEqual({ rpIds: ["signthis.getvela.app", "getvela.app"], chosen: true });
  });

  test("an earlier release's one rpId is a list of that one; the list wins over it", () => {
    expect(rpIdsFromStorage(undefined, "example.com")).toEqual({ rpIds: ["example.com"], chosen: true });
    expect(rpIdsFromStorage(undefined, "getvela.app")).toEqual({ rpIds: ["getvela.app"], chosen: true });
    expect(rpIdsFromStorage(["a.example"], "example.com")).toEqual({ rpIds: ["a.example"], chosen: true });
    expect(rpIdsFromStorage(undefined, "Example.com")).toEqual({ rpIds: [], chosen: true });
  });

  test("a damaged setting is no rpId, never the default", () => {
    const tooMany = Array.from({ length: MAX_RP_IDS + 1 }, (_, i) => `d${i}.example`);
    for (const stored of [["Example.com"], ["https://example.com"], ["localhost"], [42], [null], [], ["a.example", "a.example"], "example.com", 42, null, {}, "", tooMany]) {
      expect(rpIdsFromStorage(stored)).toEqual({ rpIds: [], chosen: true });
    }
  });

  test("a request is signed for the rpId it names when it is in the list, for the first when it names none", () => {
    expect(extensionRpId(undefined, DEFAULT_RP_IDS)).toBe("getvela.app");
    expect(extensionRpId("getvela.app", DEFAULT_RP_IDS)).toBe("getvela.app");
    expect(extensionRpId("signthis.getvela.app", DEFAULT_RP_IDS)).toBe("signthis.getvela.app");
    for (const other of ["example.com", "x.signthis.getvela.app", "app", "GETVELA.APP", ""]) expect(extensionRpId(other, DEFAULT_RP_IDS)).toBeNull();
    expect(extensionRpId(undefined, [])).toBeNull();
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

  test("the host permission asked for is exactly https://<rpId>/*, never a wildcard", () => {
    expect(permissionPattern("getvela.app")).toBe("https://getvela.app/*");
    expect(permissionPattern("sign.example.com")).toBe("https://sign.example.com/*");
  });
});
