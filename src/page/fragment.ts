// The page's address fragment (CHANNELS.md): which channel a request arrives on.
//
//   #r=<base64url(request)>&z=1&a=<app>   URL channel (§1); z and a are optional
//   #ch=post                              postMessage channel (§2)
//   #ch=native&a=<app>                    native messaging (§5), in the Chrome extension only
//   (nothing)                             no request; the camera (§3.3) and paste (§4) start here
//
// Parsing is strict: an unknown or repeated key, or a value outside its alphabet, is an error.
// Whether a channel exists where the page runs (native messaging does not on the web) is
// sign.ts's to decide, after the fragment is read.

import { base64urlEncode } from "./base64url.ts";

export type Fragment =
  | { kind: "none" }
  | { kind: "post" }
  | { kind: "native"; app: string }
  | { kind: "url"; payload: string; compressed: boolean; app: string | null }
  /**
   * A fragment that cannot be read. `returnTo` is set when it was meant for the URL channel and
   * its return address is still known, so the page can answer `malformed` there.
   */
  | { kind: "bad"; reason: string; returnTo: { app: string | null } | null };

const APP = /^[a-z0-9]{1,32}$/;
const BASE64URL = /^[A-Za-z0-9_-]*$/;

function readPairs(text: string): Map<string, string> | null {
  const pairs = new Map<string, string>();
  for (const part of text.split("&")) {
    const eq = part.indexOf("=");
    if (eq <= 0) {
      return null;
    }
    const key = part.slice(0, eq);
    if (pairs.has(key)) {
      return null;
    }
    pairs.set(key, part.slice(eq + 1));
  }
  return pairs;
}

/** `hash` is `location.hash`, with or without its leading "#". */
export function parseFragment(hash: string): Fragment {
  const text = hash.startsWith("#") ? hash.slice(1) : hash;
  if (text === "") {
    return { kind: "none" };
  }
  const pairs = readPairs(text);
  if (pairs === null) {
    return { kind: "bad", reason: "bad_fragment", returnTo: null };
  }

  if (pairs.has("ch")) {
    if (pairs.size === 1 && pairs.get("ch") === "post") {
      return { kind: "post" };
    }
    if (pairs.get("ch") === "native") {
      const app = pairs.get("a");
      if (pairs.size !== 2 || app === undefined) {
        return { kind: "bad", reason: "bad_fragment", returnTo: null };
      }
      // The host's name is made from the tag: without a readable tag there is no host to answer.
      return APP.test(app) ? { kind: "native", app } : { kind: "bad", reason: "bad_app", returnTo: null };
    }
    return { kind: "bad", reason: "bad_fragment", returnTo: null };
  }

  const payload = pairs.get("r");
  if (payload === undefined) {
    return { kind: "bad", reason: "bad_fragment", returnTo: null };
  }
  const app = pairs.get("a") ?? null;
  if (app !== null && !APP.test(app)) {
    // The return address itself is unreadable: there is nowhere safe to send an answer.
    return { kind: "bad", reason: "bad_app", returnTo: null };
  }
  const returnTo = { app };
  for (const key of pairs.keys()) {
    if (key !== "r" && key !== "z" && key !== "a") {
      return { kind: "bad", reason: "bad_fragment", returnTo };
    }
  }
  const z = pairs.get("z");
  if (z !== undefined && z !== "1") {
    return { kind: "bad", reason: "bad_fragment", returnTo };
  }
  if (!BASE64URL.test(payload)) {
    return { kind: "bad", reason: "bad_base64url", returnTo };
  }
  return { kind: "url", payload, compressed: z === "1", app };
}

/** The URL scheme an answer returns to: `signthis-<app>` when an app tag was given, else `signthis`. */
export function returnScheme(app: string | null): string {
  return app === null ? "signthis" : `signthis-${app}`;
}

/** The top-level navigation that carries an answer back (CHANNELS.md §1). */
export function returnUrl(app: string | null, answer: Uint8Array): string {
  return `${returnScheme(app)}://sign-result?r=${base64urlEncode(answer)}`;
}
