// What every channel hands to the page (CHANNELS.md). A channel only carries bytes;
// it never changes their meaning, and an answer goes back over the channel the request came on.
//
// A new channel (Lumen Code, CHANNELS.md §3) implements `Incoming` for each request it receives
// and is chosen in sign.ts from the address fragment; nothing else in the page changes.

import type { Standing } from "./deployment.ts";

/** Who asked. `origin` is reported by the browser (a fact); an app tag is the requester's own word (a claim). */
export type Requester = (
  | { kind: "origin"; origin: string }
  | { kind: "app"; app: string | null }
  /** The page cannot tell who sent it (an unreadable address). */
  | { kind: "unknown" }
) & {
  /**
   * How a deployment that names its requesters stands towards this one (deployment.ts), set by
   * sign.ts before the request is shown. Absent in a build that names none.
   */
  standing?: Standing;
};

/** Where the answer goes. */
export type Destination =
  /** postMessage to this origin, which the browser enforces. */
  | { kind: "origin"; origin: string }
  /** A top-level navigation to this URL scheme; which app owns it cannot be checked. */
  | { kind: "scheme"; scheme: string }
  /** Nowhere automatic: the person copies the answer. */
  | { kind: "manual" };

/** What became of an answer the page tried to send. */
export interface Delivery {
  /** The channel accepted it. For the URL channel this only means the navigation was started. */
  sent: boolean;
  /** A link that delivers the answer again (URL channel). */
  link?: string;
}

/** One request as a channel received it. */
export interface Incoming {
  /** The request bytes exactly as received, or a channel-level reason they could not be read. */
  request: { bytes: Uint8Array } | { error: string };
  requester: Requester;
  destination: Destination;
  /** Sends the answer bytes back over the same channel. */
  reply(answer: Uint8Array): Delivery;
}
