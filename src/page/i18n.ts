// The page's words in 15 languages: one dictionary per locale (src/page/i18n/<code>.ts), all of
// the type `Dict`, chosen with the shared rule of src/locale/locales.ts.
//
// A dictionary is data only. Its strings are templates: "{name}" is a slot that the page fills
// (text(), or fill() in reading.ts where the value is shown in monospace). A count that changes
// the words is a `Plural`: one form per plural category of the language (Intl.PluralRules).
// Nothing is built by joining pieces of sentences, so each language keeps its own word order.
//
// Values from the request — hex, numbers, times, names — are never translated or reformatted:
// amounts stay plain digits and times stay UTC, so a signed value reads the same in every language.

import { DEFAULT_LOCALE, LOCALE_CODES, LOCALES, type LocaleCode } from "../locale/locales.ts";
import { de } from "./i18n/de.ts";
import { en } from "./i18n/en.ts";
import { esMX } from "./i18n/es-MX.ts";
import { fr } from "./i18n/fr.ts";
import { id } from "./i18n/id.ts";
import { it } from "./i18n/it.ts";
import { ja } from "./i18n/ja.ts";
import { ko } from "./i18n/ko.ts";
import { ptBR } from "./i18n/pt-BR.ts";
import { ru } from "./i18n/ru.ts";
import { tr } from "./i18n/tr.ts";
import { vi } from "./i18n/vi.ts";
import { zhCN } from "./i18n/zh-CN.ts";
import { zhHK } from "./i18n/zh-HK.ts";
import { zhTW } from "./i18n/zh-TW.ts";

/** One form per plural category the language uses; `other` is always there. "{n}" is the count. */
export interface Plural {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}

/** The sentence for each call the page recognises (SPEC §5), by function name. */
export interface CallWords {
  transfer: string;
  approve: string;
  transferFrom: string;
  addOwnerWithThreshold: string;
  removeOwner: string;
  swapOwner: string;
  changeThreshold: string;
  enableModule: string;
  disableModule: string;
  setGuard: string;
  setFallbackHandler: string;
  setModuleGuard: string;
  addOwnerPublicKey: string;
  addOwnerAddress: string;
  removeOwnerAtIndex: string;
  removeLastOwner: string;
  upgradeToAndCall: string;
  upgradeTo: string;
  installModule: string;
  uninstallModule: string;
}

export const CALL_NAMES = [
  "transfer",
  "approve",
  "transferFrom",
  "addOwnerWithThreshold",
  "removeOwner",
  "swapOwner",
  "changeThreshold",
  "enableModule",
  "disableModule",
  "setGuard",
  "setFallbackHandler",
  "setModuleGuard",
  "addOwnerPublicKey",
  "addOwnerAddress",
  "removeOwnerAtIndex",
  "removeLastOwner",
  "upgradeToAndCall",
  "upgradeTo",
  "installModule",
  "uninstallModule",
] as const satisfies readonly (keyof CallWords)[];

export interface Dict {
  appName: string;
  language: string;

  // ---- loading, waiting, nothing to do ----
  loading: string;
  noRequest: string;
  waitingFirst: string;
  /** {origin} */
  waitingNext: string;
  queued: Plural;
  ended: { bye: string; opener_closed: string; idle: string; no_opener: string };

  // ---- who asked ----
  /** {who}: the address the browser reports, or the app */
  from: string;
  /** {app} */
  app: string;
  appUnnamed: string;
  verified: string;
  verifiedTitle: string;
  unverified: string;
  /** {dest} */
  answerTo: string;
  /** {scheme} */
  schemeDest: string;
  schemeNote: string;
  manualDest: string;

