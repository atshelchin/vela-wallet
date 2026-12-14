// deflate-raw decompression for the URL channel's `z=1` (CHANNELS.md §1), with a size cap
// so that a small fragment cannot expand into an unbounded request.

import { MAX_REQUEST_BYTES } from "../core/index.ts";

export class InflateError extends Error {
  constructor(readonly reason: "bad_deflate" | "too_large") {
    super(reason);
    this.name = "InflateError";
  }
}

/** Decompresses deflate-raw bytes, giving up as soon as the output passes `limit` bytes. */
export async function inflateRaw(data: Uint8Array, limit: number = MAX_REQUEST_BYTES): Promise<Uint8Array> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      total += value.length;
      if (total > limit) {
        await reader.cancel();
        throw new InflateError("too_large");
      }
      chunks.push(value);
    }
  } catch (error) {
    throw error instanceof InflateError ? error : new InflateError("bad_deflate");
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
