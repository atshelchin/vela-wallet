// Camera channel (CHANNELS.md §3.3): a request from another device, filmed as a Lumen Code, and
// its answer shown as one for that device to film. Pure: the camera and the code are camera.ts
// and lumen-code.ts, the screens start-view.ts.
//
//   the request   a file named exactly signthis-request.json whose content is the request bytes
//                 (the file a page shows an explainer, SPEC §4.1); Lumen Code's own compression
//                 may carry it, as any file, and there is no other
//   the answer    a file named signthis-answer.json whose content is the answer bytes
//
// A file of another name is not a request: the page says so and keeps filming. A file over
// MAX_FILMED_BYTES is refused by the receiver from its descriptor (CHANNELS.md §3).

import type { Incoming } from "./channel.ts";
import { REQUEST_FILE } from "./explainer.ts";

export { REQUEST_FILE };
export const ANSWER_FILE = "signthis-answer.json";
/** CHANNELS.md §3: the page drops a received file over 64 KiB. */
export const MAX_FILMED_BYTES = 64 * 1024;
/** No complete request within this long closes the camera (CHANNELS.md §3.3). */
export const SCAN_TIMEOUT_MS = 5 * 60 * 1000;

/** True for the one file name that is a request. */
export function isRequestFile(name: string): boolean {
  return name === REQUEST_FILE;
}

/** The camera channel's Incoming: the answer is shown as a code (the screen shows it; nothing is sent anywhere). */
export function cameraIncoming(bytes: Uint8Array): Incoming {
  return {
    request: { bytes },
    requester: { kind: "camera" },
    destination: { kind: "code" },
    reply: (answer) => ({ sent: true, code: answer }),
  };
}
