// The requester's side of the postMessage channel (CHANNELS.md §2): open the page with #ch=post,
// wait for "ready", send the request as a string, take the answer whose id is pending.

/// <reference lib="dom" />

export type PostOutcome = { kind: "answer"; text: string } | { kind: "blocked" } | { kind: "closed" };

/**
 * Opens `pageUrl` in a popup and sends one request. Must be called from a click handler, so that
 * the browser allows the window. Resolves with the answer to this request's `id` (answers to any
 * other id are dropped), or when the window is blocked or closed first. Ends the session with
 * "bye" and closes the window after the answer.
 */
export function sendOverPost(pageUrl: string, requestText: string, id: string): Promise<PostOutcome> {
  const origin = new URL(pageUrl).origin;
  const page = window.open(`${pageUrl}#ch=post`, "signthis-demo", "popup,width=520,height=820");
  if (page === null) {
    return Promise.resolve({ kind: "blocked" });
  }
  return new Promise((resolve) => {
    const finish = (outcome: PostOutcome) => {
      window.removeEventListener("message", onMessage);
      clearInterval(watch);
      resolve(outcome);
    };
    const onMessage = (event: MessageEvent) => {
      // Only the window this requester opened, and only the page's own origin.
      if (event.source !== page || event.origin !== origin) return;
      const data = event.data as { signthis?: unknown; response?: unknown };
      if (data?.signthis === "ready") {
        page.postMessage({ signthis: "request", request: requestText }, origin);
      } else if (data?.signthis === "response" && typeof data.response === "string") {
        let answerId: unknown = null;
        try {
          answerId = JSON.parse(data.response).id;
        } catch {
          // Not JSON: not an answer to this request.
        }
        if (answerId !== id) return;
        page.postMessage({ signthis: "bye" }, origin);
        page.close();
        finish({ kind: "answer", text: data.response });
      }
    };
    window.addEventListener("message", onMessage);
    const watch = setInterval(() => {
      if (page.closed) finish({ kind: "closed" });
    }, 500);
  });
}
