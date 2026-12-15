// Who asks, as a fact (CHANNELS.md §2.1), as pure rules: no DOM here.
//
// The page keeps no list of requesters. It says what the channel tells it:
//   - postMessage from an https site whose host is the rpId or a name under it: nothing is added,
//     because such a site could ask those keys to sign without the page;
//   - postMessage from any other origin: where it comes from, as a plain fact (for
//     chrome-extension://, that it is a browser extension), not a caution: the browser verified it;
//   - a link: that anyone can make one, and which app the answer goes to, if it names one;
//   - a code the camera filmed, or a text pasted: that anyone can make one, and that the answer is
//     shown on the screen (CHANNELS.md §3.3, §4);
//   - native messaging: that any program on this computer can register under the host's name,
//     and that the answer goes back to it (CHANNELS.md §5).
// The postMessage lines are drawn as plain lines, the others as cautions (askerCaution): a link, a
// code, a text or a native host could come from anyone. None is an item of the acknowledgement.
//
// On localhost, during development, the same rule is applied to the host name: an origin whose
// host is localhost is a site of the rpId localhost over http too.

import type { Requester } from "./channel.ts";
import type { Strings } from "./i18n.ts";
import { hostUnder } from "./rp-id.ts";

/** What the page states about who asks, above the slip; null: nothing. */
export type AskerNote =
  /** postMessage from an origin that is not a site of the rpId. */
  | { kind: "other-origin"; origin: string }
  /** postMessage from a browser extension. */
  | { kind: "extension"; origin: string }
  /** The URL channel: anyone can make a link; `app` is where the answer goes (null: the link names none). */
  | { kind: "link"; app: string | null }
  /** The camera channel: anyone can show the page a code; the answer is a code for whoever films it. */
  | { kind: "camera" }
  /** The paste channel: anyone can give the person a text; the answer is shown, for them to copy. */
  | { kind: "paste" }
  /** Native messaging: any program can register as `host`; the answer goes back to it. */
  | { kind: "native"; host: string };

/**
 * True when the line is drawn as a caution: who asks could be anyone (a link, a code, a text, a
 * program). A postMessage origin is a fact the browser verified, drawn as a plain line.
 */
export function askerCaution(note: AskerNote): boolean {
  return note.kind !== "other-origin" && note.kind !== "extension";
}

/** True when `origin` (as the browser reports it) is an https site whose host is `rpId` or under it. */
export function isSiteOf(origin: string, rpId: string): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  // Exactly an origin, as a browser reports it: nothing after the port.
  if (url.origin !== origin) return false;
  const secure = url.protocol === "https:" || (url.protocol === "http:" && url.hostname === "localhost");
  return secure && rpId !== "" && hostUnder(url.hostname, rpId);
}

export function askerNote(requester: Requester, rpId: string): AskerNote | null {
  switch (requester.kind) {
    case "origin":
      if (isSiteOf(requester.origin, rpId)) return null;
      return requester.origin.startsWith("chrome-extension://") ? { kind: "extension", origin: requester.origin } : { kind: "other-origin", origin: requester.origin };
    case "app":
      return { kind: "link", app: requester.app };
    case "camera":
      return { kind: "camera" };
    case "paste":
      return { kind: "paste" };
    case "native":
      return { kind: "native", host: requester.host };
    case "unknown":
      return null;
  }
}

/** The words of the line, in the person's language. */
export function askerText(s: Strings, note: AskerNote): string {
  switch (note.kind) {
    case "other-origin":
      return s.text(s.t.askerOrigin, { origin: note.origin });
    case "extension":
      return s.text(s.t.askerExtension, { origin: note.origin });
    case "link":
      return note.app === null ? s.t.askerLinkNoApp : s.text(s.t.askerLink, { app: note.app });
    case "camera":
      return s.t.askerCamera;
    case "paste":
      return s.t.askerPaste;
    case "native":
      return s.text(s.t.askerNative, { host: note.host });
  }
}
