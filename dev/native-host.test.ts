import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { encodeFrame, FrameReader, MAX_TO_PAGE } from "./native-host.ts";
import { EXTENSION_ORIGIN, hostManifest, install, isThrowaway } from "./native-host-install.ts";
import vectors from "../vectors/channels.json" with { type: "json" };

describe("Chrome's framing (CHANNELS.md §5)", () => {
  test("a 32-bit little-endian length, then the JSON; read back across any split", () => {
    const frame = encodeFrame({ signthis: "bye" });
    expect([...frame.subarray(0, 4)]).toEqual([18, 0, 0, 0]);
    expect(new TextDecoder().decode(frame.subarray(4))).toBe('{"signthis":"bye"}');
    const two = new Uint8Array([...encodeFrame({ a: 1 }), ...encodeFrame({ signthis: "request", request: "é" })]);
    for (let cut = 0; cut <= two.length; cut++) {
      const reader = new FrameReader();
      expect([...reader.push(two.subarray(0, cut)), ...reader.push(two.subarray(cut))]).toEqual([{ a: 1 }, { signthis: "request", request: "é" }]);
    }
    expect(MAX_TO_PAGE).toBe(1048576);
  });

  test("the frames of vectors/channels.json", () => {
    for (const v of vectors.native.frames) {
      expect(Buffer.from(encodeFrame(v.message)).toString("hex")).toBe(v.hex);
    }
  });
});

describe("installing the test host", () => {
  test("only into a throwaway profile under the temporary directory, never a person's Chrome folders", () => {
    expect(isThrowaway(join(tmpdir(), "profile-x"))).toBe(true);
    expect(isThrowaway("/tmp/profile-y")).toBe(true);
    for (const place of [
      join(homedir(), "Library/Application Support/Google/Chrome"),
      join(homedir(), "Library/Application Support/Chromium"),
      join(homedir(), ".config/google-chrome"),
      homedir(),
      "/Library/Google/Chrome",
      "/tmp/x/Google/Chrome",
      "/etc",
    ]) {
      expect(`${place} ${isThrowaway(place)}`).toBe(`${place} false`);
    }
    expect(() => install({ profile: join(homedir(), "Library/Application Support/Google/Chrome"), app: "example", scenario: "/tmp/s.json" })).toThrow("refused");
  });

  test("writes the manifest and its launcher into <profile>/NativeMessagingHosts", () => {
    const profile = mkdtempSync(join(tmpdir(), "signthis-nm-"));
    try {
      const scenario = join(profile, "scenario.json");
      writeFileSync(scenario, "{}");
      const { manifest, launcher } = install({ profile, app: "example", scenario });
      expect(manifest).toBe(join(profile, "NativeMessagingHosts", "dev.signthis.example.json"));
      expect(JSON.parse(readFileSync(manifest, "utf8"))).toEqual({ name: "dev.signthis.example", description: "SignThis test host for example", path: launcher, type: "stdio", allowed_origins: [EXTENSION_ORIGIN] });
      expect(existsSync(launcher)).toBe(true);
      expect(readFileSync(launcher, "utf8")).toContain("native-host.ts");
    } finally {
      rmSync(profile, { recursive: true, force: true });
    }
    expect(() => hostManifest("Example", "/x")).toThrow();
  });

  test("the host answers a ready with the scenario's request, and logs what it hears", async () => {
    const dir = mkdtempSync(join(tmpdir(), "signthis-host-"));
    try {
      const log = join(dir, "log");
      const scenario = join(dir, "s.json");
      writeFileSync(scenario, JSON.stringify({ log, requests: ['{"v":1}'] }));
      const child = Bun.spawn([process.execPath, join(import.meta.dir, "native-host.ts"), "--scenario", scenario, EXTENSION_ORIGIN], { stdin: "pipe", stdout: "pipe" });
      child.stdin.write(encodeFrame({ signthis: "ready", v: 1, version: "0x00", rpId: "example.com" }));
      await child.stdin.flush();
      const reader = new FrameReader();
      const got: unknown[] = [];
      const stream = child.stdout.getReader();
      while (got.length < 1) {
        const { value, done } = await stream.read();
        if (done) break;
        got.push(...reader.push(value));
      }
      expect(got).toEqual([{ signthis: "request", request: '{"v":1}' }]);
      child.stdin.write(encodeFrame({ signthis: "response", response: "{}" }));
      await child.stdin.flush();
      while (got.length < 2) {
        const { value, done } = await stream.read();
        if (done) break;
        got.push(...reader.push(value));
      }
      expect(got[1]).toEqual({ signthis: "bye" });
      child.stdin.end();
      await child.exited;
      const lines = readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
      expect(lines[0].start).toBe(EXTENSION_ORIGIN);
      expect(lines.some((l) => l.in?.signthis === "ready")).toBe(true);
      expect(lines.at(-1).end).toBe("stdin closed");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
