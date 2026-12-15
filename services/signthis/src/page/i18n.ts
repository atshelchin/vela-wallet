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

/** The headline for each call the page recognises (SPEC §5), by function name: what it does, in a few words. */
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
  /** SPEC §5 setup calls, read only in an account creation: SafeModuleSetup, SafeWebAuthnSharedSigner, SafeWebAuthnSignerFactory. */
  enableModules: string;
  configure: string;
  createSigner: string;
}

/** The label of each row of the action card (card.ts: LabelKey). */
export interface RowLabels {
  to: string;
  from: string;
  amount: string;
  token: string;
  spender: string;
  contract: string;
  function: string;
  data: string;
  alsoSends: string;
  callType: string;
  sentThrough: string;
  executedBy: string;
  owner: string;
  owners: string;
  oldOwner: string;
  newOwner: string;
  threshold: string;
  module: string;
  modules: string;
  moduleType: string;
  guard: string;
  handler: string;
  moduleGuard: string;
  keyX: string;
  keyY: string;
  verifiers: string;
  index: string;
  newCode: string;
  pointer: string;
  account: string;
  via: string;
  chain: string;
  validFrom: string;
  validUntil: string;
  maxFee: string;
  deploys: string;
  site: string;
  name: string;
  alsoSigns: string;
  text: string;
  message: string;
  implementation: string;
  factory: string;
  fallbackHandler: string;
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
  "enableModules",
  "configure",
  "createSigner",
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
  /** {rpId}: under who asked, for `get`, when the rpId is not the page's host name (SPEC §4) */
  passkeysOf: string;
  // Who asks, above the slip (CHANNELS.md §2.1). A statement: nothing to acknowledge.
  /** {origin}: postMessage from an origin that is not a site of the rpId; a plain fact, no caution */
  askerOrigin: string;
  /** {origin}: postMessage from a browser extension; a plain fact, no caution */
  askerExtension: string;
  /** {app}: a link that names an app */
  askerLink: string;
  /** a link that names no app */
  askerLinkNoApp: string;
  // What changed the page (changed.ts, SPEC §4). A statement: nothing to acknowledge, nothing blocked.
  // It never says or implies that a page without the line was not changed.
  /** that something changed the page, and the page cannot tell what else (the AirKeys screen shows it alone) */
  changedLine: string;
  /** {line}: changedLine, then that what the page found is under Details (above the slip) */
  changedLineDetails: string;
  /** the heading of the list under Details */
  changedTitle: string;
  /** under it: where the list comes from, and that what the page cannot see is not in it */
  changedNote: string;
  /** {element} {parent}: an element the page did not make, e.g. <script> in <body> */
  changedElement: string;
  /** {attribute} {element}: an attribute the page did not set, on <html> or <body> */
  changedAttribute: string;
  /** {function}: navigator.credentials.get or .create is not the browser's own */
  changedFunction: string;

  // ---- what is signed: the action card (card.ts) ----
  /** The headline: the action, in two to five words. */
  head: {
    create: string;
    text: string;
    message: string;
    /** {type}: the primary type of typed data, a signed name */
    typed: string;
    send: string;
    call: string;
    empty: string;
    createAccount: string;
    values: string;
    opaque: string;
    approveMax: string;
    /** count {n} */
    actions: Plural;
    calls: CallWords;
  };
  label: RowLabels;
  /** after an amount in a token's base units */
  unitBase: string;
  /** after an approval of the largest uint256 */
  unitMax: string;
  /** count {n}: data of a call this page cannot read */
  unreadBytes: Plural;
  /** beside the passkey name the requester suggests */
  suggested: string;
  /** the small headings of the groups after the main action */
  group: { alsoSigns: string; setup: string; then: string };
  /** count {n}: rows the card leaves out */
  more: Plural;
  unknownTarget: string;
  valuesOf: { keccak256: string; sha256: string; plain: string };
  paymaster: string;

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
  /** {said}: the requester's words that contradict what is signed; {signed}: what the page knows is signed (SPEC §4.3) */
  claimDiffers: string;
  /** on the marked words */
  claimDiffersTitle: string;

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

