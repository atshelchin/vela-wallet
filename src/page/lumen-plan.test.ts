import { describe, expect, test } from "bun:test";
import { Receiver, scanCellGrid, Sender } from "../lumen/index.ts";
import { DEFAULT_EXPLAINER, EXPLAINER, explainerHost, explainerName, inspectUrl, isExplainerOrigin } from "./explainer.ts";
import { base64urlDecode } from "./base64url.ts";
import { framesPerPass, MIN_CELLS, Pacer, planCode, QUIET, STEPS } from "./lumen-plan.ts";

const desktop = { width: 360, height: 600, mmPerPx: 0.25 };
const phone = { width: 336, height: 500, mmPerPx: 0.165 };

describe("Lumen Code plan", () => {
  test("the ladder: C8, then C4, then C2 at a lower rate", () => {
    expect(STEPS.map((s) => s.mode)).toEqual([2, 1, 0]);
    expect(STEPS[0]!.fps).toBe(12);
    expect(STEPS.at(-1)!.fps).toBeLessThan(12);
    for (let i = 1; i < STEPS.length; i++) {
      expect(STEPS[i]!.pitchScale).toBeGreaterThan(STEPS[i - 1]!.pitchScale);
    }
  });

  test("a small file gets the smallest grid with the largest integer cells that fit", () => {
    const plan = planCode({ ...desktop, payloadLength: 400, step: 0 });
    expect(plan).toMatchObject({ mode: 2, cells: MIN_CELLS, fps: 12 });
    expect(plan.cellPx).toBe(Math.floor(360 / (MIN_CELLS + 2 * QUIET)));
    expect(Number.isInteger(plan.cellPx)).toBe(true);
    expect(plan.size).toBe((plan.cells + 2 * QUIET) * plan.cellPx);
    expect(plan.size).toBeLessThanOrEqual(360);
  });

  test("a large file gets a denser grid, never finer than the minimum pitch", () => {
    for (const box of [desktop, phone]) {
      const plan = planCode({ ...box, payloadLength: 20000, step: 0 });
      expect(plan.cells).toBeGreaterThan(MIN_CELLS);
      expect(plan.cellPx * box.mmPerPx).toBeGreaterThanOrEqual(0.75);
      // Within the target, unless the box allows no denser grid.
      const denser = planCode({ ...box, width: box.width * 2, height: box.height * 2, payloadLength: 20000, step: 0 });
      expect(plan.framesPerPass <= STEPS[0]!.targetFrames || denser.cells > plan.cells).toBe(true);
    }
  });

  test("each step down has cells at least as large", () => {
    for (const payloadLength of [400, 1600, 20000]) {
      const sizes = STEPS.map((_, step) => planCode({ ...phone, payloadLength, step }).cellPx);
      expect(sizes[1]!).toBeGreaterThanOrEqual(sizes[0]!);
      expect(sizes[2]!).toBeGreaterThanOrEqual(sizes[1]!);
    }
  });

  test("a box too small for 40 cells still gets 40", () => {
    const plan = planCode({ width: 100, height: 100, mmPerPx: 0.25, payloadLength: 400, step: 0 });
    expect(plan.cells).toBe(MIN_CELLS);
    expect(plan.cellPx).toBe(2);
  });

  test("framesPerPass agrees with what a receiver needs on a perfect channel", () => {
    const file = new TextEncoder().encode(JSON.stringify({ data: "ab".repeat(900) }));
    for (const [cells, mode] of [[40, 2], [60, 1], [52, 0]] as const) {
      const sender = new Sender("f.json", file, { X: cells, Y: cells, mode, tid: 7, firstSeq: 0 });
      const receiver = new Receiver();
      let frames = 0;
      for (; frames < 500; ) {
        const f = sender.nextFrame();
        frames++;
        if (receiver.pushFrame(scanCellGrid(f.cells, cells, cells)!).file !== null) break;
      }
      const pass = framesPerPass(cells, mode, file.length);
      expect(frames).toBeGreaterThanOrEqual(pass);
      expect(frames).toBeLessThanOrEqual(pass + 3);
    }
  });

  test("the pacer keeps 12 fps on a 60 Hz display and restarts after a stall", () => {
    const pacer = new Pacer(12);
    const flips: number[] = [];
    for (let i = 0; i < 600; i++) {
      const now = 1000 + i * (1000 / 60);
      if (pacer.due(now)) flips.push(now);
    }
    expect(flips.length).toBeGreaterThanOrEqual(119);
    expect(flips.length).toBeLessThanOrEqual(121);
    const gaps = flips.slice(1).map((t, i) => t - flips[i]!);
    expect(Math.min(...gaps)).toBeGreaterThan(80);
    expect(Math.max(...gaps)).toBeLessThan(86);
    // A hidden tab: no animation frames for 10 s, then one flip at once and the pace again.
    expect(pacer.due(20000)).toBe(true);
    expect(pacer.due(20000 + 1000 / 60)).toBe(false);
  });
});

describe("explainer hand-off (SPEC §4.1)", () => {
  test("the default explainer, and the link carries the request byte for byte", () => {
    expect(EXPLAINER).toBe("https://elume.dev");
    expect(explainerHost(EXPLAINER)).toBe("elume.dev");
    const bytes = new TextEncoder().encode('{"v":1,"x":"é\u0000"}');
    const url = inspectUrl(EXPLAINER, bytes);
    expect(url.startsWith("https://elume.dev/inspect#r=")).toBe(true);
    expect(base64urlDecode(url.slice(url.indexOf("#r=") + 3))).toEqual(bytes);
  });

  test("the page names the explainer after its host", () => {
    expect(explainerName(DEFAULT_EXPLAINER)).toBe("Elume");
    expect(explainerName("https://explain.example:8443")).toBe("Explain");
  });

  test("only an https origin is accepted as an explainer", () => {
    expect(isExplainerOrigin("https://elume.dev")).toBe(true);
    expect(isExplainerOrigin("https://explain.example:8443")).toBe(true);
    expect(isExplainerOrigin("https://elume.dev/")).toBe(false);
    expect(isExplainerOrigin("https://elume.dev/x")).toBe(false);
    expect(isExplainerOrigin("http://elume.dev")).toBe(false);
    expect(isExplainerOrigin("elume.dev")).toBe(false);
  });
});