  // ---- what is signed ----
  factsGet: string;
  factsCreate: string;
  wrapper: { SafeMessage: string; SafeOp: string; SafeTx: string };
  /** {account} */
  account: string;
  /** {chain} */
  chain: string;
  /** {time} */
  expires: string;
  /** {time} */
  notBefore: string;
  calls: CallWords;
  /** {to} {function} */
  otherCall: string;
  unknownTarget: string;
  /** {value} {to} */
  send: string;
  /** {to}, count {bytes} */
  unread: Plural;
  /** count {bytes} */
  unreadNoTarget: Plural;
  /** {value} */
  withValue: string;
  /** count {n} */
  batchDelegate: Plural;
  /** count {n}, {to} */
  batchCall: Plural;
  batchEmpty: string;
  /** {to} */
  accountExecutes: string;
  alsoSigned: string;
  /** {gasPrice} {baseGas} {safeTxGas} {gasToken} {refundReceiver} */
  refund: string;
  /** {type} */
  typed: string;
  messageText: string;
  messageBytes: string;
  textChallenge: string;
  valuesOf: { keccak256: string; sha256: string; plain: string };
  createBound: string;
  /** {fee} */
  maxFee: string;
  paymaster: string;
  /** count {n} */
  deploys: Plural;
  /** {to}, count {bytes}: an unread call made by delegatecall (in an account's setup) */
  unreadDelegate: Plural;
  /** after a recognised call made by delegatecall */
  byDelegatecall: string;
  /** lead-in when the page found executions inside the values signed, with no wrapper around them */
  callsInside: string;
  /** count {n} owners; the owners follow */
  creationOwners: Plural;
  /** {threshold} */
  creationThreshold: string;
  /** {singleton} {factory} */
  creationContracts: string;
  /** {handler} */
  creationFallback: string;
  /** {amount} {token} {receiver} */
  creationPayment: string;
  /** what setup runs follows */
  creationSetup: string;

  // ---- warnings ----
  dangerous: string;
  dangerousTitle: string;
  opaque: string;
  opaqueTitle: string;
  dangerBanner: Plural;
  opaqueBanner: Plural;
  unreadBanner: Plural;
  creationBanner: string;

  // ---- the requester's claims ----
  claims: string;
  claimsNote: string;
  passkeyName: string;

  // ---- fingerprint and explainer (SPEC §4.1) ----
  fingerprint: string;
  /** {name} */
  fingerprintTitle: string;
  /** for a challenge that is not a hash (text, packed): the fingerprint is the start of its SHA-256 */
  fingerprintSha256: string;
  /** {name} */
  understand: string;
  /** {name} {host} */
  explainerNote: string;
  /** {fingerprint} */
  explainerCheck: string;
  /** {host} */
  explainerOpen: string;
  explainerShowCode: string;
  explainerHideCode: string;
  /** {name} */
  explainerCodeNote: string;
  close: string;

  // ---- one step away: All values, Details ----
  /** {n} */
  allValues: string;
  foldedCount: Plural;
  opaqueCount: Plural;
  allValuesNote: string;
  tag: { signed: string; page: string; requester: string };
  tagTitle: { signed: string; page: string; requester: string };
  legendSigned: string;
  legendPage: string;
  legendClaim: string;
  asWritten: string;
  details: string;
  askedBy: string;
  answerGoesTo: string;
  passkeyFor: string;
  pageVersion: string;
  versionUnknown: string;
  algorithms: string;
  exclude: string;
  credentials: string;
  anyPasskey: string;
  route: string;
  op: { eip712: string; eip712preimage: string; eip191: string; call: string; abi: string; packed: string; keccak256: string; sha256: string; text: string };
  result: string;
  bytes: Plural;
  showAll: string;
  message: string;
  domain: string;
  primaryType: string;
  /** {shape} */
  shape: string;
  decoded: string;
  batch: string;
  /** {i} */
  batchEntry: string;
  lengthPrefix: string;
  asText: string;
  function: string;
  factory: string;
  /** {callType} {execType} */
  execMode: string;

  // ---- the action bar ----
  /** {items}: a list of ackDangerous / ackCreation / ackOpaque / ackUnread */
  ack: string;
  ackDangerous: Plural;
  ackOpaque: Plural;
  ackUnread: Plural;
  ackCreation: string;
  confirmGet: string;
  confirmCreate: string;
  reject: string;
  signAirKeys: string;
  createAirKeys: string;
  inProgress: string;

