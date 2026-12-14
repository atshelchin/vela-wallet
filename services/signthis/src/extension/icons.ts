// BUILD ONLY — the extension's icons, drawn from src/site/mark.svg at build time (DEPLOY.md §1.3).
//
// Bun has no SVG renderer, so this file draws the few shapes the mark uses and nothing else:
// <rect> with rx, fill and stroke; <path> made of M/L/H/V lines (absolute or relative) with a
// round cap and join, and an optional dash array. Anything else in the file stops the build, so a
// new mark cannot silently come out wrong.
//
// Deterministic: plain arithmetic (+ − × ÷ and Math.sqrt, which IEEE 754 rounds exactly), a fixed
// 8 × 8 grid of samples in every pixel, and PNGs whose image data is stored, not compressed (a
// compressor's output may differ between builds of zlib). Same SVG, same bytes, on any machine.

type Rgb = [number, number, number];

interface Rect {
  kind: "rect";
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  fill: Rgb | null;
  stroke: Rgb | null;
  strokeWidth: number;
}

interface Stroke {
  kind: "stroke";
  /** Polylines, in viewBox units. */
  lines: [number, number][][];
  color: Rgb;
  width: number;
  dash: number[] | null;
}

type Shape = Rect | Stroke;

export interface Mark {
  width: number;
  height: number;
  shapes: Shape[];
}

function color(value: string | undefined, what: string): Rgb | null {
  if (value === undefined || value === "none") return null;
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (m === null) throw new Error(`mark.svg: ${what} must be #rrggbb or none, not ${value}`);
  return [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
}

function attributes(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of text.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)) out.set(m[1]!, m[2]!);
  return out;
}

function num(attrs: Map<string, string>, name: string, fallback?: number): number {
  const value = attrs.get(name);
  if (value === undefined) {
    if (fallback === undefined) throw new Error(`mark.svg: missing ${name}`);
    return fallback;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`mark.svg: ${name} is not a number: ${value}`);
  return n;
}

function only(attrs: Map<string, string>, allowed: string[], tag: string): void {
  for (const name of attrs.keys()) {
    if (!allowed.includes(name)) throw new Error(`mark.svg: <${tag}> attribute ${name} is not drawn by src/extension/icons.ts`);
  }
}

/** M/L/H/V commands, absolute or relative, as polylines. */
function pathLines(d: string): [number, number][][] {
  const tokens = d.match(/[MmLlHhVv]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  if (tokens.join("").length !== d.replace(/[\s,]+/g, "").length) throw new Error(`mark.svg: path commands other than M, L, H, V are not drawn: ${d}`);
  const lines: [number, number][][] = [];
  let x = 0;
  let y = 0;
  let command = "";
  let i = 0;
  const next = () => {
    const t = tokens[i++];
    if (t === undefined || /[A-Za-z]/.test(t)) throw new Error(`mark.svg: a number is missing in ${d}`);
    return Number(t);
  };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i]!)) command = tokens[i++]!;
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case "M": {
        const nx = next();
        const ny = next();
        x = relative ? x + nx : nx;
        y = relative ? y + ny : ny;
        lines.push([[x, y]]);
        command = relative ? "l" : "L";
        break;
      }
      case "L": {
        const nx = next();
        const ny = next();
        x = relative ? x + nx : nx;
        y = relative ? y + ny : ny;
        lines.at(-1)!.push([x, y]);
        break;
      }
      case "H":
        x = relative ? x + next() : next();
        lines.at(-1)!.push([x, y]);
        break;
      case "V":
        y = relative ? y + next() : next();
        lines.at(-1)!.push([x, y]);
        break;
      default:
        throw new Error(`mark.svg: a path must start with M: ${d}`);
    }
  }
  return lines;
}

