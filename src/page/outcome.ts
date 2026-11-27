// Plain words for an answer (SPEC §6): what the person reads after the page has answered.

import type { Strings } from "./i18n.ts";
import type { Outcome } from "./render.ts";
import { wordsFor } from "./deployment-view.ts";

// A build with a deployment's options (deployment.ts); each use is the code as it was without them.
declare const SIGNTHIS_DEPLOYED: boolean | undefined;

/** Reads an answer object built by the core and explains it. `rpId` is the page's. */
export function outcomeOf(s: Strings, answer: object, method: "create" | "get" | null, rpId: string): Outcome {
  const error = (answer as { error?: { code: string; reason: string } }).error;
  if (error === undefined) {
    return { ok: true, method, explanation: [] };
  }
  return { ok: false, method, code: error.code, reason: error.reason, explanation: explain(s, error.code, error.reason, rpId) };
}

export function explain(s: Strings, code: string, reason: string, rpId: string): string[] {
  const e = s.t.explain;
  switch (code) {
    case "malformed":
      return [e.malformed];
    case "unsupported":
      return [reason === "no_webauthn" ? e.no_webauthn : e.unsupported];
    case "wrong_rp":
      if (reason === "no_host_permission") return [s.text(e.wrong_rp_permission, { rpId })];
      // A deployment's page on a host that is not under its rpId (DEPLOY §2).
      return (typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED && reason === "wrong_host" && [s.text(wordsFor(s).wrongHost, { rpId })]) || [rpId === "" ? e.wrong_rp_none : s.text(e.wrong_rp, { rpId })];
    case "mismatch":
      return [e.mismatch];
    case "refused":
      // A deployment that refuses requesters it does not know (CHANNELS §2).
      return [e.refused, (typeof SIGNTHIS_DEPLOYED === "boolean" && SIGNTHIS_DEPLOYED && reason === "unknown_requester" && wordsFor(s).refusedAsker) || (s.t.refusal[reason as keyof Strings["t"]["refusal"]] ?? reason)];
    case "not_discoverable":
      return [e.not_discoverable];
    case "user_rejected":
      return [reason === "timeout" ? e.timeout : reason === "declined" ? e.declined : e.cancelled];
    default:
      return [e.failed, reason];
  }
}
