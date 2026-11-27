import { describe, expect, test } from "bun:test";
import { decodeFramePackets, ECC_PERCENT, FrameRenderer, Receiver, scanCellGrid, scanImage, Sender, type SenderFrame } from "../lumen/index.ts";
import { camera, type Picture } from "../lumen/test-camera.ts";
import { DEFAULT_EXPLAINER, EXPLAINER, explainerHost, explainerName, inspectUrl, isExplainerOrigin } from "./explainer.ts";
import { base64urlDecode } from "./base64url.ts";
import {
  bytesPerFrame,
  DEFAULT_SPEED,
  ECC_LEVEL,
  framesPerPass,
  MAX_ASPECT,
  MAX_CELLS,
  MIN_CELLS,
  MODE,
  Pacer,
  type Plan,
  planCode,
  QUIET,
  refreshFraction,
  refreshFromTimestamps,
  rememberedSpeed,
  rememberSpeed,
  SPEED_IDS,
  SPEED_KEY,
  SPEEDS,
  DENSITY,
  type SpeedId,
  speedFps,
} from "./lumen-plan.ts";

/** An area the code may fill, in CSS pixels, with its device pixel ratio and millimetres per CSS pixel. */
interface Area {
  css: [number, number];
  dpr: number;
  mmPerCssPx: number;
}
const laptop: Area = { css: [1440, 690], dpr: 2, mmPerCssPx: 0.25 };
const laptop1x: Area = { css: [1440, 690], dpr: 1, mmPerCssPx: 0.25 };
const monitor: Area = { css: [2560, 1300], dpr: 1, mmPerCssPx: 0.25 };
const phone: Area = { css: [390, 684], dpr: 3, mmPerCssPx: 0.165 };
const AREAS = [laptop, laptop1x, monitor, phone];

const plan = (area: Area, payloadLength: number, speed: SpeedId, refreshHz = 60): Plan =>
  planCode({ width: Math.round(area.css[0] * area.dpr), height: Math.round(area.css[1] * area.dpr), dpr: area.dpr, mmPerCssPx: area.mmPerCssPx, payloadLength, speed, refreshHz });

/** The Lumen Code reference sender's computeGeometry (sender.svelte.ts), in CSS pixels as it is written there. */
function referenceGeometry(density: number, areaW: number, areaH: number, dpr: number, mmPerCssPx: number): { s: number; X: number; Y: number } {
  const pad = 6;
  const cssW = Math.max(100, areaW - 2 * pad);
  const cssH = Math.max(100, areaH - 2 * pad);
  const boxW = Math.min(cssW, cssH * 2.4);
  const boxH = Math.min(cssH, cssW * 2.4);
  const devW = Math.floor(boxW * dpr);
  const devH = Math.floor(boxH * dpr);
  const shortMm = Math.min(boxW, boxH) * mmPerCssPx;
  const base = Math.max(52, Math.min(150, Math.round(shortMm / 0.75)));
  const target = Math.round(base * density);
  let s = Math.max(3, Math.round(Math.min(devW, devH) / (target + 2 * 2)));
  let X = 0;
  let Y = 0;
  const fit = () => {
    X = Math.floor(devW / s) - 4;
    Y = Math.floor(devH / s) - 4;
    if (X > Y * 2.4) X = Math.floor(Y * 2.4);
    if (Y > X * 2.4) Y = Math.floor(X * 2.4);
  };
  fit();
  while ((X > 511 || Y > 511) && s < 64) {
    s++;
    fit();
  }
  while ((X < 40 || Y < 40) && s > 2) {
    s--;
    fit();
  }
  return { s, X: Math.max(40, Math.min(511, X)), Y: Math.max(40, Math.min(511, Y)) };
}

