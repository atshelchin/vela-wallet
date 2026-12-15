import { describe, expect, test } from "bun:test";
import {
  BAR_DONE_MS,
  BAR_MS,
  CHECK_FAILED_MS,
  CodeTracker,
  DONE_HOLD_MS,
  FOLLOW_MS,
  FOUND_MS,
  frameMap,
  REFERENCE_SCAN_MS,
  guideRect,
  HINT_KEEP_MS,
  HINT_SETTLE_MS,
  type HintContext,
  Hints,
  pictureRect,
  ProgressBar,
  SEARCH_AFTER_MS,
  shapeOf,
  shouldMirror,
  toneOf,
  toView,
} from "./scan-state.ts";

const close = (a: readonly number[], b: readonly number[], eps = 1e-9) => {
  expect(a.length).toBe(b.length);
  a.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThanOrEqual(eps));
};

describe("camera frame → element box", () => {
  test("contain: a 16:9 frame in a 4:3 box is letterboxed top and bottom", () => {
    const m = frameMap(1280, 720, 400, 300, "contain", false);
    expect(m.sx).toBe(0.3125);
    expect(m.sy).toBe(0.3125);
    expect(m.ox).toBe(0);
    expect(m.oy).toBe(37.5);
    close(toView(m, [0, 0]), [0, 37.5]);
    close(toView(m, [1280, 720]), [400, 262.5]);
    close(toView(m, [640, 360]), [200, 150]);
    expect(pictureRect(m, 1280, 720)).toEqual({ x: 0, y: 37.5, width: 400, height: 225 });
  });

  test("contain: a portrait frame in a landscape box is pillarboxed", () => {
    const m = frameMap(720, 1280, 640, 360, "contain", false);
    expect(m.sx).toBe(360 / 1280);
    expect(m.ox).toBeCloseTo((640 - 720 * (360 / 1280)) / 2, 12);
    expect(m.oy).toBe(0);
    close(toView(m, [720, 1280]), [640 - m.ox, 360]);
  });

  test("cover: the frame overflows the box and is cropped evenly", () => {
    const m = frameMap(1280, 720, 300, 300, "cover", false);
    expect(m.sx).toBe(300 / 720);
    expect(m.ox).toBeCloseTo((300 - 1280 * (300 / 720)) / 2, 12);
    expect(m.oy).toBe(0);
    close(toView(m, [640, 360]), [150, 150], 1e-9);
    // a point outside the shown part lands outside the box
    expect(toView(m, [0, 0])[0]).toBeLessThan(0);
    expect(pictureRect(m, 1280, 720)).toEqual({ x: 0, y: 0, width: 300, height: 300 });
  });

  test("fill stretches; none keeps frame pixels; scale-down never enlarges", () => {
    const fill = frameMap(640, 480, 320, 480, "fill", false);
    expect([fill.sx, fill.sy, fill.ox, fill.oy]).toEqual([0.5, 1, 0, 0]);
    const none = frameMap(640, 480, 320, 240, "none", false);
    expect([none.sx, none.sy, none.ox, none.oy]).toEqual([1, 1, -160, -120]);
    const small = frameMap(160, 120, 640, 480, "scale-down", false);
    expect([small.sx, small.ox, small.oy]).toEqual([1, 240, 180]);
    const big = frameMap(1280, 960, 640, 480, "scale-down", false);
    expect(big.sx).toBe(0.5);
  });

  test("mirrored: x is reflected about the box centre, y unchanged", () => {
    const plain = frameMap(1280, 720, 400, 300, "contain", false);
    const mirror = frameMap(1280, 720, 400, 300, "contain", true);
    for (const p of [
      [0, 0],
      [100, 50],
      [1280, 720],
      [913.5, 211.25],
    ]) {
      const a = toView(plain, p);
      const b = toView(mirror, p);
      expect(b[0]).toBeCloseTo(400 - a[0], 12);
      expect(b[1]).toBe(a[1]);
    }
  });

  test("a zero-sized frame maps nowhere without dividing by zero", () => {
    const m = frameMap(0, 0, 400, 300, "contain", false);
    expect([m.sx, m.sy]).toEqual([0, 0]);
    expect(Number.isFinite(toView(m, [10, 10])[0])).toBe(true);
  });

  test("the guides sit inside the picture, not over the letterbox", () => {
    const m = frameMap(720, 1280, 640, 360, "contain", true);
    const pic = pictureRect(m, 720, 1280);
    const g = guideRect(m, 720, 1280);
    expect(g.x).toBeGreaterThan(pic.x);
    expect(g.x + g.width).toBeLessThan(pic.x + pic.width);
    expect(g.y).toBeGreaterThan(0);
    expect(g.arm).toBeGreaterThan(0);
    expect(g.arm).toBeLessThanOrEqual(30);
  });

  test("mirroring: a self-view camera, and a webcam that does not say on a computer", () => {
    expect(shouldMirror("user", true)).toBe(true);
    expect(shouldMirror("user", false)).toBe(true);
    expect(shouldMirror("environment", true)).toBe(false);
    expect(shouldMirror("environment", false)).toBe(false);
    expect(shouldMirror(undefined, false)).toBe(true);
    expect(shouldMirror("", false)).toBe(true);
    expect(shouldMirror(undefined, true)).toBe(false);
  });

  test("the view takes the nearest common camera shape", () => {
    expect(shapeOf(1280, 720)).toBe("r16x9");
    expect(shapeOf(1920, 1080)).toBe("r16x9");
    expect(shapeOf(640, 480)).toBe("r4x3");
    expect(shapeOf(480, 480)).toBe("r1x1");
    expect(shapeOf(480, 640)).toBe("r3x4");
    expect(shapeOf(720, 1280)).toBe("r9x16");
    expect(shapeOf(0, 0)).toBe("r4x3");
  });
});

