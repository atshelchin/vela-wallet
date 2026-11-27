// What a deployment may fix at build time (DEPLOY.md §1.6), as pure rules: no DOM here.
//
//   rpId     DEPLOY §2: the rpId the page signs for, a domain its host is under
//            (signthis.getvela.app signs for getvela.app). Without it the rpId is the host name.
//   known    CHANNELS §1, §2: the requesters the deployment knows by name (web origins, app names
//            of the URL channel) and what it does for any other: refuse, or warn.
//   dev      A development build: also runs on localhost and may name http://localhost origins.
//            It is never deployed (its own H), so it weakens no deployment's rule.
//
// The build (build.ts) checks the options (deployment-check.ts) and compiles the result into the
// script, so a deployment has its own H. The page reads it from DEPLOYMENT.
//
// A build without options must stay byte for byte what it was. So the page's modules reach this
// one only through the build-time flag SIGNTHIS_DEPLOYED, written at each use as
//   `typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED ? <deployment> : <as before>`
// (or `(<flag> && <deployment>) || <as before>`, or a statement `<flag> && <deployment>;`).
// The bundler folds the flag: without options every such use is the code as it was, and this
// module and the words of deployment-words.ts are not in the script at all (build.test.ts checks
// both). Under `bun test` the flag is not defined and reads as off.

import type { Requester } from "./channel.ts";

declare const SIGNTHIS_DEPLOYED: boolean | undefined;
declare const SIGNTHIS_DEPLOYMENT: Deployment | undefined;

/** What a deployment does for a requester that is not on its list. */
export type Others = "refuse" | "warn";

/** A deployment's options, checked (readDeployment). */
export interface Deployment {
  /** The rpId the page signs for; null: the page's own host name, as without options. */
  rpId: string | null;
  /** The requesters it knows; null: it names none and treats every requester alike, as without options. */
  known: { origins: string[]; apps: string[]; others: Others } | null;
  /** A development build: it also runs on localhost and may know http://localhost origins. */
  dev: boolean;
}

/** The deployment this script was built with; null without options (and under `bun test`). */
export const DEPLOYMENT: Deployment | null = typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED ? SIGNTHIS_DEPLOYMENT! : null;

// ---- S1: where a page with a fixed rpId may run ----

/**
 * True when `host` is `rpId` or a name under it, label by label: `signthis.getvela.app` and
 * `getvela.app` are under `getvela.app`; `evilgetvela.app` and `getvela.app.evil` are not. Both
 * are taken as they are (a browser reports a host name in lowercase): nothing is folded or trimmed.
 */
export function hostUnder(host: string, rpId: string): boolean {
  return host === rpId || host.endsWith(`.${rpId}`);
}

/** The loopback names a development build also runs on. */
export const DEV_HOSTS: readonly string[] = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Whether the page may sign where it runs (DEPLOY §2). A deployment is a web deployment: it runs
 * over https only (a development build also on http://localhost), and with a fixed rpId only on a
 * host under that rpId. Anywhere else, an extension package included, it signs nothing.
 */
export function placeAllowed(deployment: Deployment, protocol: string, host: string): boolean {
  if (deployment.dev && DEV_HOSTS.includes(host) && (protocol === "http:" || protocol === "https:")) return true;
  if (protocol !== "https:") return false;
  return deployment.rpId === null || hostUnder(host, deployment.rpId);
}

// ---- S2: who is known ----

/**
 * How a deployment that names its requesters stands towards this one:
 *   known              postMessage: the browser reports an origin on the list. It is that site;
 *                      that says nothing about whether the request is honest.
 *   known-destination  URL channel: the link names an app on the list, so the answer returns to
 *                      signthis-<app>://, which only that app receives (where no other app took
 *                      the scheme). Who made the link is not known: anyone can write one.
 *   unknown            anything else: an origin not on the list, an app not on it, a link that
 *                      names no app, an address the page cannot read.
 */
export type Standing = "known" | "known-destination" | "unknown";

export function standingOf(known: NonNullable<Deployment["known"]>, requester: Requester): Standing {
  switch (requester.kind) {
    case "origin":
      return known.origins.includes(requester.origin) ? "known" : "unknown";
    case "app":
      return requester.app !== null && known.apps.includes(requester.app) ? "known-destination" : "unknown";
    case "unknown":
      return "unknown";
  }
}

/** What the page does with a request, before it reads it (sign.ts). */
export type Verdict =
  /** The page runs where it may not sign: every request is answered `wrong_rp` / `wrong_host`. */
  | { kind: "wrong_host" }
  /** Policy `refuse` and a requester that is not known: `refused` / `unknown_requester`, no screen with a sign button. */
  | { kind: "refuse" }
  /** Shown; `standing` is absent when the deployment names no requesters. Under `warn`, "unknown" adds the warning and the acknowledgement. */
  | { kind: "serve"; standing?: Standing };

export function verdictOf(deployment: Deployment, placeOk: boolean, requester: Requester): Verdict {
  if (!placeOk) return { kind: "wrong_host" };
  if (deployment.known === null) return { kind: "serve" };
  const standing = standingOf(deployment.known, requester);
  if (standing === "unknown" && deployment.known.others === "refuse") return { kind: "refuse" };
  return { kind: "serve", standing };
}

/** The requester, as the request screen is to treat it: unknown to a deployment that warns. */
export function warnsAbout(requester: Requester): boolean {
  return requester.standing === "unknown";
}
