// Small pure readings of the core's RecipeView for the screen: no DOM here.
// The view model already carries every fact; these only pick and fold for display.

import type { CallView, RecipeView, StepView } from "../core/index.ts";
import type { Destination, Requester } from "./channel.ts";

/** Hex values longer than this many bytes are folded (SPEC §4.1: folded but reachable, and counted). */
export const FOLD_BYTES = 32;

/** A hex display string that is folded: what shows while closed. */
export interface Folded {
  head: string;
  tail: string;
  bytes: number;
}

/** Folds lowercase 0x hex longer than FOLD_BYTES; null when it is shown whole. */
export function foldHex(display: string): Folded | null {
  if (!display.startsWith("0x") || display.length <= 2 + 2 * FOLD_BYTES) {
    return null;
  }
  return { head: display.slice(0, 2 + 16), tail: display.slice(-8), bytes: (display.length - 2) / 2 };
}

/** Walks every object of the view in display order (the order the core lists members). */
function walk(value: unknown, visit: (object: Record<string, unknown>, key: string | null) => void, key: string | null = null): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, visit, null);
    }
    return;
  }
  if (typeof value !== "object" || value === null) {
    return;
  }
  const object = value as Record<string, unknown>;
  visit(object, key);
  for (const [member, inner] of Object.entries(object)) {
    walk(inner, visit, member);
  }
}

/** How many values the full view folds. */
export function countFolded(root: StepView): number {
  let folded = 0;
  walk(root, (object) => {
    if ((object.kind === "leaf" || object.kind === "step") && typeof object.display === "string" && foldHex(object.display) !== null) {
      folded++;
    }
  });
  return folded;
}

/** What "All values" holds: every value shown (literals, step results, decoded values), how many fold, how many are opaque. */
export function countValues(root: unknown): { values: number; folded: number; opaque: number } {
  const counts = { values: 0, folded: 0, opaque: 0 };
  walk(root, (object) => {
    if (object.kind === "leaf" || object.kind === "step") {
      counts.values++;
      if (typeof object.display === "string" && foldHex(object.display) !== null) counts.folded++;
      if (object.opaque === true) counts.opaque++;
    }
  });
  return counts;
}

/** Every call the page recognised, in display order. */
export function recognisedCalls(root: StepView): CallView[] {
  const calls: CallView[] = [];
  walk(root, (object, key) => {
    if (key === "decoded") {
      calls.push(object as unknown as CallView);
    }
  });
  return calls;
}

export type Headline =
  | { kind: "SafeOp" | "SafeTx" | "eip191" | "keccak256" | "sha256" | "text" | "packed" }
  | { kind: "eip712"; primaryType: string };

/** One line naming what the top step is. */
export function headline(root: StepView): Headline {
  switch (root.op) {
    case "eip712":
      return root.shape !== undefined ? { kind: root.shape } : { kind: "eip712", primaryType: root.primaryType.text };
    case "eip191":
    case "keccak256":
    case "sha256":
    case "text":
    case "packed":
      return { kind: root.op };
    default:
      // The core allows no other top step (SPEC §3.1); kept total for the type checker.
      return { kind: "keccak256" };
  }
}

/** Whether confirming needs the extra acknowledgement (findings: dangerous calls or an account creation; or opaque values). */
export function needsAcknowledgement(view: RecipeView): boolean {
  return view.findings.length > 0 || view.opaque > 0;
}

/** Names of known COSE algorithms, shown beside the number (the number is what is passed on). */
export const COSE_NAMES: Record<number, string> = { [-7]: "ES256", [-8]: "EdDSA", [-35]: "ES384", [-36]: "ES512", [-257]: "RS256" };

/**
 * Whether the first screen says where the answer goes (SPEC §4.5; Details always does). It does
 * when the answer does not simply go back to whoever asked: a page that answers another origin,
 * or an answer the person copies by hand. Back to the same origin, or to the app that the URL
 * channel names (its return scheme comes from the same address), it is not worth a line; nor on
 * the camera, paste and native channels, whose line about who asks says where the answer goes.
 */
export function answerElsewhere(requester: Requester, destination: Destination): boolean {
  if (requester.kind === "origin" && destination.kind === "origin") return requester.origin !== destination.origin;
  if (requester.kind === "app" && destination.kind === "scheme") return false;
  // The camera, paste and native channels: the line about who asks already says where it goes.
  if (requester.kind === "camera" && destination.kind === "code") return false;
  if (requester.kind === "paste" && destination.kind === "text") return false;
  if (requester.kind === "native" && destination.kind === "native") return requester.host !== destination.host;
  return true;
}