describe("Lumen Code speeds (CHANNELS §3.1)", () => {
  test("the table: four colours, 16% parity and the low density at every speed; only the rate differs", () => {
    expect(SPEED_IDS).toEqual(["slow", "fast", "ultra"]);
    expect(DEFAULT_SPEED).toBe("fast");
    expect(MODE).toBe(1);
    expect(ECC_PERCENT[ECC_LEVEL]).toBe(16);
    expect(SPEEDS).toEqual({ slow: { maxFps: 12 }, fast: { maxFps: 20 }, ultra: { maxFps: 30 } });
    expect(DENSITY).toBe(0.72);
    for (const speed of SPEED_IDS) expect(plan(laptop, 1 << 20, speed)).toMatchObject({ mode: 1, eccLevel: 1 });
  });

  test("a rate is the refresh rate divided by a whole number, the largest not above the speed's", () => {
    const cases: [number, number, number][] = [
      [60, 60, 60],
      [60, 120, 60],
      [60, 144, 48],
      [60, 90, 45],
      [60, 75, 37.5],
      [60, 165, 55],
      [60, 30, 30],
      [30, 60, 30],
      [30, 90, 30],
      [30, 120, 30],
      [30, 144, 28.8],
      [30, 75, 25],
      [30, 165, 27.5],
      [30, 30, 30],
      [20, 60, 20],
      [20, 120, 20],
      [20, 144, 18],
      [20, 90, 18],
      [20, 75, 18.75],
      [20, 30, 15],
      [12, 60, 12],
      [12, 144, 12],
      [12, 75, 75 / 7],
    ];
    for (const [maxFps, hz, fps] of cases) expect(`${maxFps} at ${hz} Hz: ${refreshFraction(maxFps, hz)}`).toBe(`${maxFps} at ${hz} Hz: ${fps}`);
    expect(refreshFraction(60, NaN)).toBe(60);
    expect(refreshFraction(20, 0)).toBe(20);
    expect([speedFps("slow", 60), speedFps("fast", 60), speedFps("ultra", 60)]).toEqual([12, 20, 30]);
    expect([speedFps("slow", 120), speedFps("fast", 120), speedFps("ultra", 120)]).toEqual([12, 20, 30]);
    expect([speedFps("slow", 144), speedFps("fast", 144), speedFps("ultra", 144)]).toEqual([12, 18, 28.8]);
  });

  test("the refresh rate from animation frame times: the middle gaps, snapped to a real rate", () => {
    const frames = (hz: number, count: number, jitter = 0): number[] => Array.from({ length: count }, (_, i) => 1000 + (i * 1000) / hz + (i % 2 ? jitter : -jitter));
    expect(refreshFromTimestamps(frames(60, 25))).toBe(60);
    expect(refreshFromTimestamps(frames(119.88, 25, 0.3))).toBe(120);
    expect(refreshFromTimestamps(frames(144, 25, 0.2))).toBe(144);
    expect(refreshFromTimestamps(frames(59.94, 25))).toBe(60);
    // Dropped and late frames do not count.
    const dropped = frames(60, 25).filter((_, i) => i !== 5 && i !== 6 && i !== 17);
    dropped[10]! += 9;
    expect(refreshFromTimestamps(dropped)).toBe(60);
    // A rate no display has is rounded.
    expect(refreshFromTimestamps(frames(87, 25))).toBe(87);
    // Too few frames, or a throttled tab: no measurement.
    expect(refreshFromTimestamps(frames(60, 5))).toBeNull();
    expect(refreshFromTimestamps(frames(1, 25))).toBeNull();
    expect(refreshFromTimestamps([])).toBeNull();
  });

  test("every file at every speed gets the reference sender's grid at its low density", () => {
    for (const area of [...AREAS, { css: [900, 300], dpr: 1.5, mmPerCssPx: 0.25 } as Area, { css: [5000, 2600], dpr: 1, mmPerCssPx: 0.25 } as Area]) {
      for (const speed of SPEED_IDS) {
        const ref = referenceGeometry(DENSITY, area.css[0], area.css[1], area.dpr, area.mmPerCssPx);
        for (const payloadLength of [400, 5000, 1 << 20]) {
          const p = plan(area, payloadLength, speed);
          expect(`${area.css} @${area.dpr} ${speed} ${payloadLength}: ${p.X}×${p.Y} of ${p.cellPx}`).toBe(`${area.css} @${area.dpr} ${speed} ${payloadLength}: ${ref.X}×${ref.Y} of ${ref.s}`);
        }
      }
    }
  });

  test("the grid has the area's shape, within 2.4 : 1 and the format limits, and fits the area", () => {
    for (const area of AREAS) {
      for (const speed of SPEED_IDS) {
        for (const payloadLength of [300, 20000, 1 << 20]) {
          const p = plan(area, payloadLength, speed);
          const [w, h] = [area.css[0] * area.dpr, area.css[1] * area.dpr];
          expect(Math.max(p.X, p.Y) / Math.min(p.X, p.Y)).toBeLessThanOrEqual(MAX_ASPECT + 0.05);
          expect(Math.min(p.X, p.Y)).toBeGreaterThanOrEqual(MIN_CELLS);
          expect(Math.max(p.X, p.Y)).toBeLessThanOrEqual(MAX_CELLS);
          expect(p.X > p.Y).toBe(w > h);
          expect(p.width).toBe((p.X + 2 * QUIET) * p.cellPx);
          expect(p.width).toBeLessThanOrEqual(w);
          expect(p.height).toBeLessThanOrEqual(h);
        }
      }
    }
  });

  test("every speed draws the same cells: about 1.04 mm, about 108 at most on the short side", () => {
    const sizes = SPEED_IDS.map((speed) => plan({ css: [1000, 400], dpr: 2, mmPerCssPx: 0.25 }, 1 << 20, speed));
    expect(sizes.map((p) => Math.round((p.cellPx / 2) * 0.25 * 100) / 100)).toEqual([1, 1, 1]);
    for (const area of [...AREAS, { css: [5000, 2600], dpr: 1, mmPerCssPx: 0.25 } as Area]) {
      const grids = SPEED_IDS.map((speed) => plan(area, 1 << 20, speed)).map((p) => [p.X, p.Y, p.cellPx, p.width, p.height]);
      expect(grids[1]).toEqual(grids[0]!);
      expect(grids[2]).toEqual(grids[0]!);
      // The target is 0.72 × 150 = 108 cells of 0.75 / 0.72 = 1.04 mm; cells are whole device pixels, so a little off.
      const p = plan(area, 1 << 20, "fast");
      expect(Math.min(p.X, p.Y)).toBeLessThanOrEqual(120);
      if (Math.min(p.X, p.Y) > MIN_CELLS) expect((p.cellPx / area.dpr) * area.mmPerCssPx).toBeGreaterThanOrEqual(0.9);
    }
  });

  test("the grid does not depend on the size of the file (CHANNELS §3.1)", () => {
    for (const area of AREAS) {
      for (const speed of SPEED_IDS) {
        const large = plan(area, 1 << 20, speed);
        for (const payloadLength of [1, 300, 400, 2000, 20000, 300000]) {
          const p = plan(area, payloadLength, speed);
          expect([p.X, p.Y, p.cellPx, p.width, p.height]).toEqual([large.X, large.Y, large.cellPx, large.width, large.height]);
        }
        // The AirKeys message: dense, as a long file, and sent in one frame.
        const message = plan(area, 400, speed);
        expect(Math.min(message.X, message.Y)).toBeGreaterThan(50);
        expect(message.framesPerPass).toBe(1);
      }
    }
  });

  test("the plan's parity reaches the sender", () => {
    const file = new TextEncoder().encode(JSON.stringify({ data: "ab".repeat(9000) }));
    const p = plan(laptop, file.length, "ultra");
    const sender = new Sender("f.json", file, { X: p.X, Y: p.Y, mode: p.mode, eccLevel: p.eccLevel, tid: 1, firstSeq: 0 });
    expect(sender.mode).toBe(1);
    expect(sender.nsym / sender.n).toBeCloseTo(0.16, 1);
  });

  test("framesPerPass and bytesPerFrame agree with what a receiver needs on a perfect channel", () => {
    const file = new TextEncoder().encode(JSON.stringify({ data: "ab".repeat(900) }));
    for (const [X, Y] of [
      [40, 40],
      [60, 44],
      [41, 98],
    ] as const) {
      const sender = new Sender("f.json", file, { X, Y, mode: 1, eccLevel: 1, tid: 7, firstSeq: 0 });
      const receiver = new Receiver();
      let frames = 0;
      for (; frames < 500; ) {
        const f = sender.nextFrame();
        frames++;
        if (receiver.pushFrame(scanCellGrid(f.cells, X, Y)!).file !== null) break;
      }
      const pass = framesPerPass(X, Y, file.length);
      expect(frames).toBeGreaterThanOrEqual(pass);
      expect(frames).toBeLessThanOrEqual(pass + 3);
      expect(bytesPerFrame(X, Y, file.length) * pass).toBeGreaterThanOrEqual(file.length);
    }
  });
});