describe("the outline", () => {
  const square = (x: number, y: number, s: number) => [
    [x, y],
    [x + s, y],
    [x + s, y + s],
    [x, y + s],
  ];

  test("the first sighting is exact; held, it is smoothed by a quarter per reference scan", () => {
    const t = new CodeTracker();
    t.see(square(100, 100, 200), 1280, 720, 0, 1);
    close(t.last()!.quad.flat(), square(100, 100, 200).flat());
    t.see(square(104, 100, 200), 1280, 720, REFERENCE_SCAN_MS, 1); // 4 px: a tremble
    close(
      t.last()!.quad.map((p) => p[0]),
      [101, 301, 301, 101],
    );
  });

  test("a real move (more than a thirtieth of the frame) is followed at 0.7", () => {
    const t = new CodeTracker();
    t.see(square(100, 100, 200), 1280, 720, 0, 1);
    t.see(square(200, 100, 200), 1280, 720, REFERENCE_SCAN_MS, 1); // 100 px > 1280 / 30
    close(
      t.last()!.quad.map((p) => p[0]),
      [170, 370, 370, 170],
      1e-9,
    );
  });

  test("fewer, later scans take the steps the reference would have taken in between", () => {
    const a = new CodeTracker();
    a.see(square(100, 100, 200), 1280, 720, 0, 1);
    for (let i = 1; i <= 4; i++) a.see(square(120, 100, 200), 1280, 720, i * REFERENCE_SCAN_MS, 1);
    const b = new CodeTracker();
    b.see(square(100, 100, 200), 1280, 720, 0, 1);
    b.see(square(120, 100, 200), 1280, 720, 4 * REFERENCE_SCAN_MS, 1);
    close(b.last()!.quad.flat(), a.last()!.quad.flat(), 1e-9);
    expect(a.last()!.quad[0][0]).toBeCloseTo(120 - 20 * 0.75 ** 4, 9);
  });

  test("a still code converges onto its corners", () => {
    const t = new CodeTracker();
    t.see(square(100, 100, 200), 1280, 720, 0, 1);
    for (let i = 1; i <= 25; i++) t.see(square(110, 95, 200), 1280, 720, i * 100, 1);
    close(t.last()!.quad.flat(), square(110, 95, 200).flat(), 0.01);
  });

  test("an old place, or another frame size, is not smoothed toward", () => {
    const t = new CodeTracker();
    t.see(square(100, 100, 200), 1280, 720, 0, 1);
    t.see(square(110, 100, 200), 1280, 720, FOLLOW_MS + 1, 1);
    close(t.last()!.quad.flat(), square(110, 100, 200).flat());
    t.see(square(120, 100, 200), 720, 1280, FOLLOW_MS + 50, 1);
    close(t.last()!.quad.flat(), square(120, 100, 200).flat());
  });

  test("held for 0.7 s after the last sighting, then gone", () => {
    const t = new CodeTracker();
    expect(t.outline(0, false)).toBeNull();
    t.see(square(100, 100, 200), 1280, 720, 1000, 1);
    expect(t.outline(1000, false)).not.toBeNull();
    expect(t.outline(1000 + FOUND_MS - 1, false)).not.toBeNull();
    expect(t.found(1000 + FOUND_MS - 1)).toBe(true);
    expect(t.outline(1000 + FOUND_MS, false)).toBeNull();
    expect(t.found(1000 + FOUND_MS)).toBe(false);
    expect(t.last()).not.toBeNull();
  });

  test("tone: green when data arrives or most of the frame reads, amber, red", () => {
    expect(toneOf(0.9, false)).toBe("good");
    expect(toneOf(0.1, true)).toBe("good");
    expect(toneOf(0.5, false)).toBe("fair");
    expect(toneOf(0.2, false)).toBe("poor");
    const t = new CodeTracker();
    t.see(square(0, 0, 10), 100, 100, 0, 0.5);
    expect(t.outline(1, false)!.tone).toBe("fair");
    expect(t.outline(1, true)!.tone).toBe("good");
  });

  test("extrapolated corners keep the code in view but do not move a recently placed outline", () => {
    const t = new CodeTracker();
    t.see(square(100, 100, 200), 1280, 720, 0, 1);
    t.see(square(140, 100, 200), 1280, 720, 600, 0.9, true);
    close(t.last()!.quad.flat(), square(100, 100, 200).flat());
    expect(t.last()!.at).toBe(600);
    expect(t.last()!.rate).toBe(0.9);
    expect(t.found(600 + FOUND_MS - 1)).toBe(true);
    // with no full scan for a while, they are followed
    t.see(square(140, 100, 200), 1280, 720, FOLLOW_MS + 1, 1, true);
    expect(t.last()!.quad[0][0]).toBeGreaterThan(100);
    // and with nothing before, they place the outline
    const u = new CodeTracker();
    u.see(square(140, 100, 200), 1280, 720, 0, 1, true);
    close(u.last()!.quad.flat(), square(140, 100, 200).flat());
  });

  test("a scan that does not give four corners changes nothing", () => {
    const t = new CodeTracker();
    t.see([[0, 0]], 100, 100, 0, 1);
    expect(t.last()).toBeNull();
  });
});

