import { describe, expect, test } from "bun:test";
import { ownerOf } from "./layout.ts";

describe("whose deployment the site is", () => {
  test("the official site is nobody's own deployment", () => {
    expect(ownerOf("", "signthis.dev")).toBeNull();
  });
  test("on any other host it is that host's, by the rpId the page signs for there", () => {
    expect(ownerOf("", "sign.yours.example")).toBe("sign.yours.example");
    expect(ownerOf("", "localhost")).toBe("localhost");
    // a look-alike of the official host is not the official host
    expect(ownerOf("", "signthis.dev.example")).toBe("signthis.dev.example");
    expect(ownerOf("", "www.signthis.dev")).toBe("www.signthis.dev");
  });
  test("a build with a fixed rpId is that domain's, wherever it is served", () => {
    expect(ownerOf("getvela.app", "signthis.getvela.app")).toBe("getvela.app");
    expect(ownerOf("getvela.app", "signthis.dev")).toBe("getvela.app");
  });
});