describe("the pacer flips on the refresh nearest the schedule", () => {
  /** Flip times for `seconds` of refreshes at `hz`, each refresh moved by up to ±jitter ms. */
  const run = (fps: number, hz: number, seconds = 10, jitter = 0, pacer = new Pacer(fps, hz)): number[] => {
    const flips: number[] = [];
    for (let i = 0; i < seconds * hz; i++) {
      const now = 1000 + (i * 1000) / hz + (jitter === 0 ? 0 : Math.sin(i * 12.9898) * jitter);
      if (pacer.due(now)) flips.push(now);
    }
    return flips;
  };
  /** Gaps between flips, in refreshes. */
  const refreshes = (flips: number[], hz: number) => flips.slice(1).map((t, i) => Math.round(((t - flips[i]!) * hz) / 1000));

  test("every rate of the plan holds each frame for the same number of refreshes", () => {
    for (const hz of [60, 75, 90, 120, 144, 165]) {
      for (const speed of SPEED_IDS) {
        const fps = speedFps(speed, hz);
        const flips = run(fps, hz, 10, 0.6);
        expect(`${speed} at ${hz} Hz: ${[...new Set(refreshes(flips, hz))].join(",")}`).toBe(`${speed} at ${hz} Hz: ${Math.round(hz / fps)}`);
        expect(Math.abs(flips.length - fps * 10)).toBeLessThanOrEqual(1);
      }
    }
  });

  test("at the refresh rate itself, every refresh shows a new frame", () => {
    for (const hz of [60, 50]) {
      const flips = run(hz, hz, 10, 1.5);
      expect(flips.length).toBe(hz * 10);
      expect(new Set(refreshes(flips, hz))).toEqual(new Set([1]));
    }
    // A dropped refresh: the next one shows the next frame, and the pace goes on.
    const pacer = new Pacer(60, 60);
    const times = [0, 1, 2, 4, 5, 6].map((i) => 1000 + (i * 1000) / 60);
    expect(times.map((t) => pacer.due(t))).toEqual([true, true, true, true, true, true]);
  });

  test("a rate that does not divide the refresh rate keeps its average with the nearest refreshes", () => {
    const flips = run(45, 60, 10);
    expect(Math.abs(flips.length - 450)).toBeLessThanOrEqual(1);
    expect(new Set(refreshes(flips, 60))).toEqual(new Set([1, 2]));
    // Each flip is the refresh nearest its scheduled time: never more than half a refresh off.
    for (let k = 0; k < 50; k++) expect(Math.abs(flips[k]! - (1000 + (k * 1000) / 45))).toBeLessThanOrEqual(1000 / 120 + 1e-9);
  });

  test("a rate measured wrong still keeps an even cadence (60 assumed, 120 Hz real)", () => {
    const pacer = new Pacer(12, 60);
    expect(new Set(refreshes(run(12, 120, 10, 0.3, pacer), 120))).toEqual(new Set([10]));
  });

  test("after a stall the schedule starts again from now", () => {
    const pacer = new Pacer(12, 60);
    run(12, 60, 10, 0, pacer);
    // A hidden tab: no animation frames for 10 s, then one flip at once and the pace again.
    expect(pacer.due(30000)).toBe(true);
    expect(pacer.due(30000 + 1000 / 60)).toBe(false);
    expect(pacer.due(30000 + 5000 / 60)).toBe(true);
  });
});

