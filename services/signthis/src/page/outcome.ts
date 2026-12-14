// Plain words for an answer (SPEC §6): what the person reads after the page has answered.

import type { Strings } from "./i18n.ts";
import type { Outcome } from "./render.ts";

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
      return [reason === "no_webauthn" ? e.no_webauthn : reason === "no_native_messaging" ? e.no_native_messaging : e.unsupported];
    case "wrong_rp":
      if (reason === "no_host_permission") return [s.text(e.wrong_rp_permission, { rpId })];
      return [rpId === "" ? e.wrong_rp_none : s.text(e.wrong_rp, { rpId })];
    case "mismatch":
      return [e.mismatch];
    case "refused":
      return [e.refused, s.t.refusal[reason as keyof Strings["t"]["refusal"]] ?? reason];
    case "not_discoverable":
      return [e.not_discoverable];
    case "user_rejected":
      return [reason === "timeout" ? e.timeout : reason === "declined" ? e.declined : e.cancelled];
    default:
      return [e.failed, reason];
  }
}
