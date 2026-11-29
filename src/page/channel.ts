// What every channel hands to the page (CHANNELS.md). A channel only carries bytes;
// it never changes their meaning, and an answer goes back over the channel the request came on.
//
// A channel implements `Incoming` for each request it receives and is chosen in sign.ts from the
// address fragment, or, with no fragment, by the person (camera, paste); nothing else in the page
// changes.

/** Who asked. `origin` is reported by the browser (a fact); an app tag is the requester's own word (a claim). */
export type Requester =
  | { kind: "origin"; origin: string }
  | { kind: "app"; app: string | null }
  /** A code the camera filmed (CHANNELS.md §3.3): nobody the page can name. */
  | { kind: "camera" }
  /** Text the person pasted (CHANNELS.md §4): nobody the page can name. */
  | { kind: "paste" }
  /** The program Chrome started for this native messaging host (CHANNELS.md §5); which program that is cannot be checked. */
  | { kind: "native"; host: string }
  /** The page cannot tell who sent it (an unreadable address). */
  | { kind: "unknown" };

/** Where the answer goes. */
export type Destination =
  /** postMessage to this origin, which the browser enforces. */
  | { kind: "origin"; origin: string }
  /** A top-level navigation to this URL scheme; which app owns it cannot be checked. */
  | { kind: "scheme"; scheme: string }
  /** A Lumen Code on the screen, for whoever films it (CHANNELS.md §3.3). */
  | { kind: "code" }
  /** Text on the screen, for the person to copy (CHANNELS.md §4). */
  | { kind: "text" }
  /** Back on the native messaging connection, to the program registered as this host (CHANNELS.md §5). */
  | { kind: "native"; host: string }
  /** Nowhere automatic: the person copies the answer. */
  | { kind: "manual" };

/** What became of an answer the page tried to send. */
export interface Delivery {
  /** The channel accepted it. For the URL channel this only means the navigation was started; for the camera and paste channels, that it is shown. */
  sent: boolean;
  /** A link that delivers the answer again (URL channel). */
  link?: string;
  /** The answer as a Lumen Code file's content (camera channel). */
  code?: Uint8Array;
  /** The text to copy in place of the answer's JSON (paste channel). */
  copy?: string;
}

/** One request as a channel received it. */
export interface Incoming {
  /**
   * The request bytes exactly as received, or a channel-level reason they could not be read.
   * `code` is the answer's error code for that reason: `malformed` unless said otherwise.
   */
  request: { bytes: Uint8Array } | { error: string; code?: "malformed" | "unsupported" };
  requester: Requester;
  destination: Destination;
  /** Sends the answer bytes back over the same channel. */
  reply(answer: Uint8Array): Delivery;
  /**
   * Resolves when the channel can no longer take an answer for this request (native messaging:
   * the host went away). A request not yet confirmed is then withdrawn: nothing is signed.
   */
  withdrawn?: Promise<void>;
}
