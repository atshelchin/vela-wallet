import { describe, expect, test } from "bun:test";
import { errorAnswer, prepare, RequestError, utf8Encode } from "../core/index.ts";
import { signinRequest } from "../requester/requests.ts";
import { hostUnder, isDomainRpId, parentRpId, passkeysLine, webRpId } from "./rp-id.ts";

// DEPLOY.md §2: on the web the page signs for its own host name only (SIGNTHIS-PROTOCOL-002); a
// request that names another rpId, a domain the host is under included, is wrong_rp.

const ID = `0x${"11".repeat(16)}`;
const NONCE = `0x${"22".repeat(16)}`;

/** A sign-in request naming `rpId`; undefined: a request that names none. */
function requestBytes(rpId: string | undefined): Uint8Array {
  const { request } = signinRequest(rpId ?? "x.example", ID, NONCE);
  const copy: Record<string, unknown> = { ...(request as unknown as Record<string, unknown>) };
  if (rpId === undefined) delete copy.rpId;
  return utf8Encode(JSON.stringify(copy));
}

/** prepare() as the web page calls it on `host`: the rpId signed for, or the error's code and reason. */
function onHost(host: string, rpId: string | undefined): string {
  try {
    return prepare(requestBytes(rpId), (named) => webRpId(named, host)).rpId;
  } catch (error) {
    if (!(error instanceof RequestError)) throw error;
    return `${error.code} / ${error.reason}`;
  }
}

describe("a host under an rpId, label by label", () => {
  test("the domain itself and a name under it", () => {
    expect(hostUnder("getvela.app", "getvela.app")).toBe(true);
    expect(hostUnder("signthis.getvela.app", "getvela.app")).toBe(true);
    expect(hostUnder("a.b.getvela.app", "getvela.app")).toBe(true);
  });

  test("a look-alike, a longer name, a parent, a trailing dot, capitals: not under it", () => {
    expect(hostUnder("evilgetvela.app", "getvela.app")).toBe(false);
    expect(hostUnder("signthis-getvela.app", "getvela.app")).toBe(false);
    expect(hostUnder("getvela.app.evil", "getvela.app")).toBe(false);
    expect(hostUnder("app", "getvela.app")).toBe(false);
    expect(hostUnder("getvela.app.", "getvela.app")).toBe(false);
    expect(hostUnder("SignThis.GetVela.app", "getvela.app")).toBe(false);
    // An rpId longer than the host is never one the host is under.
    expect(hostUnder("getvela.app", "signthis.getvela.app")).toBe(false);
  });
});

describe("an rpId that is a domain (the rule the build used to apply)", () => {
  test("lowercase, two labels or more, letters, digits, inner hyphens, xn--", () => {
    expect(isDomainRpId("getvela.app")).toBe(true);
    expect(isDomainRpId("signthis.getvela.app")).toBe(true);
    expect(isDomainRpId("xn--bcher-kva.example.com")).toBe(true);
    expect(isDomainRpId("a-b.c0.app")).toBe(true);
  });

  test("not: a single label, upper case, spaces, a trailing dot, an IP address, a scheme, a port", () => {
    for (const bad of ["app", "localhost", "GetVela.app", "GETVELA.APP", " getvela.app", "getvela.app ", "getvela.app.", ".getvela.app", "192.168.1.10", "127.0.0.1", "0.0.1", "[::1]", "https://getvela.app", "getvela.app/", "getvela.app:443", "-getvela.app", "get_vela.app", `${"a".repeat(64)}.app`, ""]) {
      expect(`${JSON.stringify(bad)}: ${isDomainRpId(bad)}`).toBe(`${JSON.stringify(bad)}: false`);
    }
  });

  test("not a special-use name", () => {
    for (const name of ["dev.localhost", "printer.local", "x.test", "x.example", "x.invalid", "x.onion", "corp.internal", "x.arpa"]) {
      expect(`${name}: ${isDomainRpId(name)}`).toBe(`${name}: false`);
    }
  });

  test("a public suffix cannot be told without the Public Suffix List: the browser refuses it", () => {
    expect(isDomainRpId("co.uk")).toBe(true);
  });
});

