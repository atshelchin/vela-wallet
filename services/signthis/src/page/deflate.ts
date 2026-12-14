// deflate-raw compression with the browser's own CompressionStream, for a Lumen Code payload
// (PROTOCOL §9.1). The Lumen sender checks that the result inflates to the file and uses it
// only when it is smaller.

/** The file as one raw DEFLATE stream, or null when the browser has no CompressionStream or it fails. */
export async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== "function") {
    return null;
  }
  try {
    const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}