  // ---- after the decision ----
  doneGet: string;
  doneCreate: string;
  notSigned: string;
  /** {origin} */
  sentOrigin: string;
  /** {scheme} */
  sentScheme: string;
  /** {scheme} */
  pressToSend: string;
  notSent: string;
  openApp: string;
  answer: string;
  copy: string;
  copied: string;
  explain: {
    malformed: string;
    unsupported: string;
    /** {rpId} */
    wrong_rp: string;
    wrong_rp_none: string;
    mismatch: string;
    refused: string;
    not_discoverable: string;
    failed: string;
    declined: string;
    cancelled: string;
    timeout: string;
    no_webauthn: string;
  };
  refusal: {
    hash_of_signed_message: string;
    bad_operation: string;
    delegatecall_target: string;
    delegatecall_data: string;
    delegatecall_in_batch: string;
    no_expiry: string;
  };

  // ---- AirKeys (AIRKEYS.md) ----
  airkeysTitleGet: string;
  airkeysTitleCreate: string;
  airkeysStep1: string;
  airkeysCompare: string;
  airkeysCompareLegend: string;
  airkeysCompareLegendMark: string;
  airkeysCompareNote: string;
  airkeysTypeName: string;
  /** {name} */
  airkeysTypeNameTwice: string;
  /** {scan} */
  airkeysThen: string;
  airkeysStep2: string;
  airkeysScan: string;
  airkeysShowCode: string;
  airkeysCancel: string;
  airkeysNotReply: string;
  slower: string;
  slowest: string;
  /** {name} */
  codeLabel: string;
  cameraLabel: string;
  cameraStarting: string;
  cameraLooking: string;
  cameraSeen: string;
  cameraReceiving: string;
  cameraProgress: string;
  cameraDone: string;
  hintSearch: string;
  hintSteady: string;
  hintCloser: string;
  hintCheckFailed: string;
  cameraTooLarge: string;
  cameraMissing: string;
  /** {name} */
  cameraFailed: string;
}

export const DICTS: Record<LocaleCode, Dict> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  "zh-HK": zhHK,
  ja,
  ko,
  vi,
  id,
  tr,
  "es-MX": esMX,
  "pt-BR": ptBR,
  fr,
  de,
  ru,
  it,
};

export type Vars = Record<string, string | number>;

const SLOT = /\{([a-zA-Z]+)\}/g;

/** The slot names of a template, in order. */
export function slots(template: string): string[] {
  return [...template.matchAll(SLOT)].map((m) => m[1]!);
}

/** Fills every slot. A slot without a value is an error: the screen must never show a gap. */
export function format(template: string, vars: Vars = {}): string {
  return template.replace(SLOT, (_, name: string) => {
    const value = vars[name];
    if (value === undefined) throw new Error(`no value for {${name}}`);
    return String(value);
  });
}

/** The words of one locale, with the helpers that fill them. */
export interface Strings {
  code: LocaleCode;
  /** `<html lang>` */
  lang: string;
  t: Dict;
  /** A template with its slots filled. */
  text(template: string, vars?: Vars): string;
  /** The form of a plural for this count (slots not filled). */
  form(plural: Plural, n: number): string;
  /** The form for this count, filled; {n} is the count. */
  count(plural: Plural, n: number, vars?: Vars): string;
  /** "a, b and c" in this language. */
  list(items: string[]): string;
}

export function stringsFor(code: LocaleCode): Strings {
  const t = DICTS[code];
  const lang = LOCALES[code].htmlLang;
  const rules = new Intl.PluralRules(code);
  const lists = typeof Intl.ListFormat === "function" ? new Intl.ListFormat(code, { type: "conjunction" }) : null;
  const form = (plural: Plural, n: number) => plural[rules.select(n) as keyof Plural] ?? plural.other;
  return {
    code,
    lang,
    t,
    text: format,
    form,
    count: (plural, n, vars = {}) => format(form(plural, n), { n, ...vars }),
    list: (items) => (lists !== null ? lists.format(items) : items.join(", ")),
  };
}

export { DEFAULT_LOCALE, LOCALE_CODES, LOCALES, type LocaleCode };
