// What a deployment's options add to the screens (deployment.ts; CHANNELS §1, §2; SPEC §4):
//
//   - a requester the deployment does not know, under policy `warn`: one warning, first above the
//     slip, and one item first in the acknowledgement's list;
//   - in Details, a row that says whether the requester is on the deployment's list (a known
//     requester's first screen stays as it is: see standingRow);
//   - on a host the page may not sign on: a line under the bar, on every screen.
//
// Only code behind the SIGNTHIS_DEPLOYED flag calls this module (deployment.ts says why).

/// <reference lib="dom" />

import type { Requester } from "./channel.ts";
import type { Standing } from "./deployment.ts";
import { DEPLOYMENT_WORDS, type DeploymentWords } from "./deployment-words.ts";
import { h } from "./dom.ts";
import type { Strings } from "./i18n.ts";

export function wordsFor(s: Strings): DeploymentWords {
  return DEPLOYMENT_WORDS[s.code];
}

/**
 * The warning's words for a requester the deployment does not know, or null when there is none to
 * give. It says what can be said on each channel: the origin the browser reports; for a link, that
 * anyone can make one, and which app it names, if any.
 */
export function askerWarning(s: Strings, requester: Requester): string | null {
  if (requester.standing !== "unknown") return null;
  const w = wordsFor(s);
  switch (requester.kind) {
    case "origin":
      return s.text(w.askerOrigin, { origin: requester.origin });
    case "app":
      return requester.app === null ? w.askerNoApp : s.text(w.askerApp, { app: requester.app });
    case "unknown":
      return w.askerNoApp;
  }
}

/** The acknowledgement's item for that requester, or null. */
export function askerAckItem(s: Strings, requester: Requester): string | null {
  return requester.standing === "unknown" ? wordsFor(s).ackAsker : null;
}

/**
 * The warnings above the slip with the requester's first: it is about who asks, so it comes
 * before what is signed. Drawn as a caution (the opaque value's), not as a danger: the page does
 * not know the requester, which does not make the request wrong.
 */
export function withAskerWarning(s: Strings, requester: Requester, warnings: HTMLElement | null): HTMLElement | null {
  const text = askerWarning(s, requester);
  if (text === null) return warnings;
  const alert = h("p", { class: "alert alert-opaque alert-asker", role: "alert" }, `⚠ ${text}`);
  if (warnings === null) return h("div", { class: "warnings" }, alert);
  warnings.prepend(alert);
  return warnings;
}

/** Details: whether the requester is on the deployment's list, in the words of its standing. */
export function standingText(s: Strings, standing: Standing): string {
  const list = wordsFor(s).list;
  return standing === "known" ? list.known : standing === "known-destination" ? list.knownDestination : list.unknown;
}

/** The line under the bar on a host the page may not sign on (DEPLOY §2). */
export function wrongHostLine(s: Strings, rpId: string, host: string): HTMLElement {
  return h("p", { class: "alert alert-danger alert-host", role: "alert" }, `⚠ ${s.text(wordsFor(s).wrongHostBanner, { rpId, host })}`);
}
