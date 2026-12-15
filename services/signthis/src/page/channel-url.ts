// URL channel (CHANNELS.md §1): one request in the fragment, the answer back as a navigation
// to `signthis-<app>://sign-result?r=…`.

import { MAX_REQUEST_BYTES } from "../core/index.ts";
import { base64urlDecode } from "./base64url.ts";
import type { Incoming } from "./channel.ts";
import { returnScheme, returnUrl } from "./fragment.ts";
import { InflateError, inflateRaw } from "./inflate.ts";

/** Reads the request out of the fragment. Returns the bytes, or the reason they cannot be read. */
export async function readUrlRequest(payload: string, compressed: boolean): Promise<{ bytes: Uint8Array } | { error: string }> {
  const data = base64urlDecode(payload);
  if (data === null) {
    return { error: "bad_base64url" };
  }
  if (!compressed) {
    return data.length > MAX_REQUEST_BYTES ? { error: "too_large" } : { bytes: data };
  }
  try {
    return { bytes: await inflateRaw(data) };
  } catch (error) {
    return { error: error instanceof InflateError ? error.reason : "bad_deflate" };
  }
}

/**
 * The URL channel's Incoming. `navigate` performs the top-level navigation and returns false when
 * it did not try (a browser launches an app's scheme only right after a click). The page cannot
 * learn whether an app took the answer, so it always offers the link too: a click on it is the
 * gesture the browser asks for.
 */
export function urlIncoming(
  request: { bytes: Uint8Array } | { error: string },
  app: string | null,
  navigate: (url: string) => boolean,
): Incoming {
  return {
    request,
    requester: { kind: "app", app },
    destination: { kind: "scheme", scheme: returnScheme(app) },
    reply(answer) {
      const link = returnUrl(app, answer);
      try {
        return { sent: navigate(link), link };
      } catch {
        return { sent: false, link };
      }
    },
  };
}