/** Reads the mark. Throws on anything this file does not draw. */
export function parseMark(svg: string): Mark {
  const root = /<svg\b([^>]*)>/.exec(svg);
  if (root === null) throw new Error("mark.svg: no <svg> element");
  const viewBox = attributes(root[1]!).get("viewBox")?.split(/[\s,]+/).map(Number);
  if (viewBox === undefined || viewBox.length !== 4 || viewBox[0] !== 0 || viewBox[1] !== 0) throw new Error("mark.svg: needs viewBox=\"0 0 W H\"");
  const body = svg.slice(root.index + root[0].length, svg.lastIndexOf("</svg>")).replace(/<title>[^<]*<\/title>/g, "");
  const shapes: Shape[] = [];
  for (const element of body.matchAll(/<([a-zA-Z]+)\b([^>]*?)\/?>/g)) {
    const tag = element[1]!;
    const attrs = attributes(element[2]!);
    if (tag === "rect") {
      only(attrs, ["x", "y", "width", "height", "rx", "fill", "stroke", "stroke-width"], tag);
      shapes.push({
        kind: "rect",
        x: num(attrs, "x", 0),
        y: num(attrs, "y", 0),
        width: num(attrs, "width"),
        height: num(attrs, "height"),
        rx: num(attrs, "rx", 0),
        fill: color(attrs.get("fill") ?? "#000000", "fill"),
        stroke: color(attrs.get("stroke"), "stroke"),
        strokeWidth: num(attrs, "stroke-width", 1),
      });
    } else if (tag === "path") {
      only(attrs, ["d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray"], tag);
      if (attrs.get("fill") !== "none") throw new Error("mark.svg: a <path> must have fill=\"none\"");
      if (attrs.get("stroke-linecap") !== "round" || (attrs.has("stroke-linejoin") && attrs.get("stroke-linejoin") !== "round")) {
        throw new Error("mark.svg: a <path> must have round caps and joins");
      }
      const stroke = color(attrs.get("stroke"), "stroke");
      if (stroke === null) throw new Error("mark.svg: a <path> needs a stroke");
      const dash = attrs.get("stroke-dasharray")?.split(/[\s,]+/).map(Number) ?? null;
      if (dash !== null && (dash.length % 2 !== 0 || dash.some((n) => !(n > 0)))) throw new Error("mark.svg: stroke-dasharray needs pairs of positive lengths");
      shapes.push({ kind: "stroke", lines: pathLines(attrs.get("d") ?? ""), color: stroke, width: num(attrs, "stroke-width", 1), dash });
    } else {
      throw new Error(`mark.svg: <${tag}> is not drawn by src/extension/icons.ts`);
    }
  }
  return { width: viewBox[2]!, height: viewBox[3]!, shapes };
}

/** Signed distance from (x, y) to the rounded rectangle's edge: negative inside. */
function rectDistance(r: Rect, x: number, y: number): number {
  const hw = r.width / 2;
  const hh = r.height / 2;
  const rx = Math.min(r.rx, hw, hh);
  const qx = Math.abs(x - (r.x + hw)) - (hw - rx);
  const qy = Math.abs(y - (r.y + hh)) - (hh - rx);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - rx;
}

/** Squared distance from (x, y) to the segment a–b. */
function segmentDistance2(ax: number, ay: number, bx: number, by: number, x: number, y: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length2 = dx * dx + dy * dy;
  let t = length2 === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / length2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + t * dx - x;
  const py = ay + t * dy - y;
  return px * px + py * py;
}

/** The segments a dashed polyline draws: each dash is a sub-polyline with round caps. */
function dashSegments(line: [number, number][], dash: number[] | null): [number, number, number, number][] {
  const segments: [number, number, number, number][] = [];
  if (dash === null) {
    for (let i = 1; i < line.length; i++) segments.push([line[i - 1]![0], line[i - 1]![1], line[i]![0], line[i]![1]]);
    return segments;
  }
  let phase = 0;
  let on = true;
  let left = dash[0]!;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!;
    const [bx, by] = line[i]!;
    const length = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
    let at = 0;
    while (at < length) {
      const step = Math.min(left, length - at);
      if (on) {
        const t0 = at / length;
        const t1 = (at + step) / length;
        segments.push([ax + (bx - ax) * t0, ay + (by - ay) * t0, ax + (bx - ax) * t1, ay + (by - ay) * t1]);
      }
      at += step;
      left -= step;
      if (left <= 0) {
        phase = (phase + 1) % dash.length;
        left = dash[phase]!;
        on = !on;
      }
    }
  }
  return segments;
}