describe("the progress bar", () => {
  const p = (received: number, needed: number | null, tid = 7, state: "collecting" | "receiving" | "complete" | "refused" = "receiving") => ({
    tid,
    state,
    received,
    needed,
  });

  test("received / needed, eased over a quarter second, held at 99 until complete", () => {
    const b = new ProgressBar();
    b.update(p(1, 4), 0);
    expect(b.goal).toBe(25);
    expect(b.value(0)).toBe(0);
    expect(b.value(BAR_MS / 2)).toBeGreaterThan(12.5); // ease-out: more than half way at half time
    expect(b.value(BAR_MS)).toBe(25);
    b.update(p(4, 4), 1000);
    expect(b.goal).toBe(99);
    b.complete(2000);
    expect(b.value(2000 + BAR_DONE_MS)).toBe(100);
  });

  test("never goes back within a transfer", () => {
    const b = new ProgressBar();
    let last = 0;
    const received = [0, 1, 3, 2, 2, 1, 5, 4, 6];
    received.forEach((r, i) => {
      b.update(p(r, 8), i * 100);
      for (let t = i * 100; t < (i + 1) * 100; t += 7) {
        const v = b.value(t);
        expect(v).toBeGreaterThanOrEqual(last);
        last = v;
      }
    });
    expect(b.goal).toBe(75);
  });

  test("nothing before the descriptor: collecting and an unknown size show 0", () => {
    const b = new ProgressBar();
    b.update(p(3, null, 7, "collecting"), 0);
    expect(b.goal).toBe(0);
    b.update(null, 10);
    expect(b.goal).toBe(0);
  });

  test("a reply read in one frame still fills visibly before the hold ends", () => {
    const b = new ProgressBar();
    b.complete(1000);
    expect(b.value(1000)).toBe(0);
    const mid = b.value(1000 + BAR_DONE_MS / 2);
    expect(mid).toBeGreaterThan(30);
    expect(mid).toBeLessThan(100);
    expect(b.value(1000 + BAR_DONE_MS)).toBe(100);
    expect(BAR_DONE_MS).toBeLessThan(DONE_HOLD_MS);
    // later progress cannot move a full bar
    b.update(p(1, 4), 2000);
    expect(b.value(3000)).toBe(100);
  });

  test("another transfer starts from zero; a dropped one is not shown again", () => {
    const b = new ProgressBar();
    b.update(p(3, 4, 1), 0);
    expect(b.goal).toBe(75);
    b.drop(1, 100);
    expect(b.value(100)).toBe(0);
    b.update(p(4, 4, 1), 200);
    expect(b.goal).toBe(0);
    b.update(p(1, 2, 2), 300);
    expect(b.goal).toBe(50);
  });

  test("moving: the count grew and the last growth is recent", () => {
    const b = new ProgressBar();
    b.update(p(1, 8), 0);
    expect(b.moving(0)).toBe(false);
    b.update(p(1, 8), 100);
    expect(b.moving(100)).toBe(false);
    b.update(p(2, 8), 200);
    expect(b.moving(300)).toBe(true);
    expect(b.moving(200 + 2500)).toBe(false);
  });
});

