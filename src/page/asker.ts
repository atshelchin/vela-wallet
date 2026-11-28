// Who asks, as a fact (CHANNELS.md §2.1), as pure rules: no DOM here.
//
// The page keeps no list of requesters. It says what the channel tells it:
//   - postMessage from an https site whose host is the rpId or a name under it: nothing is added,
//     because such a site could ask those keys to sign without the page;
//   - postMessage from any other origin: that it is not a site of the rpId (for chrome-extension://,
//     that it is a browser extension);
//   - a link: that anyone can make one, and which app the answer goes to, if it names one.
// Each is a statement, drawn as a caution. None is an item of the acknowledgement.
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
  | { kind: "link"; app: string | null };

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
    case "unknown":
      return null;
  }
}

/** The words of the line, in the person's language. `rpId` is the one the request is signed for. */
export function askerText(s: Strings, note: AskerNote, rpId: string): string {
  switch (note.kind) {
    case "other-origin":
      return s.text(s.t.askerOrigin, { origin: note.origin, rpId });
    case "extension":
      return s.text(s.t.askerExtension, { origin: note.origin, rpId });
    case "link":
      return note.app === null ? s.t.askerLinkNoApp : s.text(s.t.askerLink, { app: note.app });
  }
}
