import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { LOCALE_CODES } from "../locale/locales.ts";
import type { Requester } from "./channel.ts";
import { type Deployment, hostUnder, placeAllowed, standingOf, verdictOf, warnsAbout } from "./deployment.ts";
import { originProblem, readDeployment, rpIdProblem } from "./deployment-check.ts";
import { askerAckItem, askerWarning, standingText } from "./deployment-view.ts";
import { DEPLOYMENT_WORDS } from "./deployment-words.ts";
import { format, slots, stringsFor } from "./i18n.ts";
import { explain } from "./outcome.ts";

// Vela's deployment (deployments/getvela.json), and the same with policy `refuse`.
const vela = readDeployment({
  rpId: "getvela.app",
  knownOrigins: ["https://wallet.getvela.app", "https://getvela.app", "chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl"],
  knownApps: ["vela"],
  others: "warn",
})!;
const refusing: Deployment = { ...vela, known: { ...vela.known!, others: "refuse" } };

const origin = (o: string): Requester => ({ kind: "origin", origin: o });
const app = (a: string | null): Requester => ({ kind: "app", app: a });

describe("S1: the host a page with a fixed rpId runs on (DEPLOY §2)", () => {
  test("the domain itself and a name under it, label by label", () => {
    expect(hostUnder("getvela.app", "getvela.app")).toBe(true);
    expect(hostUnder("signthis.getvela.app", "getvela.app")).toBe(true);
    expect(hostUnder("a.b.getvela.app", "getvela.app")).toBe(true);
  });

  test("a look-alike is not under it: a longer label, a suffix, a parent", () => {
    expect(hostUnder("evilgetvela.app", "getvela.app")).toBe(false);
    expect(hostUnder("signthis-getvela.app", "getvela.app")).toBe(false);
    expect(hostUnder("getvela.app.evil.example", "getvela.app")).toBe(false);
    expect(hostUnder("app", "getvela.app")).toBe(false);
    expect(hostUnder("getvela.app.", "getvela.app")).toBe(false);
  });

  test("an IP address, localhost and a name in capitals are not under it", () => {
    expect(hostUnder("127.0.0.1", "getvela.app")).toBe(false);
    expect(hostUnder("[::1]", "getvela.app")).toBe(false);
    expect(hostUnder("localhost", "getvela.app")).toBe(false);
    // A browser reports host names in lowercase; anything else is taken as it is, and fails.
    expect(hostUnder("SignThis.GetVela.app", "getvela.app")).toBe(false);
  });

  test("the page signs only over https, on such a host; an extension package is a wrong host", () => {
    expect(placeAllowed(vela, "https:", "signthis.getvela.app")).toBe(true);
    expect(placeAllowed(vela, "https:", "getvela.app")).toBe(true);
    expect(placeAllowed(vela, "http:", "signthis.getvela.app")).toBe(false);
    expect(placeAllowed(vela, "https:", "evilgetvela.app")).toBe(false);
    expect(placeAllowed(vela, "https:", "signthis.dev")).toBe(false);
    expect(placeAllowed(vela, "chrome-extension:", "akjipodoldpmankbgdefhiljmfjeemhl")).toBe(false);
    expect(placeAllowed(vela, "file:", "")).toBe(false);
  });

  test("localhost only in a development build, and then only localhost", () => {
    for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
      expect(placeAllowed(vela, "http:", host)).toBe(false);
      expect(placeAllowed(vela, "https:", host)).toBe(false);
      expect(placeAllowed({ ...vela, dev: true }, "http:", host)).toBe(true);
    }
    expect(placeAllowed({ ...vela, dev: true }, "http:", "dev.localhost")).toBe(false);
    expect(placeAllowed({ ...vela, dev: true }, "http:", "signthis.getvela.app")).toBe(false);
    expect(placeAllowed({ ...vela, dev: true }, "https:", "evilgetvela.app")).toBe(false);
  });

  test("without a fixed rpId, any https host", () => {
    const listOnly: Deployment = { ...vela, rpId: null };
    expect(placeAllowed(listOnly, "https:", "sign.example.com")).toBe(true);
    expect(placeAllowed(listOnly, "http:", "sign.example.com")).toBe(false);
  });
});