const SAMPLES = 8;

/** Draws the mark at `size` × `size` pixels: RGBA, not premultiplied, row by row. */
export function rasterize(mark: Mark, size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const sx = mark.width / size;
  const sy = mark.height / size;
  // Premultiplied colour and alpha of each pixel, built shape by shape (source over).
  const acc = new Float64Array(size * size * 4);
  const layers: { color: Rgb; inside: (x: number, y: number) => boolean }[] = [];
  for (const shape of mark.shapes) {
    if (shape.kind === "rect") {
      if (shape.fill !== null) layers.push({ color: shape.fill, inside: (x, y) => rectDistance(shape, x, y) <= 0 });
      if (shape.stroke !== null) {
        const half = shape.strokeWidth / 2;
        layers.push({ color: shape.stroke, inside: (x, y) => Math.abs(rectDistance(shape, x, y)) <= half });
      }
    } else {
      const segments = shape.lines.flatMap((line) => dashSegments(line, shape.dash));
      const r2 = (shape.width / 2) * (shape.width / 2);
      layers.push({ color: shape.color, inside: (x, y) => segments.some(([ax, ay, bx, by]) => segmentDistance2(ax, ay, bx, by, x, y) <= r2) });
    }
  }
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const at = (py * size + px) * 4;
      for (const layer of layers) {
        let hits = 0;
        for (let j = 0; j < SAMPLES; j++) {
          for (let i = 0; i < SAMPLES; i++) {
            if (layer.inside((px + (i + 0.5) / SAMPLES) * sx, (py + (j + 0.5) / SAMPLES) * sy)) hits++;
          }
        }
        const a = hits / (SAMPLES * SAMPLES);
        if (a === 0) continue;
        for (let c = 0; c < 3; c++) acc[at + c] = (layer.color[c]! / 255) * a + acc[at + c]! * (1 - a);
        acc[at + 3] = a + acc[at + 3]! * (1 - a);
      }
      const alpha = acc[at + 3]!;
      for (let c = 0; c < 3; c++) out[at + c] = alpha === 0 ? 0 : Math.round((acc[at + c]! / alpha) * 255);
      out[at + 3] = Math.round(alpha * 255);
    }
  }
  return out;
}

// ---- PNG (RFC 2083), image data stored without compression ----

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 of PNG and ZIP. */
export function crc32(bytes: Uint8Array, crc = 0): number {
  let c = ~crc >>> 0;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return ~c >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function u32(n: number): Uint8Array {
  return Uint8Array.of(n >>> 24, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typed = concat([new TextEncoder().encode(type), data]);
  return concat([u32(data.length), typed, u32(crc32(typed))]);
}

/** A zlib stream (RFC 1950) of stored deflate blocks (RFC 1951 §3.2.4). */
function zlibStored(data: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [Uint8Array.of(0x78, 0x01)];
  for (let at = 0; at < data.length || at === 0; at += 65535) {
    const block = data.subarray(at, Math.min(at + 65535, data.length));
    const last = at + 65535 >= data.length ? 1 : 0;
    parts.push(Uint8Array.of(last, block.length & 0xff, block.length >>> 8, ~block.length & 0xff, (~block.length >>> 8) & 0xff), block);
    if (data.length === 0) break;
  }
  parts.push(u32(adler32(data)));
  return concat(parts);
}

/** An RGBA image as PNG bytes: 8 bits a channel, no interlace, no filter. */
export function png(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const raw = new Uint8Array(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  const ihdr = concat([u32(width), u32(height), Uint8Array.of(8, 6, 0, 0, 0)]);
  return concat([Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), chunk("IHDR", ihdr), chunk("IDAT", zlibStored(raw)), chunk("IEND", new Uint8Array(0))]);
}

/** The sizes Chrome uses: toolbar (16, 32), the extensions page (48), install and store (128). */
export const ICON_SIZES = [16, 32, 48, 128] as const;

/** icon<size>.png for every size, from the text of mark.svg. */
export function icons(svg: string): Map<string, Uint8Array> {
  const mark = parseMark(svg);
  return new Map(ICON_SIZES.map((size) => [`icon${size}.png`, png(rasterize(mark, size), size, size)]));
}