describe("the remembered speed", () => {
  const store = () => {
    const data = new Map<string, string>();
    return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
  };

  test("kept under one key; the default when nothing, something else or no storage", () => {
    const storage = store();
    expect(rememberedSpeed(storage)).toBe("fast");
    rememberSpeed(storage, "ultra");
    expect(storage.data.get(SPEED_KEY)).toBe("ultra");
    expect(rememberedSpeed(storage)).toBe("ultra");
    for (const value of ["", "Ultra", "turbo", "toString", "__proto__"]) {
      storage.setItem(SPEED_KEY, value);
      expect(rememberedSpeed(storage)).toBe("fast");
    }
    expect(rememberedSpeed(null)).toBe("fast");
  });

  test("storage that throws is the same as none", () => {
    const broken = {
      getItem(): string | null {
        throw new Error("SecurityError");
      },
      setItem(): void {
        throw new Error("QuotaExceededError");
      },
    };
    expect(rememberedSpeed(broken)).toBe("fast");
    expect(() => rememberSpeed(broken, "slow")).not.toThrow();
  });
});

// ---- loopback per speed: the planned grid, rendered and filmed, gives the file back ----

/** An explainer-like JSON request of about `size` bytes (it compresses, as a real one does). */
function jsonRequest(size: number, seed: number): Uint8Array {
  let text = '{"v":1,"message":{"calls":[';
  for (let i = 0; text.length < size; i++) {
    text += `${i ? "," : ""}{"to":"0x${(Math.imul(i + seed, 0x9e3779b9) >>> 0).toString(16).padStart(8, "0").repeat(5)}","value":"${i * 7919}"}`;
  }
  return new TextEncoder().encode(`${text}]}}`);
}

function draw(frame: SenderFrame, cellPx: number): Picture {
  const renderer = new FrameRenderer(frame.layout, frame.header.mode, cellPx, QUIET);
  const rgba = new Uint8ClampedArray(renderer.width * renderer.height * 4);
  renderer.draw(frame.cells, rgba);
  return { width: renderer.width, height: renderer.height, rgba };
}

