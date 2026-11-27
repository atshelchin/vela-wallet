// The build's check of a deployment's options (deployment.ts, DEPLOY.md §1.6). Build time only:
// the page never reads this module; build.ts compiles what readDeployment() returns into the script.

import { DEV_HOSTS, type Deployment, type Others } from "./deployment.ts";
import { parseRpId } from "./settings.ts";

/** Special-use top-level names (RFC 6761, RFC 6762, RFC 7686; ICANN's .internal): never a deployment's rpId. */
const SPECIAL_TLDS = new Set(["localhost", "local", "test", "example", "invalid", "onion", "internal", "arpa"]);

/** An extension origin: chrome-extension:// and a 32-letter id, letters a–p (DEPLOY §1.3). */
const EXTENSION_ORIGIN = /^chrome-extension:\/\/[a-p]{32}$/;

/** An app name of the URL channel (CHANNELS §1, `a`). */
const APP = /^[a-z0-9]{1,32}$/;

/**
 * Checks an rpId given at build time. The rule is the extension's and the AirKeys phone's
 * (settings.ts parseRpId), written exactly: a lowercase DNS name of two labels or more, letters,
 * digits and inner hyphens, no IP address; and not a special-use name such as `localhost`. Whether
 * it is a public suffix (`co.uk`) cannot be told without the Public Suffix List, which the build
 * does not carry: the browser then refuses every ceremony (SecurityError).
 */
export function rpIdProblem(rpId: string): string | null {
  const parsed = parseRpId(rpId);
  if (!("rpId" in parsed)) {
    return `the rpId must be a domain name of two labels or more (letters a–z, digits, inner hyphens; an internationalised name in its xn-- form), not an IP address: ${JSON.stringify(rpId)} (${parsed.problem})`;
  }
  if (parsed.rpId !== rpId) return `the rpId must be written exactly, in lowercase and with no spaces: ${JSON.stringify(rpId)} (did you mean ${parsed.rpId}?)`;
  if (SPECIAL_TLDS.has(rpId.split(".").at(-1)!)) return `the rpId must be a public domain name, not a special-use one: ${rpId}`;
  return null;
}

/** Checks a known origin: exactly an origin, https:// (or http://localhost in a development build) or chrome-extension://<id>. */
export function originProblem(origin: string, dev: boolean): string | null {
  if (EXTENSION_ORIGIN.test(origin)) return null;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return `not an origin: ${JSON.stringify(origin)}`;
  }
  if (url.origin !== origin) return `a known origin must be written exactly as the browser reports it (scheme, host, port; no path, no trailing slash): ${JSON.stringify(origin)} (did you mean ${url.origin}?)`;
  if (url.protocol === "https:") return null;
  if (url.protocol === "http:" && DEV_HOSTS.includes(url.hostname)) {
    return dev ? null : `http://localhost is a known origin only in a development build (--dev-localhost): ${origin}`;
  }
  return `a known origin is https://… or chrome-extension://<id>: ${origin}`;
}

/** The options as given (a profile file, or the command line). */
export interface DeploymentInput {
  rpId?: unknown;
  knownOrigins?: unknown;
  knownApps?: unknown;
  others?: unknown;
  dev?: unknown;
}

function stringList(value: unknown, what: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) throw new Error(`${what} must be a list of strings`);
  const seen = new Set<string>();
  for (const item of value as string[]) {
    if (seen.has(item)) throw new Error(`${what} names ${item} twice`);
    seen.add(item);
  }
  return value as string[];
}

/**
 * Checks the options and returns the deployment the script is built with, or null when none is
 * given (the build is then the default one). Lists are sorted, so that the same options give the
 * same bytes in any order. Throws with the reason on anything it does not accept.
 */
export function readDeployment(input: DeploymentInput): Deployment | null {
  const dev = input.dev === undefined ? false : input.dev;
  if (typeof dev !== "boolean") throw new Error("dev must be true or false");
  let rpId: string | null = null;
  if (input.rpId !== undefined) {
    if (typeof input.rpId !== "string") throw new Error("the rpId must be a string");
    const problem = rpIdProblem(input.rpId);
    if (problem !== null) throw new Error(problem);
    rpId = input.rpId;
  }
  const origins = stringList(input.knownOrigins, "the known origins");
  const apps = stringList(input.knownApps, "the known apps");
  for (const origin of origins) {
    const problem = originProblem(origin, dev);
    if (problem !== null) throw new Error(problem);
  }
  for (const app of apps) {
    if (!APP.test(app)) throw new Error(`a known app is the "a" of the URL channel, 1–32 of a–z and 0–9: ${JSON.stringify(app)}`);
  }
  const listed = origins.length + apps.length > 0;
  if (input.others !== undefined && input.others !== "refuse" && input.others !== "warn") throw new Error(`what to do for other requesters is "refuse" or "warn": ${JSON.stringify(input.others)}`);
  if (listed && input.others === undefined) throw new Error('a list of known requesters needs a policy for the others: "refuse" or "warn"');
  if (!listed && input.others !== undefined) throw new Error("a policy for other requesters needs a list of known requesters");
  if (rpId === null && !listed) {
    if (dev) throw new Error("--dev-localhost is for a build with a fixed rpId or known requesters");
    return null;
  }
  return {
    rpId,
    known: listed ? { origins: [...origins].sort(), apps: [...apps].sort(), others: input.others as Others } : null,
    dev,
  };
}