describe("the build's check of the options", () => {
  test("an rpId: a lowercase domain of two labels or more, not an IP, not a special-use name", () => {
    expect(rpIdProblem("getvela.app")).toBeNull();
    expect(rpIdProblem("xn--bcher-kva.example.com")).toBeNull();
    expect(rpIdProblem("GetVela.app")).toContain("lowercase");
    expect(rpIdProblem(" getvela.app")).toContain("lowercase");
    expect(rpIdProblem("app")).toContain("two labels");
    expect(rpIdProblem("localhost")).toContain("two labels");
    expect(rpIdProblem("192.168.1.10")).toContain("IP address");
    expect(rpIdProblem("[::1]")).not.toBeNull();
    expect(rpIdProblem("https://getvela.app")).not.toBeNull();
    expect(rpIdProblem("getvela.app/")).not.toBeNull();
    expect(rpIdProblem("getvela.app.")).not.toBeNull();
    expect(rpIdProblem("getvela.app:443")).not.toBeNull();
    expect(rpIdProblem("-getvela.app")).not.toBeNull();
    expect(rpIdProblem("get_vela.app")).not.toBeNull();
    expect(rpIdProblem(`${"a".repeat(64)}.app`)).not.toBeNull();
    for (const name of ["dev.localhost", "printer.local", "x.test", "x.example", "x.invalid", "x.onion", "corp.internal", "x.arpa"]) {
      expect(`${name}: ${rpIdProblem(name)}`).toContain("special-use");
    }
    // A public suffix cannot be told without the Public Suffix List: the browser refuses it (DEPLOY §2).
    expect(rpIdProblem("co.uk")).toBeNull();
  });

  test("a known origin: exactly as the browser reports it", () => {
    expect(originProblem("https://wallet.getvela.app", false)).toBeNull();
    expect(originProblem("https://wallet.getvela.app:8443", false)).toBeNull();
    expect(originProblem("chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl", false)).toBeNull();
    expect(originProblem("https://wallet.getvela.app/", false)).toContain("exactly");
    expect(originProblem("https://Wallet.getvela.app", false)).toContain("exactly");
    expect(originProblem("https://wallet.getvela.app/sign", false)).toContain("exactly");
    expect(originProblem("https://wallet.getvela.app:443", false)).toContain("exactly");
    expect(originProblem("http://wallet.getvela.app", false)).not.toBeNull();
    expect(originProblem("chrome-extension://short", false)).not.toBeNull();
    expect(originProblem("chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhz", false)).not.toBeNull();
    expect(originProblem("wallet.getvela.app", false)).not.toBeNull();
    expect(originProblem("null", false)).not.toBeNull();
    expect(originProblem("http://localhost:8788", false)).toContain("--dev-localhost");
    expect(originProblem("http://localhost:8788", true)).toBeNull();
    expect(originProblem("http://127.0.0.1:8788", true)).toBeNull();
    expect(originProblem("http://evil.example", true)).not.toBeNull();
  });

  test("no options: no deployment, the default build", () => {
    expect(readDeployment({})).toBeNull();
    expect(readDeployment({ knownOrigins: [], knownApps: [] })).toBeNull();
  });

  test("lists are sorted, so the same options in any order give the same deployment", () => {
    const a = readDeployment({ rpId: "getvela.app", knownOrigins: ["https://b.example", "https://a.example"], knownApps: ["zed", "vela"], others: "warn" });
    const b = readDeployment({ knownApps: ["vela", "zed"], others: "warn", knownOrigins: ["https://a.example", "https://b.example"], rpId: "getvela.app" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a).toEqual({ rpId: "getvela.app", known: { origins: ["https://a.example", "https://b.example"], apps: ["vela", "zed"], others: "warn" }, dev: false });
  });

  test("a fixed rpId alone, or a list alone", () => {
    expect(readDeployment({ rpId: "getvela.app" })).toEqual({ rpId: "getvela.app", known: null, dev: false });
    expect(readDeployment({ knownApps: ["vela"], others: "refuse" })).toEqual({ rpId: null, known: { origins: [], apps: ["vela"], others: "refuse" }, dev: false });
  });

  test("what it refuses", () => {
    expect(() => readDeployment({ knownApps: ["vela"] })).toThrow('"refuse" or "warn"');
    expect(() => readDeployment({ others: "warn" })).toThrow("needs a list");
    expect(() => readDeployment({ knownApps: ["vela"], others: "allow" })).toThrow('"refuse" or "warn"');
    expect(() => readDeployment({ knownApps: ["Vela"], others: "warn" })).toThrow("a–z");
    expect(() => readDeployment({ knownApps: ["signthis-vela"], others: "warn" })).toThrow("a–z");
    expect(() => readDeployment({ knownApps: ["vela", "vela"], others: "warn" })).toThrow("twice");
    expect(() => readDeployment({ knownOrigins: "https://a.example", others: "warn" })).toThrow("list of strings");
    expect(() => readDeployment({ rpId: "GETVELA.APP" })).toThrow("lowercase");
    expect(() => readDeployment({ rpId: 1 })).toThrow("string");
    expect(() => readDeployment({ dev: true })).toThrow("--dev-localhost");
    expect(() => readDeployment({ knownOrigins: ["http://localhost:8788"], others: "warn" })).toThrow("--dev-localhost");
    expect(readDeployment({ rpId: "getvela.app", knownOrigins: ["http://localhost:8788"], others: "warn", dev: true })?.dev).toBe(true);
  });
});

describe("S2: who is known, per channel (CHANNELS §1, §2)", () => {
  test("postMessage: an origin on the list is known; any other is not", () => {
    expect(standingOf(vela.known!, origin("https://wallet.getvela.app"))).toBe("known");
    expect(standingOf(vela.known!, origin("chrome-extension://bjbdmnmpgcfkocfcfdocopkioacojkhl"))).toBe("known");
    expect(standingOf(vela.known!, origin("https://evil.example"))).toBe("unknown");
    // Exactly: another scheme, port or subdomain is another origin.
    expect(standingOf(vela.known!, origin("http://wallet.getvela.app"))).toBe("unknown");
    expect(standingOf(vela.known!, origin("https://wallet.getvela.app:8443"))).toBe("unknown");
    expect(standingOf(vela.known!, origin("https://x.wallet.getvela.app"))).toBe("unknown");
  });

  test("URL channel: a listed app is a known destination, never a known asker; no app or another app is unknown", () => {
    expect(standingOf(vela.known!, app("vela"))).toBe("known-destination");
    expect(standingOf(vela.known!, app("evil"))).toBe("unknown");
    expect(standingOf(vela.known!, app(null))).toBe("unknown");
    expect(standingOf(vela.known!, { kind: "unknown" })).toBe("unknown");
  });

  test("under warn: everyone is served; only the unknown are warned about", () => {
    expect(verdictOf(vela, true, origin("https://wallet.getvela.app"))).toEqual({ kind: "serve", standing: "known" });
    expect(verdictOf(vela, true, origin("https://evil.example"))).toEqual({ kind: "serve", standing: "unknown" });
    expect(verdictOf(vela, true, app("vela"))).toEqual({ kind: "serve", standing: "known-destination" });
    expect(verdictOf(vela, true, app("evil"))).toEqual({ kind: "serve", standing: "unknown" });
    expect(verdictOf(vela, true, app(null))).toEqual({ kind: "serve", standing: "unknown" });
    expect(warnsAbout({ ...origin("https://evil.example"), standing: "unknown" })).toBe(true);
    expect(warnsAbout({ ...origin("https://wallet.getvela.app"), standing: "known" })).toBe(false);
    expect(warnsAbout({ ...app("vela"), standing: "known-destination" })).toBe(false);
    expect(warnsAbout(origin("https://evil.example"))).toBe(false);
  });

  test("under refuse: the unknown get no screen; the known and a listed app's link are served", () => {
    expect(verdictOf(refusing, true, origin("https://wallet.getvela.app"))).toEqual({ kind: "serve", standing: "known" });
    expect(verdictOf(refusing, true, origin("https://evil.example"))).toEqual({ kind: "refuse" });
    expect(verdictOf(refusing, true, app("vela"))).toEqual({ kind: "serve", standing: "known-destination" });
    expect(verdictOf(refusing, true, app("evil"))).toEqual({ kind: "refuse" });
    expect(verdictOf(refusing, true, app(null))).toEqual({ kind: "refuse" });
    expect(verdictOf(refusing, true, { kind: "unknown" })).toEqual({ kind: "refuse" });
  });

  test("a wrong host comes first, for every requester; a deployment without a list serves everyone alike", () => {
    for (const d of [vela, refusing]) {
      expect(verdictOf(d, false, origin("https://wallet.getvela.app"))).toEqual({ kind: "wrong_host" });
      expect(verdictOf(d, false, app("vela"))).toEqual({ kind: "wrong_host" });
    }
    const rpOnly: Deployment = { rpId: "getvela.app", known: null, dev: false };
    expect(verdictOf(rpOnly, true, origin("https://evil.example"))).toEqual({ kind: "serve" });
  });
});

describe("the warning and the acknowledgement (SPEC §4)", () => {
  const en = stringsFor("en");
  const zh = stringsFor("zh-CN");
  const unknownSite: Requester = { ...origin("https://evil.example"), standing: "unknown" };

  test("the warning says what can be said on each channel", () => {
    expect(askerWarning(en, unknownSite)).toBe("Unknown requester: https://evil.example is not on this page's list. Sign only if you know and trust it.");
    expect(askerWarning(en, { ...app("evil"), standing: "unknown" })).toBe(
      "Unknown requester: anyone can make a link to this page, and the app “evil” is not on its list. Sign only if you know where the link came from.",
    );
    expect(askerWarning(en, { ...app(null), standing: "unknown" })).toBe("Unknown requester: anyone can make a link to this page, and this one names no app. Sign only if you know where it came from.");
    expect(askerWarning(zh, unknownSite)).toBe("请求方不明：https://evil.example 不在本页的名单上。只有你认识并信任它时才签名。");
  });

  test("none for a known requester, a listed app, or a build without a list", () => {
    expect(askerWarning(en, { ...origin("https://wallet.getvela.app"), standing: "known" })).toBeNull();
    expect(askerWarning(en, { ...app("vela"), standing: "known-destination" })).toBeNull();
    expect(askerWarning(en, origin("https://evil.example"))).toBeNull();
    expect(askerAckItem(en, { ...app("vela"), standing: "known-destination" })).toBeNull();
  });

  /** The sentence of the checkbox as render.ts builds it: the requester's item first, then the others. */
  const ack = (s: ReturnType<typeof stringsFor>, requester: Requester, others: string[]) =>
    s.text(s.t.ack, { items: s.list([askerAckItem(s, requester), ...others].filter((i) => i !== null)) });

  test("the acknowledgement: the unknown requester alone", () => {
    expect(ack(en, unknownSite, [])).toBe("I have checked the unknown requester and still want to sign.");
    expect(ack(zh, unknownSite, [])).toBe("我已核对不明的请求方，仍要签名。");
  });

  test("the acknowledgement: with the existing items, first", () => {
    expect(ack(en, unknownSite, [en.count(en.t.ackOpaque, 2)])).toBe("I have checked the unknown requester and the 2 opaque values and still want to sign.");
    expect(ack(en, unknownSite, [en.count(en.t.ackDangerous, 1), en.t.ackClaimDiffers])).toBe(
      "I have checked the unknown requester, the dangerous call, and the difference between what the requester says and what is signed and still want to sign.",
    );
    expect(ack(zh, unknownSite, [zh.count(zh.t.ackOpaque, 2)])).toBe("我已核对不明的请求方和这 2 个不透明的值，仍要签名。");
  });

  test("the acknowledgement of a known requester is as before", () => {
    const known: Requester = { ...origin("https://wallet.getvela.app"), standing: "known" };
    expect(ack(en, known, [en.count(en.t.ackOpaque, 1)])).toBe("I have checked the opaque value and still want to sign.");
  });

  test("Details: the row's words for each standing", () => {
    expect(standingText(en, "known")).toBe("yes, this origin");
    expect(standingText(en, "known-destination")).toBe("the app the answer goes to; who made the link is not known");
    expect(standingText(en, "unknown")).toBe("no");
  });
});

describe("the answers' explanations (outcome.ts), behind the build's flag", () => {
  const en = stringsFor("en");
  const flag = globalThis as { SIGNTHIS_DEPLOYED?: boolean };
  beforeEach(() => {
    flag.SIGNTHIS_DEPLOYED = true;
  });
  afterEach(() => {
    delete flag.SIGNTHIS_DEPLOYED;
  });

  test("wrong_rp / wrong_host and refused / unknown_requester, in a deployment's build", () => {
    expect(explain(en, "wrong_rp", "wrong_host", "getvela.app")).toEqual(["This page signs for getvela.app and runs only on that domain or under it. It is running elsewhere, so it signs nothing."]);
    expect(explain(en, "refused", "unknown_requester", "getvela.app")).toEqual(["This page refuses to sign this request:", "it serves only the requesters on its list, and this one is not on it."]);
    // The other reasons are explained as before.
    expect(explain(en, "wrong_rp", "rp_id_differs", "getvela.app")).toEqual([en.text(en.t.explain.wrong_rp, { rpId: "getvela.app" })]);
    expect(explain(en, "refused", "no_expiry", "getvela.app")).toEqual([en.t.explain.refused, en.t.refusal.no_expiry]);
  });

  test("without the flag (a build without options) the code is as it was", () => {
    delete flag.SIGNTHIS_DEPLOYED;
    expect(explain(en, "wrong_rp", "wrong_host", "getvela.app")).toEqual([en.text(en.t.explain.wrong_rp, { rpId: "getvela.app" })]);
    expect(explain(en, "refused", "unknown_requester", "x")).toEqual([en.t.explain.refused, "unknown_requester"]);
  });
});

describe("the words in every language (deployment-words.ts)", () => {
  /** Every leaf: "path" → text. */
  const leaves = (value: object, prefix = ""): Map<string, string> => {
    const out = new Map<string, string>();
    for (const [key, inner] of Object.entries(value)) {
      const path = prefix === "" ? key : `${prefix}.${key}`;
      if (typeof inner === "string") out.set(path, inner);
      else for (const [p, leaf] of leaves(inner as object, path)) out.set(p, leaf);
    }
    return out;
  };
  const EN = leaves(DEPLOYMENT_WORDS.en);
  /** Words a language writes as English does, on purpose. */
  const SAME: Partial<Record<string, string[]>> = { "es-MX": ["list.unknown"], it: ["list.unknown"] };

  test("one entry per locale", () => {
    expect(Object.keys(DEPLOYMENT_WORDS).sort()).toEqual([...LOCALE_CODES].sort());
  });

  for (const code of LOCALE_CODES) {
    test(`${code}: the keys and slots of English, every template fills, nothing left in English`, () => {
      const mine = leaves(DEPLOYMENT_WORDS[code]);
      expect([...mine.keys()].sort()).toEqual([...EN.keys()].sort());
      for (const [path, text] of EN) {
        const own = mine.get(path)!;
        expect(`${path}: ${slots(own).sort().join(",")}`).toBe(`${path}: ${slots(text).sort().join(",")}`);
        expect(own.trim()).not.toBe("");
        const filled = format(own, Object.fromEntries(slots(own).map((name) => [name, `<${name}>`])));
        expect(`${path}: ${/[{}]/.test(filled) ? filled : "ok"}`).toBe(`${path}: ok`);
        if (code !== "en" && !(SAME[code] ?? []).includes(path)) expect(`${path}: ${own}`).not.toBe(`${path}: ${text}`);
      }
    });
  }
});