  // ---- one step away: Details (All values, and the request) ----
  details: string;
  /** count {n}: the values Details holds */
  valueCount: Plural;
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
  requestFacts: string;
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
  /** A token the page knows (TOKENS.md), beside its call in All values: {symbol}, {decimals}. */
  tokenFact: string;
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
  /** {items}: a list of ackDangerous / ackCreation / ackOpaque / ackUnread / ackClaimDiffers */
  ack: string;
  ackDangerous: Plural;
  ackOpaque: Plural;
  ackUnread: Plural;
  ackCreation: string;
  ackClaimDiffers: string;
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
    /** {rpId}: the extension has no host permission for its rpId (DEPLOY.md §2) */
    wrong_rp_permission: string;
    /** {rpId} {host}: on the web, a domain the host is under; its passkeys sign in the extension (DEPLOY.md §2) */
    wrong_rp_parent: string;
    /** {rpId}: in the extension, an rpId not in its list; the settings link follows */
    wrong_rp_list: string;
    mismatch: string;
    refused: string;
    not_discoverable: string;
    failed: string;
    declined: string;
    cancelled: string;
    timeout: string;
    no_webauthn: string;
    /** a web page opened for native messaging, which only the extension has (CHANNELS.md §5) */
    no_native_messaging: string;
  };
  refusal: {
    hash_of_signed_message: string;
    bad_operation: string;
    delegatecall_target: string;
    delegatecall_data: string;
    delegatecall_in_batch: string;
    no_expiry: string;
  };

  // ---- AirKeys (CHANNELS.md §3.2) ----
  airkeysTitleGet: string;
  airkeysTitleCreate: string;
  airkeysStep1: string;
  airkeysCompare: string;
  /** captions under the parts of the line to compare */
  airkeysCompareSite: string;
  airkeysCompareMark: string;
  airkeysCompareDigits: string;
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
  /** The sending speed of a code the page shows (CHANNELS §3.1). */
  speedLabel: string;
  speedSlow: string;
  speedFast: string;
  speedUltra: string;
  speedSlowHint: string;
  speedFastHint: string;
  speedUltraHint: string;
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

  // ---- with no request: the camera and paste channels (CHANNELS.md §3.3, §4; start-view.ts) ----
  /** the screen without a request, when the browser has a camera */
  noRequestScan: string;
  /** the main button there, and the title of the screen that films */
  scanRequest: string;
  /** the quiet link after it: the last resort */
  pasteRequest: string;
  scanNote: string;
  scanLooking: string;
  scanReceiving: string;
  scanProgress: string;
  scanDone: string;
  scanTooLarge: string;
  scanNotRequest: string;
  scanTimeout: string;
  pasteTitle: string;
  pasteNote: string;
  pasteRead: string;
  pasteNotRequest: string;
  pasteEmpty: string;
  // Who asks on these channels and on native messaging (CHANNELS.md §2.1): in "From {who}"
  fromCamera: string;
  fromPaste: string;
  /** {host} */
  fromNative: string;
  askerCamera: string;
  askerPaste: string;
  /** {host} */
  askerNative: string;
  /** where the answer goes: a code on the screen */
  destCode: string;
  /** {host} */
  destNative: string;
  // The answer on these channels
  answerCodeLine: string;
  answerCodeTitle: string;
  showAnswerCode: string;
  scanNext: string;
  copyAnswerLine: string;

  // ---- native messaging, in the extension (CHANNELS.md §5; settings-view.ts) ----
  native: {
    askTitle: string;
    /** {host} */
    askBody: string;
    chromeWords: string;
    allow: string;
    decline: string;
    declined: string;
    refused: string;
    /** {host} */
    waiting: string;
    withdrawn: string;
    /** {host}: how the connection ended, when not by bye or idleness (those are `ended`) */
    ended: { host_closed: string; no_host: string; forbidden: string };
  };

  // ---- the Chrome extension's rpId (DEPLOY.md §2; settings-view.ts) ----
  settings: {
    /** Small label over the rpId: "the passkeys of" */
    eyebrow: string;
    /** After the rpId when the person has not chosen one. */
    isDefault: string;
    /** In place of the rpId when none can be read. */
    none: string;
    /** One sentence on Vela Wallet's domains, the default list. */
    vela: string;
    /** Under the list when it holds several: a request that names none uses the first. */
    firstNote: string;
    /** The rule: a domain you control; another domain, other keys. */
    advice: string;
    allowed: string;
    notAllowed: string;
    /** {rpId} */
    allow: string;
    /** {rpId}: what Chrome's prompt will say, and what it is used for. */
    chromeWords: string;
    askTitle: string;
    askBody: string;
    /** The label of the field that adds a domain. */
    changeLabel: string;
    change: string;
    /** {to} */
    addTo: string;
    /** The button on a row of the list. */
    remove: string;
    /** {rpId}: what removing it means */
    removeConfirm: string;
    /** {rpId} */
    removeIt: string;
    cancel: string;
    /** {rpId} */
    same: string;
    refused: string;
    failed: string;
    extension: string;
    version: string;
    /** The link to the settings after a wrong_rp answer. */
    open: string;
    problems: {
      empty: string;
      not_a_host: string;
      single_label: string;
      ip_address: string;
      too_long: string;
    };
  };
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