/** A mild camera: the code `scale` times its drawn size, a slight perspective, blur and noise. */
function film(p: Picture, scale: number, seed: number): Picture {
  const W = Math.round(p.width * scale * 1.08);
  const H = Math.round(p.height * scale * 1.05);
  const quad: [number, number][] = [
    [W * 0.03, H * 0.02],
    [W * 0.96, H * 0.03],
    [W * 0.97, H * 0.98],
    [W * 0.02, H * 0.97],
  ];
  return camera(p, W, H, quad, [1.03, 1, 0.92], 4, seed);
}

/** Sender at the plan → render → (camera) → scanImage → Receiver, until the file arrives. */
function receive(file: Uint8Array, p: Plan, scale: number | null, maxFrames: number): { frames: number; bytes: Uint8Array | null } {
  const sender = new Sender("signthis-request.json", file, { X: p.X, Y: p.Y, mode: p.mode, eccLevel: p.eccLevel, tid: 99, firstSeq: 3 });
  const receiver = new Receiver();
  for (let f = 0; f < maxFrames; f++) {
    let picture = draw(sender.nextFrame(), p.cellPx);
    if (scale !== null) picture = film(picture, scale, f);
    const timeMs = (f * 1000) / p.fps;
    const result = scanImage(picture.rgba, picture.width, picture.height, { headerHint: receiver.headerHint(), timeMs, decodedCodewords: (h) => receiver.decodedCodewords(h, timeMs) });
    if (!result.found) continue;
    const report = receiver.pushFrame(result.frame);
    if (report.file !== null) return { frames: f + 1, bytes: report.file.bytes };
  }
  return { frames: maxFrames, bytes: null };
}

describe("loopback per speed: a planned grid, scanned, gives the file back", () => {
  // A small window (dpr 1) keeps the pictures small enough for a unit test.
  const small: Area = { css: [960, 520], dpr: 1, mmPerCssPx: 0.25 };

  /** A camera scale that gives each cell about three or more of its pixels. */
  const scaleFor = (p: Plan) => (p.cellPx <= 3 ? 1.1 : 0.85);

  // The AirKeys message: a few hundred bytes, on the speed's full-density grid.
  const message = jsonRequest(700, 1);
  for (const speed of SPEED_IDS) {
    test(`${speed}: an AirKeys-size message, as drawn and through a mild camera`, () => {
      const p = plan(small, message.length, speed);
      expect(p.framesPerPass).toBe(1);
      expect(receive(message, p, null, 10).bytes).toEqual(message);
      expect(receive(message, p, scaleFor(p), 20).bytes).toEqual(message);
    });
  }

  // A request of a few kilobytes: one pass in at most a second's frames at every speed.
  const request = jsonRequest(5000, 2);
  for (const speed of SPEED_IDS) {
    test(`${speed}: a 5 kB request on its planned grid, through a mild camera`, () => {
      const p = plan(small, request.length, speed);
      expect(p.framesPerPass).toBeLessThanOrEqual(p.fps);
      const { frames, bytes } = receive(request, p, scaleFor(p), p.framesPerPass + 20);
      expect(bytes).toEqual(request);
      expect(frames).toBeLessThanOrEqual(p.framesPerPass + 5);
    });
  }

  // The largest request (1 MiB): each speed's full-density grid in a laptop window at one device
  // pixel per CSS pixel (Ultra: cells of 3 pixels, the fewest a camera can be given). Every packet
  // of the frames filmed decodes; a whole pass would take too long for a unit test.
  for (const speed of SPEED_IDS) {
    test(`${speed}: the full-density grid of a 1 MiB request, every packet through a mild camera`, () => {
      const p = plan(laptop1x, 1 << 20, speed);
      const file = jsonRequest(40000, 3);
      const sender = new Sender("signthis-request.json", file, { X: p.X, Y: p.Y, mode: p.mode, eccLevel: p.eccLevel, tid: 5, firstSeq: 0 });
      for (let f = 0; f < 2; f++) {
        const frame = sender.nextFrame();
        const picture = film(draw(frame, p.cellPx), scaleFor(p), f);
        const result = scanImage(picture.rgba, picture.width, picture.height);
        expect(result.found).toBe(true);
        if (!result.found) return;
        expect(result.frame.header).toEqual(frame.header);
        expect(decodeFramePackets(result.frame.header, result.frame.symbols, result.frame.reliability)).toEqual(frame.packets);
      }
    });
  }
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