describe("hints", () => {
  const ctx = (over: Partial<HintContext> = {}): HintContext => ({ found: false, moving: false, refused: false, rejected: false, ...over });
  const miss = (stage: "finders" | "geometry" | "header" | "homography") => ({ found: false as const, stage });
  const hit = (cellPx: number, rate: number) => ({ found: true as const, cellPx, rate });

  /** Scans every 200 ms from `from` to `to`, asking for the hint after each; returns the hints seen with their times. */
  const run = (h: Hints, from: number, to: number, note: Parameters<Hints["scan"]>[0], c: HintContext) => {
    const seen: [number, string | null][] = [];
    for (let t = from; t <= to; t += 200) {
      h.scan(note, t);
      seen.push([t, h.hint(t, c)]);
    }
    return seen;
  };

  test("nothing found: no hint at first, then 'fit the whole code in view'", () => {
    const h = new Hints(0);
    const seen = run(h, 0, 6000, miss("finders"), ctx());
    const first = seen.find(([, x]) => x !== null)!;
    expect(first[1]).toBe("search");
    expect(first[0]).toBeGreaterThanOrEqual(SEARCH_AFTER_MS + HINT_SETTLE_MS);
    expect(seen.filter(([t]) => t < SEARCH_AFTER_MS).every(([, x]) => x === null)).toBe(true);
  });

  test("a grid located but not read is still 'fit the whole code in view' (glare or partly out of the picture)", () => {
    const h = new Hints(0);
    const seen = run(h, 0, 6000, miss("header"), ctx());
    expect(seen.at(-1)![1]).toBe("search");
  });

  test("small cells: move closer; little decodes: hold steady; data arriving: nothing", () => {
    const a = new Hints(0);
    expect(run(a, 0, 3000, hit(3, 0.9), ctx({ found: true })).at(-1)![1]).toBe("closer");
    const b = new Hints(0);
    expect(run(b, 0, 3000, hit(6, 0.3), ctx({ found: true })).at(-1)![1]).toBe("steady");
    const c = new Hints(0);
    expect(run(c, 0, 3000, hit(3, 0.1), ctx({ found: true, moving: true })).every(([, x]) => x === null)).toBe(true);
    const d = new Hints(0);
    expect(run(d, 0, 3000, hit(8, 1), ctx({ found: true })).every(([, x]) => x === null)).toBe(true);
  });

  test("what the receiver says shows at once and goes when it no longer holds", () => {
    const h = new Hints(0);
    h.scan(hit(8, 1), 0);
    expect(h.hint(0, ctx({ found: true, rejected: true }))).toBe("notReply");
    expect(h.hint(100, ctx({ found: true, refused: true }))).toBe("tooLarge");
    expect(h.hint(200, ctx({ found: true }))).toBeNull();
    h.checkFailed(300);
    expect(h.hint(300, ctx({ found: true }))).toBe("checkFailed");
    expect(h.hint(300 + CHECK_FAILED_MS - 1, ctx({ found: true }))).toBe("checkFailed");
    expect(h.hint(300 + CHECK_FAILED_MS, ctx({ found: true }))).toBeNull();
  });

  test("a shown hint stays long enough to read", () => {
    const h = new Hints(0);
    const seen = run(h, 0, 4000, hit(3, 0.9), ctx({ found: true }));
    const shownAt = seen.find(([, x]) => x === "closer")![0];
    // the code reads well now: the hint does not vanish the next moment
    const after = run(h, 4200, 4200 + HINT_KEEP_MS + 1200, hit(8, 1), ctx({ found: true }));
    const gone = after.find(([, x]) => x === null)![0];
    expect(gone - shownAt).toBeGreaterThanOrEqual(HINT_KEEP_MS);
  });
});