describe("the rpId the web page signs for", () => {
  test("none named: the host name, as before", () => {
    expect(webRpId(undefined, "signthis.getvela.app")).toBe("signthis.getvela.app");
    expect(webRpId(undefined, "localhost")).toBe("localhost");
  });

  test("the host name itself, and nothing else (SIGNTHIS-PROTOCOL-002)", () => {
    expect(webRpId("signthis.getvela.app", "signthis.getvela.app")).toBe("signthis.getvela.app");
    expect(webRpId("getvela.app", "getvela.app")).toBe("getvela.app");
    // On loopback, the host name as it is: localhost signs for localhost.
    expect(webRpId("localhost", "localhost")).toBe("localhost");
  });

  test("refused: a domain the host is under, although the browser would allow it", () => {
    expect(webRpId("getvela.app", "signthis.getvela.app")).toBeNull();
    expect(webRpId("getvela.app", "a.b.getvela.app")).toBeNull();
    expect(webRpId("b.getvela.app", "a.b.getvela.app")).toBeNull();
    expect(webRpId("example.com", "sign.example.com")).toBeNull();
  });

  test("a parent domain is told apart, for the words that point to the extension", () => {
    expect(parentRpId("getvela.app", "signthis.getvela.app")).toBe(true);
    expect(parentRpId("getvela.app", "a.b.getvela.app")).toBe(true);
    for (const [named, host] of [
      [undefined, "signthis.getvela.app"],
      ["signthis.getvela.app", "signthis.getvela.app"],
      ["getvela.app", "evilgetvela.app"],
      ["evil.example", "signthis.getvela.app"],
      ["x.signthis.getvela.app", "signthis.getvela.app"],
      ["app", "signthis.getvela.app"],
      ["localhost", "dev.localhost"],
    ] as const) {
      expect(`${named} on ${host}: ${parentRpId(named, host)}`).toBe(`${named} on ${host}: false`);
    }
  });

  test("refused: a domain the host is not under", () => {
    expect(webRpId("getvela.app", "evilgetvela.app")).toBeNull();
    expect(webRpId("getvela.app", "getvela.app.evil")).toBeNull();
    expect(webRpId("getvela.app", "signthis.dev")).toBeNull();
    expect(webRpId("evil.example", "signthis.getvela.app")).toBeNull();
    // Longer than the host: a name under the host is not one the host may claim.
    expect(webRpId("x.signthis.getvela.app", "signthis.getvela.app")).toBeNull();
    expect(webRpId("getvela.app", "localhost")).toBeNull();
  });

  test("refused: an rpId the host is under but that is not a domain", () => {
    // A single label: the top-level domain.
    expect(webRpId("app", "signthis.getvela.app")).toBeNull();
    // Upper case and a trailing dot are not the host name, written another way.
    expect(webRpId("GetVela.app", "signthis.getvela.app")).toBeNull();
    expect(webRpId("SIGNTHIS.GETVELA.APP", "signthis.getvela.app")).toBeNull();
    expect(webRpId("getvela.app.", "signthis.getvela.app")).toBeNull();
    // A part of an IP address.
    expect(webRpId("0.0.1", "127.0.0.1")).toBeNull();
    expect(webRpId("168.1.10", "192.168.1.10")).toBeNull();
    // A special-use name.
    expect(webRpId("localhost", "dev.localhost")).toBeNull();
    expect(webRpId("box.test", "sign.box.test")).toBeNull();
  });

  test("through prepare(): the rpId used, or wrong_rp / rp_id_differs before anything is read further", () => {
    expect(onHost("signthis.getvela.app", undefined)).toBe("signthis.getvela.app");
    expect(onHost("signthis.getvela.app", "signthis.getvela.app")).toBe("signthis.getvela.app");
    expect(onHost("localhost", "localhost")).toBe("localhost");
    for (const [host, rpId] of [
      ["evilgetvela.app", "getvela.app"],
      ["getvela.app.evil", "getvela.app"],
      ["signthis.getvela.app", "app"],
      ["signthis.getvela.app", "GetVela.app"],
      ["signthis.getvela.app", "getvela.app."],
      ["signthis.getvela.app", "x.signthis.getvela.app"],
      ["127.0.0.1", "0.0.1"],
      ["signthis.dev", "getvela.app"],
      ["signthis.getvela.app", "getvela.app"],
      ["a.b.getvela.app", "getvela.app"],
    ] as const) {
      expect(`${host} ${rpId}: ${onHost(host, rpId)}`).toBe(`${host} ${rpId}: wrong_rp / rp_id_differs`);
    }
  });

  test("a request with an earlier fault is still answered for that fault", () => {
    const request = JSON.parse(new TextDecoder().decode(requestBytes("evil.example")));
    const bytes = utf8Encode(JSON.stringify({ ...request, extra: 1 }));
    try {
      prepare(bytes, (named) => webRpId(named, "signthis.getvela.app"));
      throw new Error("prepared");
    } catch (error) {
      expect([(error as RequestError).code, (error as RequestError).reason]).toEqual(["malformed", "unknown_field"]);
    }
  });

  test("the answer's signer.rpId is the rpId used", () => {
    const p = prepare(requestBytes("signthis.getvela.app"), (named) => webRpId(named, "signthis.getvela.app"));
    const answer = errorAnswer(p, { version: `0x${"ab".repeat(32)}`, rpId: p.rpId }, "user_rejected", "declined") as { signer: { rpId: string } };
    expect(answer.signer.rpId).toBe("signthis.getvela.app");
  });

  test("one rpId, as the extension passes it, is unchanged: equal or absent, else rp_id_differs", () => {
    expect(prepare(requestBytes("getvela.app"), "getvela.app").rpId).toBe("getvela.app");
    expect(prepare(requestBytes(undefined), "getvela.app").rpId).toBe("getvela.app");
    expect(() => prepare(requestBytes("signthis.getvela.app"), "getvela.app")).toThrow("rp_id_differs");
    expect(() => prepare(requestBytes("getvela.app"), "")).toThrow("no_rp_id");
  });
});

describe("whose passkeys sign, on the first screen (SPEC §4)", () => {
  test("named for get when the rpId is not the host name", () => {
    expect(passkeysLine("get", "getvela.app", "signthis.getvela.app")).toBe("getvela.app");
    expect(passkeysLine("get", "signthis.getvela.app", "signthis.getvela.app")).toBeNull();
    expect(passkeysLine("get", "localhost", "localhost")).toBeNull();
    // The extension: its host name is its id, never the rpId.
    expect(passkeysLine("get", "getvela.app", "akjipodoldpmankbgdefhiljmfjeemhl")).toBe("getvela.app");
  });

  test("not for create: the slip leads with the passkey's site", () => {
    expect(passkeysLine("create", "getvela.app", "signthis.getvela.app")).toBeNull();
  });
});
