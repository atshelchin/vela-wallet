/* tslint:disable */
/* eslint-disable */
/**
 * A `count` as it arrives from JS.
 *
 * `serde_json::Value` cannot hold `Infinity` or `NaN` — JSON has no syntax for
 * them, so `serde_wasm_bindgen` turns both into `null`. That silently rendered
 * `{{count}}` as the empty string where i18next renders `\"Infinity\"`. The
 * committed corpus never caught it, because it encodes those values with a
 * `{\"__t\":\"infinity\"}` tag and so never exercises the raw-number path a real
 * caller takes. `scripts/verify-i18n-parity.mjs`\'s fuzz pass did.
 *
 * Untagged, with `f64` FIRST: a JS number deserialises straight into `f64`,
 * non-finite values included, before the `Value` arm can flatten it.
 */
export type CountValue = number | string | Value;

/**
 * An interpolation variable as it arrives from JS.
 *
 * Same defect as `CountValue`, same device — and it took a second sighting to
 * notice the fix had been applied to `count` alone. Every OTHER variable still
 * went through `serde_json::Value`, so `t(\'time.minutesShort\', { n: NaN })`
 * rendered `\"分前\"` where i18next renders `\"NaN分前\"`. That one is reachable in
 * production: `src/services/activity.ts:116` passes `{ n: Math.round(diff / 60) }`.
 *
 * The corpus cannot catch this class at all — it encodes non-finite values as
 * `{\"__t\":\"nan\"}` and decodes the tag back on the Rust side, so a vector never
 * crosses the raw-number boundary a live caller crosses (spec 005 FR-024).
 */
export type VarValue = number | Value;

/**
 * Flattened `IdenticonParams` — the same shape `getIdenticonsParams` returns in
 * the JS library, so migrating call sites stay recognisable.
 */
export interface IdenticonParams {
    main: string;
    background: string;
    accent: string;
    top: string;
    sides: string;
    face: string;
    bottom: string;
}

/**
 * Per-call translation options, shaped so a TS caller writes the i18next object
 * literal verbatim — `{ count: 3, name: \'Alice\' }`. The reserved names are typed;
 * everything else falls into `vars` through `#[serde(flatten)]`.
 */
export interface TOptions extends Map<string, VarValue> {
    /**
     * Untyped: i18next accepts a number, a string (which silently DISABLES plural
     * handling), `null`, an object, or a BigInt (which makes it throw). Typing
     * this as `f64` would reject inputs the oracle accepts.
     *
     * Double `Option` because `Option<Value>` collapses an explicit JSON `null`
     * into `None`, which would make `count: null` indistinguishable from an absent
     * count — and upstream those differ: `null` still pluralises (`Number(null)`
     * is 0), while absent does not.
     */
    count?: CountValue | undefined | undefined;
    /**
     * Untyped for the same reason — a numeric context is coerced, not rejected.
     */
    context?: Value | undefined;
    /**
     * Untyped because i18next accepts a string, a number, a boolean, an object
     * or an array here, and the last two are non-strings this engine rejects
     * rather than approximates.
     */
    defaultValue?: Value | undefined;
    /**
     * Per-call language override. **Not** `changeLanguage`: `zh_TW` resolves to
     * `zh` there and falls through to English here.
     */
    lng?: string | undefined;
    ordinal?: boolean;
    /**
     * Per-call namespace override. Anything but `translation` misses.
     */
    ns?: string | undefined;
    /**
     * `keySeparator: false` — look the key up as ONE literal property.
     */
    keySeparator?: Value | undefined;
    /**
     * `nsSeparator: false` — a `:` in the key is not a namespace separator.
     */
    nsSeparator?: Value | undefined;
    /**
     * When present and an object, `replace` REPLACES the options as the
     * interpolation source (`i18next.js:1180`) — a top-level `v` is shadowed
     * rather than merged.
     */
    replace?: ReplaceArg | undefined;
    /**
     * Options i18next answers with a NON-string. A Rust `t()` is string-typed by
     * construction, so these are typed errors, not silent coercions.
     */
    returnObjects?: boolean | undefined;
    returnDetails?: boolean | undefined;
    joinArrays?: Value | undefined;
}

/**
 * The resolve state after a language change.
 */
export interface LanguageState {
    language: string;
    resolvedLanguage: string | undefined;
    languages: string[];
}

/**
 * `replace`, which when it is an object REPLACES the options as the
 * interpolation source (`i18next.js:1180`). Typed as a map of [`VarValue`] so a
 * non-finite value survives that route too — the 005 adapter deliberately routes
 * through `replace` when normalising an own-but-undefined `count`.
 */
export type ReplaceArg = Map<string, VarValue> | Value;

export interface AbiValue {
    kind: string;
    name: string;
    value: string;
    children: AbiValue[];
}

export interface CoreErrorJs {
    code: string;
    message: string;
}

export interface P256PublicKey {
    /**
     * 0x-hex, 32 bytes.
     */
    x: string;
    /**
     * 0x-hex, 32 bytes.
     */
    y: string;
}

export interface SafeAddressInfo {
    address: string;
    /**
     * 0x-hex, 32 bytes.
     */
    salt_nonce: string;
    /**
     * 0x-hex.
     */
    setup_data: string;
    /**
     * 0x-hex, 32 bytes.
     */
    init_code_hash: string;
}


/**
 * r" The activity feed: dedupe, batch folding, tombstones, celebrations.
 */
export class ActivityFeedCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Never-unlimited approval guard and allowance editor.
 */
export class ApprovalGuardCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Balance aggregation & display policy (per active account).
 */
export class BalanceDashboardCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Payroll batch import: table interpretation, fiat conversion, caps.
 */
export class BatchImportCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Clear-signing resolution pipeline and message risk verdicts.
 */
export class ClearSigningCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Creating a wallet: register → prove signing → derive → sync → save.
 */
export class CreateWalletCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Per-origin grants + browser consent.
 */
export class DappPermissionsCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" dApp connection lifecycle: pairing, fingerprint confirmation,
 * r" reconnect policy and the timer discipline behind it.
 */
export class DappSessionCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The display currency: atomic code+rate pair, first-launch region seed,
 * r" user-choice-wins.
 */
export class DisplayCurrencyCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Safari extension account snapshot + Universal Link TTL.
 */
export class ExtCacheCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Fee quoting + reserve math (spec 017 wave A): tier pricing, in-band
 * r" quotes, sign-what-was-displayed guards.
 */
export class FeePolicyCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The speed control of one send surface (spec 069): the tier in force,
 * r" the free upgrade, the one-speed statement and each tier's gas bid.
 */
export class FeeSpeedCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The default transaction speed (spec 068): the stored tier a send
 * r" starts at, the factory `standard` when nothing was chosen.
 */
export class FeeTierPrefCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * A translation engine.
 */
export class I18n {
    free(): void;
    [Symbol.dispose](): void;
    changeLanguage(lng: string): LanguageState;
    dir(): string;
    exists(key: string, opts?: any | null): boolean;
    language(): string;
    /**
     * Make `lang`'s catalog active — the on-demand load.
     */
    loadCatalog(lang: string, json: Uint8Array): void;
    /**
     * Build from the `en` fallback catalog, supplied as the bytes of
     * `/i18n/en.json`.
     */
    constructor(fallback_json: Uint8Array);
    /**
     * Build an engine pinned to the LEGACY plural rule — i18next's `dummyRule`,
     * which is what a host without `Intl.PluralRules` silently falls back to.
     * Exposed so the conformance corpus can replay MODE B here too; production
     * code should never call it.
     */
    static newWithLegacyPlurals(fallback_json: Uint8Array): I18n;
    /**
     * Release `lang` if it is the active catalog. `en` is never releasable.
     */
    releaseCatalog(lang: string): boolean;
    residentBytes(): number;
    residentLocales(): string[];
    /**
     * Resolve `key`. Returns the key itself when nothing matches.
     */
    t(key: string, opts?: any | null): string;
    /**
     * First key that resolves wins; all-missing returns the **last** key.
     */
    tFirst(keys: string[], opts?: any | null): string;
}

/**
 * r" Signing in with an existing passkey, including on-device recovery.
 */
export class LoginCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Manual custom-token management.
 */
export class ManageTokensCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Network & endpoint configuration: add-network wizard, overrides,
 * r" service endpoints, provider keys.
 */
export class NetworkAdminCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Payment requests: the acknowledge gate, the EIP-681/pay-link builder,
 * r" and the strict `/pay` validator.
 */
export class PaymentRequestCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Deposit detection on the Receive screen: phased polling, baseline
 * r" diff, false-positive guards.
 */
export class ReceiveWatchCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" RPC/bundler endpoint pool decisions: scoring, cooldowns, bans.
 */
export class RpcPoolCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The whole Send flow: three modes, the step machine, EIP-681 locked
 * r" requests, Max/fiat math, the treasury pre-check and the sign→submit
 * r" lifecycle behind a single-flight re-entry lock.
 */
export class SendCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The wallet session truth source: accounts, active index, boot restore.
 */
export class SessionCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The dApp signing approval lifecycle.
 */
export class SignRequestCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" The token trust model: transfer allowlists, auto-add admission,
 * r" asymmetric simulation trust.
 */
export class TokenTrustCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

/**
 * r" Post-submit transaction lifecycle / reconciliation.
 */
export class TxTrackerCore {
    free(): void;
    [Symbol.dispose](): void;
    dispatch(event_json: string): string;
    constructor();
    resolve_effect(effect_id: bigint, result_json: string): string;
    /**
     * Opt in to lighter answers: from the next one on, each carries
     * `view_version`, and `view` only when it differs from the last
     * view this object sent (no `view`: keep the one you hold).
     * `include_volatile`: also send the machine's volatile fields
     * apart, in `volatile`, when they move.
     */
    skip_unchanged_views(include_volatile: boolean): void;
    view(): string;
}

export function abiEncodeAddress(address_hex: string): Uint8Array;

export function abiEncodeBytes32(data: Uint8Array): Uint8Array;

export function abiEncodeUint256(value_hex: string): Uint8Array;

/**
 * Spec 114 (C3): the stored account once its migration to keys of `rp_id`
 * confirmed on Ethereum — `resulting_json` the plan's `resulting` set,
 * `added_json` the `AccountKey[]` made for it (the first signs from now on).
 * The founding set keeps its rpId. `undefined` for a record this build
 * cannot read.
 */
export function accountAfterMigration(account_json: string, resulting_json: string, added_json: string, rp_id: string): string | undefined;

/**
 * Spec 114 (C2, C3): Ethereum's record (`AccountRecord`) with what this
 * device knows — both sets' rpIds, and the stored founding set when the
 * record could not read one and it makes the address. What a key change
 * and a network plan are built from.
 */
export function accountAnnotateRecord(account_json: string, record_json: string): string | undefined;

/**
 * Spec 112: what a stored account says about its keys — `{threshold,
 * signs_plainly, founding, current, deployment_block}`
 * (`AccountKeysState`). `undefined` for a record this build cannot read.
 */
export function accountKeysState(account_json: string): string | undefined;

/**
 * **An account's record, read from Ethereum** (spec 112 K3, `vela_core::
 * safe_config::record_step`): the next reads on chain 1 through the RPC
 * pool (`eth_getCode`; together `getOwners()`, `getThreshold()`, three
 * `getStorageAt` slots, `getModulesPaginated`, key 0's `getConfiguration`;
 * each further owner's `getConfiguration()`; with `deployment_block`, an
 * `eth_getLogs` of `SafeSetup` at that one block — `{type: "get_logs",
 * address, topics, from_block, to_block}`, its answer's `body` the logs
 * array as JSON text), or the verdict: `{type: "done", outcome}` with
 * `outcome` one of `{type: "record", record: AccountRecord}`,
 * `{type: "not_deployed"}`, `{type: "unreadable"}`, `{type: "refused",
 * reason: "not_a_safe"|"not_vela_setup"|"founding_mismatch"}`.
 * `answers_json` is the transcript (`LookupAnswer[]`; a node's JSON-RPC
 * error is `outcome: "not_found"`, no answer `"failed"`).
 */
export function accountRecordStep(address: string, deployment_block: number | null | undefined, answers_json: string): string;

/**
 * Spec 114 (C2): the rpId a request to `signers_json` (an `OwnerSet`, from
 * `accountSigners`) names for the stored account — its own, or the
 * founding keys' on a network not updated since a migration.
 */
export function accountRpIdOfSigners(account_json: string, signers_json: string): string | undefined;

/**
 * Spec 112 (K6, K9): the `OwnerSet` that checks a signature by the stored
 * account on a network read as `reading_json` (`NetworkReading`, from
 * `networkOwnersStep`) — that network's owners resolved to the account's
 * keys, or the founding set where it is not deployed. `undefined` when that
 * cannot be said.
 */
export function accountSigners(account_json: string, reading_json: string): string | undefined;

/**
 * Spec 111: the stored account with its activation cached — `activated: true`
 * when `activation` is `active`, unchanged otherwise. `undefined` for a
 * record this build cannot read.
 */
export function accountWithActivation(account_json: string, activation: string): string | undefined;

/**
 * Spec 112 (B12): the stored account with the credential id of a key added
 * on another device, learned from its first signature here.
 */
export function accountWithCredential(account_json: string, public_key_hex: string, credential_id: string): string | undefined;

/**
 * Spec 112: the stored account once a key change confirmed on Ethereum —
 * `resulting_json` the plan's `resulting` set, `added_json` the
 * `AccountKey` it added (empty: none).
 */
export function accountWithCurrent(account_json: string, resulting_json: string, added_json?: string | null): string | undefined;

/**
 * Spec 112: the stored account with the Ethereum block it was deployed in.
 */
export function accountWithDeploymentBlock(account_json: string, block: number): string | undefined;

/**
 * §37: the stored account with `identity` (`confirmed` | `unconfirmed` |
 * `refuted`) — what a confirm step found — and nothing else changed.
 */
export function accountWithIdentity(account_json: string, identity: string): string | undefined;

/**
 * Spec 112 (K3): the stored account as Ethereum's record (`AccountRecord`)
 * has it — founding set, current set, and the current keys it lacked.
 * `undefined` for a record this build cannot read or another address.
 */
export function accountWithRecord(account_json: string, record_json: string): string | undefined;

/**
 * The home card while the wallet is not active on Ethereum, or while its
 * own Save is on its way (`{address, chain_id, coins, enabled, confirming,
 * lapsed}`), `undefined` when there is none. `reading_json` is
 * `activationFromAnswers`' answer; `fee_view_json` is the activation
 * quote's `FeeView`, absent before one.
 */
export function activateCard(reading_json: string, address: string, fee_view_json?: string | null): string | undefined;

/**
 * The activation's one call: `{chain_id: 1, to, value_wei: "0", data: "0x"}`.
 */
export function activationCall(address: string): string;

/**
 * The activation from the shell's answer to the `eth_getCode(address)` read
 * on chain 1, as the node gave it — a `ChainAnswer` as JSON (`{"type":"ok",
 * "result"}` | `{"type":"error","message"}` | `{"type":"unreachable"}`):
 * `"active"` | `"not_active"` | `"unknown"`. The core's rule
 * (`activation::activation_from_answer`): a node's error, a non-hex result or
 * an answer that does not parse is `unknown`, never `not_active` or `active`.
 */
export function activationFromAnswer(answer_json: string): string;

/**
 * THE activation rule (`activation::activation_from_answers`): every
 * endpoint's answer to the `eth_getCode(address)` read on chain 1 with its
 * host, and the wallet's own deploying operation read back through its own
 * RPC pool — `{address, answers: [{host, answer: ChainAnswer}],
 * own_node_only, deployments?: [{user_op_hash, logs, code: ChainAnswer,
 * transaction, submitted_at_ms?}], now_ms?}` as JSON — answered
 * `{activation, basis, deployment_lapsed}`. Active needs two independent
 * providers (the same provider twice counts once), the deploying
 * operation's `UserOperationEvent` (success = 1) and `AccountDeployed` with
 * the SafeProxy's code (`own_deployment`), or the person's own node alone
 * by their choice; code against no code is `unknown` (`basis:
 * "disagreed"`), never a pick. The wallet's own deploying operation the pool
 * shows no transaction for yet, submitted less than ten minutes ago, is
 * `unknown` (`basis: "deployment_pending"`), never `not_active`. A bundler's
 * receipt is not an input: it is the relay's word, and a `receipts` member
 * is ignored.
 */
export function activationFromAnswers(answers_json: string): string;

/**
 * The activation from an `eth_getCode(address)` answer on chain 1
 * (`undefined` when no RPC answered): `"active"` | `"not_active"` |
 * `"unknown"`. An `active` one is cached on the account record.
 */
export function activationFromCode(code?: string | null): string;

/**
 * A refused submit as a screen draws it (`{refusal, reason_key,
 * way_forward_key, retry}`), `undefined` when allowed. `basis` as
 * [`activation_submit_gate`]'s.
 */
export function activationGateView(chain_id: number, activation: string, basis?: string | null): string | undefined;

/**
 * THE gate (spec 111 B8): `{"type":"allowed"}` |
 * `{"type":"refused","refusal":"not_active"|"unknown"|"deployment_pending"}`
 * for a user operation on `chainId` from a wallet whose activation is
 * `activation`. `basis`: the reading's (`activationFromAnswers`), when held —
 * `deployment_pending` says the wallet's own Save is on its way.
 */
export function activationSubmitGate(chain_id: number, activation: string, basis?: string | null): string;

/**
 * What an entered address reads as — `"valid"`, `"malformed"` or
 * `"checksum"` (mixed case that is not its EIP-55 checksum). The one rule
 * every field that takes an address refuses by (send-2, set-4).
 */
export function addressEntry(address: string): string;

/**
 * Where the caret belongs in `clean`, having been at `caret` in `raw`
 * (UTF-16 units, as `selectionStart` counts).
 */
export function amountTextCaret(raw: string, clean: string, caret: number): number;

/**
 * An amount field's text as the core reads it, or `undefined` for a paste
 * with no reading as one figure (spec 073; `l10n::amount_text`).
 */
export function amountTextClean(raw: string, number: string, previous?: string | null, pasted?: boolean | null): string | undefined;

/**
 * Spec 112 (B18): does `assertion_json` (`{credential_id,
 * signature_der_hex, authenticator_data_hex, client_data_json_hex}`) verify
 * under `public_key_hex`, as Safe's verifier would accept it? The proof a
 * new key gives on the Keys screen, as at creation.
 */
export function assertionSignedBy(assertion_json: string, public_key_hex: string): boolean;

/**
 * R22 (review 1-5): a site's signature digest (before the `SafeMessage`
 * wrap) — `original_hash` back only when it is exactly the digest the sheet
 * read for `account` (`SignAndSubmit.review`); anything else is refused.
 */
export function attestDappMessageHash(original_hash: Uint8Array, account: string, review_json: string): Uint8Array;

/**
 * R22 (review 1-5): the SafeOp hash for a site's transaction or
 * `wallet_sendCalls` batch — only when the operation is exactly the request
 * the person confirmed (`SignAndSubmit.review`, as JSON): its sender, chain
 * and every call, then at most one fee leg to the quoted recipient. Anything
 * else is refused and nothing is signed.
 */
export function attestDappSafeOpHash(op_json: string, review_json: string, chain_id: bigint): Uint8Array;

/**
 * The SafeOp hash for a send — only when the operation is exactly the
 * review the person confirmed (`SubmitUserOp.review`, as JSON): its sender,
 * chain and every call, decoded back out of its calldata. Anything else is
 * refused and nothing is signed.
 */
export function attestReviewedSafeOpHash(op_json: string, review_json: string, chain_id: bigint): Uint8Array;

/**
 * The Safe message hash a passkey signs for EIP-1271 (`SafeMessage(bytes)`
 * under the Safe's own domain) — the core's reading, for comparison.
 */
export function attestSafeMessageHash(original_hash: Uint8Array, chain_id: bigint, safe_address: string): Uint8Array;

/**
 * The SafeOp hash of `op_json`, on `chain_id` — after checking that its
 * calldata is exactly what `calls_json` describes (pass `""` to skip the
 * calldata check and attest the hash alone).
 */
export function attestSafeOpHash(op_json: string, calls_json: string, chain_id: bigint): Uint8Array;

/**
 * How long one chain's balance read may take before the round gives up on
 * it and counts that chain failed, ms (spec 092) —
 * `balance_dashboard::CHAIN_READ_DEADLINE_MS`.
 */
export function balanceChainReadDeadlineMs(): number;

/**
 * Which balances one chain's read covers, in order —
 * `balance_dashboard::read_plan` (RE9): the native coin, the chain's
 * built-in stablecoins (spec 111 B4), the person's own tokens, each contract
 * once. `custom_json` is the person's tokens on this chain (`[{contract,
 * symbol, name?, decimals}]`); `""` is an empty list. Answers a JSON array
 * of `ReadSlot` (`{kind, contract, symbol, name, known_decimals,
 * price_feed}`).
 */
export function balanceReadPlan(chain_id: number, custom_json: string): string;

/**
 * A built-in network's name as the wallet writes it
 * (`network_admin::builtin_display_name`), or `undefined` for a chain Vela
 * does not ship.
 */
export function builtinNetworkDisplayName(chain_id: number): string | undefined;

/**
 * Every network Vela ships, by chain id, in list order
 * (`network_admin::BUILTIN_CHAINS`).
 */
export function builtinNetworkIds(): Uint32Array;

/**
 * The core's built-in public RPCs of a network, in order — the RPC pool's
 * `builtin` tier, below the curated `public` one (`app::chain_rpcs`, spec
 * 111 B3: the chain index the shells fetched for this tier is gone). Empty
 * for a network Vela does not ship.
 */
export function builtinRpcUrls(chain_id: number): string[];

/**
 * Issue 212: may the relay's gas quote for one tier be held?
 */
export function bundlerQuoteCacheable(max_fee_per_gas: string): boolean;

export function canonicalizeSignature(sig: string): string;

/**
 * Spec 111 B18 — where a key ceremony runs
 * (`signing_venue::ceremony_route_for`) for a flow whose person chose
 * `channel` (`'web'` | `'extension'`: SignThis's extension, by its line on
 * the first card), for keys of `rp_id` (`undefined`: a new key's,
 * `signthis.getvela.app`; a legacy `getvela.app` key's ceremony runs in the
 * extension, spec 114 C4). A `SigningRoute`.
 */
export function ceremonyRoute(shell_rp_id: string, endpoints_raw: string | null | undefined, channel: string, rp_id?: string | null): string;

/**
 * A network's bundled logo, `logos/chains/eip155-{chainId}.png`
 * (bundle-relative), or `undefined` for a network with none shipped.
 */
export function chainLogoAsset(chain_id: number): string | undefined;

/**
 * A NETWORK drawn as itself, a `MarkView` (`remote_mark::chain_mark`): its
 * own logo, never a badge.
 */
export function chainMark(chain_id: number, native_symbol: string): any;

export function checksumAddress(address_hex: string): string;

/**
 * The relay's sentence as the core reads it — `user_op::classify_relay_rejection`
 * — as the `RelayRejection` JSON a submit verdict carries
 * (`"relayer_unavailable"`, `"nonce_used"`, `{"other": …}`, …). The one
 * classifier: no shell keeps its own reading of the relay's words.
 */
export function classifyRelayRejection(message: string): string;

export function computeSafeAddress(x: Uint8Array, y: Uint8Array): SafeAddressInfo;

/**
 * Multi-device Safe: `keys_xy` is a concatenation of 64-byte x‖y blocks,
 * one per key — raw coordinates only, same byte convention as the
 * single-key `computeSafeAddress`. NOT hex strings: a bare-hex form would be
 * ambiguous for keys whose x starts with byte 0x04 (the SEC1-tag strip in
 * `parsePublicKey`). Key 0 drives the shared signer; later keys become
 * factory signer owners, their proxies deployed inside the setup MultiSend.
 */
export function computeSafeAddressMulti(keys_xy: Uint8Array): SafeAddressInfo;

export function computeSelector(sig: string): string;

export function computeSplitterAddress(treasury_hex: string): string;

export function computeWebauthnSignerAddress(x: Uint8Array, y: Uint8Array): string;

/**
 * R22: the accessible equivalent's window — a second activation within it confirms.
 */
export function confirmAgainWindowMs(): number;

/**
 * r12 S4: the confirm's fee row (`fee_policy::confirm_fee_row_json`):
 * `{quoted}` → `{label_key, amount_prefix}`.
 */
export function confirmFeeRow(args_json: string): string;

export function create2Address(deployer_hex: string, salt: Uint8Array, init_code_hash: Uint8Array): string;

/**
 * How many fraction digits a fiat figure in `code` carries
 * (`l10n::currency_fraction_digits`): none for the yen, the won, the rupiah
 * and the other zero-decimal currencies, three for the dinars, two
 * otherwise. ONE table for all four shells — the web drew "¥194,911.60".
 */
export function currencyFractionDigits(code: string): number;

/**
 * An exact token figure cut to the precision a person reads
 * (`l10n::cut_token_amount`): the token ladder, never rounded up, dust kept
 * at its first significant digit. Dot-decimal in, dot-decimal out; text
 * that is not a figure comes back unchanged.
 */
export function cutTokenAmount(plain: string): string;

/**
 * EIP-3085 `wallet_addEthereumChain` (spec 100): the page's ask as Vela reads
 * it, as JSON — `{"ok": DappChainAsk}` or `{"error": "<the -32602 words>"}`.
 * `debug_mode` is Settings' debug mode: which http RPC URLs a page may give.
 */
export function dappAddChainAsk(params_json: string, debug_mode: boolean): string;

/**
 * How a page's add-network request is answered for `outcome_json` (a
 * `DappAddOutcome`), as JSON: `null` for `added`, else
 * `{"code": …, "message": …}` — the table the in-app browsers answer from
 * (spec 100). Unreadable input reads as a decline.
 */
export function dappAddOutcomeError(outcome_json: string, chain_id: number): string;

/**
 * What the address bar's mark says about the connection to a page at
 * `origin` (`dapp_permissions::origin_lock`): `secure` — https, the only
 * padlock; `local` — http on this device or the person's own network;
 * `insecure` — public http, the warning.
 */
export function dappOriginLock(origin: string): string;

/**
 * How long to wait for the receipt when the submit answered `elapsed_ms`
 * after the approve tap: what is left of the 120 s answer window, never less
 * than 10 s — `sign_request::dapp_receipt_wait_ms` (RA12).
 */
export function dappReceiptWaitMs(elapsed_ms: number): number;

/**
 * The calls a dApp transaction request sends — `{to, value, data}[]` as
 * JSON, value in DECIMAL wei — read by the core's one rule
 * (`tx_request::calls_of`, spec 096 F1); `undefined` when any call is
 * unreadable, has no recipient, or there are none.
 */
export function dappRequestCalls(method: string, params_json: string): string | undefined;

/**
 * A dApp record's stored request as Technical details shows it (spec 093):
 * typed data pretty-printed, a message as its text (or its hex), call data
 * pretty-printed — `dapp_activity::request_display`. `content` is the
 * detail's `content` word (`"call_data"`, `"typed_data"`, `"message"`);
 * `stored_request` the params' JSON text as the record kept it. `undefined`
 * when the record kept nothing, or for a content word this build does not
 * know.
 */
export function dappRequestDisplay(content: string, stored_request: string): string | undefined;

/**
 * EIP-5792 `wallet_getCallsStatus`'s answer for batch `id` on `chain_id`,
 * from the bundler's `eth_getUserOperationReceipt` result JSON (`undefined`
 * or `null`: not landed) and, with no receipt, the relay's
 * `pimlico_getUserOperationStatus` result JSON (spec 096 F3: its refusal is
 * 400) — `dapp_rpc::calls_status`, as JSON.
 */
export function dappRpcCallsStatus(id: string, chain_id: number, receipt_json?: string | null, relay_status_json?: string | null): string;

/**
 * EIP-5792 `wallet_getCallsStatus` (spec 094): the batch id `params_json`
 * asks about, lower-cased — `undefined` when it is not one 32-byte hash.
 */
export function dappRpcCallsStatusId(params_json: string): string | undefined;

/**
 * EIP-5792 `wallet_getCapabilities` — `dapp_rpc::capabilities` over the
 * request's params, the site's granted addresses and the wallet's chains (all
 * JSON). Answers `{"result":…}` or `{"error":{"code","message"}}`.
 */
export function dappRpcCapabilities(params_json: string, granted_json: string, chains_json: string): string;

/**
 * The core's route for `method`, as JSON (`{"type":"read","bundler":true}`).
 */
export function dappRpcClassify(method: string): string;

export function decodeCalldata(sig: string, calldata: Uint8Array): AbiValue;

/**
 * Spec 112 (B13): the Ethereum block the account was deployed in, found by
 * bisecting `eth_getCode` — the next read (`{type: "ask", requests}`, one
 * `block_number` or `get_code_at`) or `{type: "done", block?}` (absent: not
 * found — a read refused or unanswered).
 */
export function deploymentBlockStep(address: string, answers_json: string): string;

export function derSignatureToRawLowS(der: Uint8Array): Uint8Array;

/**
 * A display currency's rate (US$1 in `code`) from its own feed's raw
 * `latestRoundData()` answer; USD is 1. `undefined`: no feed, or a stale
 * round.
 */
export function displayRateFromRoundData(code: string, result_hex: string, now: number): number | undefined;

/**
 * How a request still pending when the request window goes away is settled,
 * as JSON (`{"code":4900,"reason":"browser_closed"}`) — spec 070 T063.
 *
 * 4900, never 4001: a dApp treats an explicit "user rejected" as safe to
 * retry, which double-spends a request that may already have landed. The
 * window asks rather than restating it.
 */
export function dpermSettleOnClose(): string;

/**
 * Spec 112: the gas-estimation dummy for m signatures — `input_json`
 * `{signers: OwnerSet, rpId, clientDataFields, forOperation}`; `0x` hex.
 */
export function dummySignature(input_json: string): string;

export function encodeSplitterDeployCall(treasury_hex: string): Uint8Array;

export function encodeType(typed_data_json: string): string;

/**
 * EIP-137 namehash, `0x`-prefixed lower-case hex.
 */
export function ensNamehash(name: string): string;

/**
 * The reverse node of `address`; rejects with `{ code, message }` when it
 * is not one.
 */
export function ensReverseNode(address: string): string;

export function extractAttestationPublicKey(attestation_object: Uint8Array): P256PublicKey;

/**
 * What a failed `eth_estimateUserOperationGas` tells the fee machine
 * (r11-8): `refused` or `simulation_failed`. `errorJson`: the relay's
 * JSON-RPC `error` member (or the whole body), `undefined` when nothing
 * answered. See `vela_core::app::fee_policy::estimate_gas_outcome`.
 */
export function feeEstimateGasOutcome(error_json?: string | null): string;

/**
 * The corpus key of the reason line under a failed fee, or `undefined` for
 * none (spec 082 RJ13) — the one choice every shell used to make itself.
 * `explore.chainDown` takes `{{chain}}`. `failure` as for
 * [`fee_requote_delay_ms`].
 */
export function feeFailureReasonKey(failure: string): string | undefined;

/**
 * r21-2 (§36): a fee as the screen shows it — `units` (a decimal string) of
 * a `decimals` coin at most `shown` places, rounded UP, so the figure is
 * never below the charge; plain digits with a `.` mark (localise it as any
 * figure). `undefined` when `units` is not a count or `decimals` > 36.
 */
export function feeFigure(units: string, decimals: number, shown: number): string | undefined;

/**
 * The bound on one whole fee quote, ms — `fee_policy::QUOTE_DEADLINE_MS`
 * (spec 094 S9). The web shell bounds the deployment read it makes before a
 * quote by the same figure.
 */
export function feeQuoteDeadlineMs(): number;

/**
 * The wait in ms before automatic fee re-quote `attempt` (1-based) after
 * `failure` (see [`fee_failure_of`]), or `undefined` when no retry can fix
 * it (spec 079 FR-008) — the signing sheet re-asks on the same
 * schedule as every other client: 3 s, 6 s, then every 8 s (spec 082 RJ12).
 */
export function feeRequoteDelayMs(failure: string, attempt: number): number | undefined;

/**
 * The bound on each automatic fee re-quote, in ms (spec 082 RJ12).
 */
export function feeRequoteTimeoutMs(): number;

export function feeSignalsCacheTtlMs(): number;

/**
 * The symbol a fiat figure is written with (`l10n::fiat_symbol`): ONE table
 * for all four shells. `$` alone is the US dollar's; `¥` alone is the yuan
 * in Chinese and the yen in every other language, the other one carrying
 * its country (`JP¥` / `CN¥`); a currency with no glyph of its own is its
 * code. `language` is the app's language tag.
 */
export function fiatSymbol(code: string, language: string): string;

/**
 * The core's compact relative time — `"now"`, `"2m"`, `"3h"`, a short
 * weekday under a week, else the date — spelt with the words the caller
 * holds (`I18n::format_relative_time`'s rule, `format_relative_time_with`).
 *
 * For the web client, which carries no catalog: `now` / `minutes` /
 * `hours` are `time.now`, `time.minutesShort` and `time.hoursShort` as the
 * prerendered messages hold them (`{{n}}` in place); `language` the page's
 * locale, which names the weekday. `ts_seconds` is the moment in WHOLE
 * SECONDS (`Math.floor(atMs / 1000)` — milliseconds there read as the
 * future, which is "now"); `now_ms` the clock; `utc_offset_minutes` what to
 * add to UTC for local time (`-new Date(atMs).getTimezoneOffset()`);
 * `date_format` the person's preset as stored (`resolvedFormatKeys().date`),
 * `auto` already resolved.
 */
export function formatRelativeTime(ts_seconds: number, now_ms: number, utc_offset_minutes: number, date_format: string, language: string, now: string, minutes: string, hours: string): string;

/**
 * A signed balance change from signed base units, or `undefined` for zero
 * or unreadable text: the token ladder, dust written exactly (never `−0`),
 * U+2212 / `+` (spec 082 RJ15). `preset` is the number preset's wire name;
 * anything else is `comma_dot`.
 */
export function formatSignedTokenAmount(delta_base_units: string, decimals: number, preset: string): string | undefined;

export function fromBase64Url(s: string): Uint8Array;

export function fromHex(s: string): Uint8Array;

export function functionSelector(signature: string): Uint8Array;

/**
 * Issue 212: may this gas-signal read be held? Decimal wei in; see
 * `fee_policy::gas_signals_cacheable`.
 */
export function gasSignalsCacheable(eth_gas_price: string | null | undefined, block_answered: boolean, want_tip: boolean, priority_fee?: string | null): boolean;

/**
 * The hand-off card's compact fee + speed row (spec 102, D4) as a
 * `HandoffFee` JSON, or `undefined` for no row. The web's screens keep their
 * own fee row above the hand-off card (D-18), so this is for the gallery's
 * boards, which draw the apps' card. See `vela_core::app::sign_confirm::handoff_fee`.
 */
export function handoffFeeRow(fee_json?: string | null, speed_json?: string | null): string | undefined;

export function hashTypedData(typed_data_json: string): Uint8Array;

/**
 * R22: how long a "… anyway" or danger confirm is held, in ms.
 */
export function holdToConfirmMs(): number;

/**
 * What a shipped locale calls itself (`English`, `简体中文`) — a language
 * picker's row; an unknown tag answers with the tag.
 */
export function i18nEndonym(tag: string): string;

/**
 * Interpolate a template in isolation, without a key lookup.
 */
export function i18nInterpolate(template: string, opts?: TOptions | null): string;

export function i18nPluralSuffix(locale: string, count: number): string;

export function i18nPluralSuffixLegacy(count: number): string;

export function i18nPluralSuffixes(locale: string): string[];

export function i18nPluralSuffixesLegacy(): string[];

/**
 * Spec 111 B12: the shipped locale (`en` or `zh`) for any language tag —
 * a browser's, a stored choice, a `lang=` parameter. Any Chinese tag,
 * Traditional included (`zh-TW`, `zh-HK`, `zh-Hant`), is `zh`; everything
 * else is `en`. A stored choice that needs rewriting is one where
 * `i18nResolveLocale(stored) !== stored` (`prefsMigrations` does it).
 */
export function i18nResolveLocale(tag: string): string;

/**
 * The shipped locales, in picker order: `["en", "zh"]` (spec 111 D7).
 */
export function i18nSupportedLanguages(): string[];

/**
 * What "follow the browser" resolves to: the first of the preferred
 * languages (`navigator.languages`, most preferred first) a shipped locale
 * serves, else `en` — the same rule the phones apply (spec 095, B12).
 */
export function i18nSystemLanguage(preferred: string[]): string;

export function i18nTextDirection(lng: string): string;

/**
 * Stock output as a `data:image/svg+xml;base64,…` URI.
 */
export function identiconDataUri(seed: string): string;

export function identiconMakeHash(seed: string): string;

/**
 * Case- and length-normalises a seed. Every platform must call this rather than
 * lowercasing locally — that is how the platforms drift apart.
 */
export function identiconNormalizeSeed(seed: string): string;

export function identiconParams(seed: string): IdenticonParams;

/**
 * The library's stock hexagonal output.
 */
export function identiconSvg(seed: string): string;

/**
 * **The wallet's identicon.** Circular variant, no SVG ids — several instances can
 * share one DOM without their clip paths colliding.
 */
export function identiconSvgCircular(seed: string): string;

/**
 * Every operation in flight on this device: the tracker's view (JSON) in, an
 * `InFlightOp` JSON array out. Forward it on every tracker render to the send
 * and signing machines (`InFlightOps`). An op is held until it is final or
 * has made no progress for ten minutes (the view's `stalled`). See
 * `vela_core::app::tx_tracker`.
 */
export function inFlightOps(track_view_json: string): string;

/**
 * r9-17 / r10: the wait before the next incoming scan
 * (`incoming_scan::next_scan_ms`) — shown or not, and how many scans in a
 * row found nothing (the back-off's step).
 */
export function incomingNextScanMs(visible: boolean, quiet_scans: number): number;

/**
 * r9-17: the networks an account's incoming scan reads, and where its
 * native balance is watched (`incoming_scan::scan_plan`): `TrustScanFacts`
 * JSON in, `IncomingScanPlan` JSON out. The uniffi twin is
 * `shell_rules_bridge.rs`'s `incoming_scan_plan`.
 */
export function incomingScanPlan(facts_json: string): string;

/**
 * r9-17: one poll's reads on one network (`incoming_scan::scan_windows`):
 * `IncomingScanWindowsAsk` JSON in, `IncomingScanWindows` JSON out.
 */
export function incomingScanWindows(ask_json: string): string;

/**
 * Spec 111 B10: the `initCode` (`0x` hex) of the account at `account` from
 * its key set (`key_hexes_json`: `["04…", …]`, key 0 first). Spec 112: the
 * founding set inside the keys (key 0, a subset of the rest, and its m) that
 * makes `account` is what is deployed. Refused when none does.
 */
export function initCodeForAccount(account: string, key_hexes_json: string): string;

/**
 * What was true when the call began.
 */
export function intentBaseline(action_json: string, world_json: string): string;

/**
 * Whether the action's input is well formed: `null`, or why it is refused.
 */
export function intentCheck(action_json: string): string;

/**
 * Does what the action names exist, and is it already so?
 */
export function intentExamine(action_json: string, world_json: string): string;

/**
 * Has the change held? `{ verdict, baseline }`.
 */
export function intentVerdict(action_json: string, world_json: string, baseline_json: string): string;

/**
 * The views a judgement of the action reads.
 */
export function intentWorldNeeds(action_json: string): string;

/**
 * The HTTPS exception for an address a person types into Settings: plain
 * `http://` to this computer (`localhost`, `127.0.0.1`, `[::1]`, any port)
 * — `network_admin::is_localhost_http`.
 */
export function isLocalhostHttp(url: string): boolean;

export function keccak256(data: Uint8Array): Uint8Array;

/**
 * Spec 112 (K4, K11): a key change on Ethereum — `input_json` `{record:
 * AccountRecord | null, change: KeyChange}`; `{type: "plan", plan:
 * KeyChangePlan}` | `{type: "refused", reason, reason_key}` | `{type:
 * "error", message}`.
 */
export function keyChangeBuild(input_json: string): string;

/**
 * A key-method row's words as JSON (`{title_key, line_key, line_name}`), or
 * `null` for a wire name the core does not know (087 F01, F02). See
 * `vela_core::app::method_words`.
 */
export function keyMethodWords(method: string, chooser: string, unlock: string): string | undefined;

/**
 * The landing's countdown (spec 099 R6), from the relay's send time: a
 * `LandingPace` JSON. `typical_s` 0 = unknown, as `typicalInclusionSeconds`
 * answers it.
 */
export function landingPace(sent_at_ms: number | null | undefined, typical_s: number, now_ms: number): string;

/**
 * `stored_last_played_ms`: `undefined` when nothing (readable) is stored.
 */
export function launchAnimationDue(stored_last_played_ms: number | null | undefined, now_ms: number, disabled: boolean): boolean;

export function launchAnimationStorageKey(): string;

/**
 * Spec 112 (K2): the m-of-n account of `keys_json` (`["04…", …]`, key 0
 * first) — `{address, saltNonce, setupData, initCode}`. m = 1 is every
 * account made so far.
 */
export function mOfNAccount(keys_json: string, threshold: number): string;

/**
 * How long a remote image that did not load stays failed, ms — `undefined` for the
 * session (asking again will not help), a number for a miss that may heal
 * (RE10). The web's `<img onerror>` has no status: `markMissTtlMs("unknown")`.
 * See [`mark_miss_of`] for `kind` and `status`.
 */
export function markMissTtlMs(kind: string, status?: number | null): number | undefined;

/**
 * A hidden amount as every shell draws it: the mask, then the unit the
 * shown figure carries — "•••• xDAI" (`privacy::masked_amount`). One rule
 * for whether a hidden amount keeps its unit: it does. An empty `unit` (a
 * figure with no unit of its own) is the mask alone, never a trailing
 * space. Synchronous, so a view model can call it while it builds a row.
 */
export function maskedAmount(unit: string): string;

export function matchSelector(sig: string, calldata: Uint8Array): boolean;

/**
 * §37 (review 1-11): the signature a site gets for a message —
 * `signature_hex` (the account's EIP-1271 signature) as it is when the
 * account holds code on the request's chain (`code_hex`, its
 * `eth_getCode`), else in its ERC-6492 envelope. `keys_json`: the founding
 * keys, `[{credential_id, public_key_hex}]`, in order.
 */
export function messageSignature(signature_hex: string, keys_json: string, account: string, code_hex?: string | null): string;

/**
 * The lowest gas price a chain accepts, as a decimal string (money crosses
 * this boundary as decimal strings, never as JS numbers).
 *
 * `"0"` on every chain but Arc, which discards an underpriced transaction
 * SILENTLY — no error, no trace, a payment that simply never happens. The web
 * shell keeps a TypeScript twin of the gas-price derivation
 * (`safe-transaction.ts`), and it reads the floor from here rather than
 * carrying its own copy of the number.
 */
export function minGasPriceWei(chain_id: number): string;

/**
 * Whether `chain_id` is a testnet (spec 105).
 */
export function networkChainIsTestnet(chain_id: number, custom_json: string): boolean;

/**
 * The describe-a-network form's corpus keys: `{title_key, body_key,
 * submit_key, labels: [{field, key}]}`.
 */
export function networkDescribeForm(): string;

/**
 * Spec 111 B3: what a described network still lacks, field by field, as
 * JSON `[{field, key}]` (`network_admin::describe_issues`). Empty: the
 * description may be sent.
 */
export function networkDescribeIssues(chain_id: string, name: string, native_symbol: string, rpc_url: string, explorer_url: string): string;

/**
 * Spec 112 (K6): what `chain_id` holds for the account — the next reads
 * (`eth_getCode`, then `getOwners()` + `getThreshold()`) or `{type: "done",
 * reading}`, `reading` one of `{type: "not_deployed"}`, `{type: "deployed",
 * owners, threshold}`, `{type: "unreadable"}`, `{type: "not_a_safe"}`.
 */
export function networkOwnersStep(address: string, chain_id: number, answers_json: string): string;

/**
 * The chain ids of `space`'s networks (spec 105), from `NetView.networks`
 * as JSON. A JSON array.
 */
export function networkSpaceChainIds(space: string, rows_json: string): string;

/**
 * The space stored under `vela.networkSpace`, read (spec 105).
 */
export function networkSpaceRead(stored?: string | null): string;

/**
 * r18-9 (spec 105, r17-13): whether `space` ("mainnet" / "testnet", as
 * stored; anything else is the mainnet space) shows any fiat value
 * (`network_space::shows_fiat`) — the testnet space shows none anywhere.
 */
export function networkSpaceShowsFiat(space: string): boolean;

/**
 * Spec 112 (K5–K7): per network, what following Ethereum takes —
 * `input_json` `{record: AccountRecord | null, networks: [{chain_id,
 * reading}]}`; `{type: "plans", plans: NetworkPlan[]}` | `{type:
 * "refused", reason: "not_saved_on_ethereum"}` | `{type: "error", message}`.
 */
export function networkUpdatePlan(input_json: string): string;

/**
 * Spec 112 (K11): are `calls_json` (`SelfCall[]`, the batch before its fee
 * leg) exactly a key change of `account`? The Keys screen's send path asks
 * before submitting.
 */
export function ownKeyChange(account: string, calls_json: string): boolean;

/**
 * `parent_safe_guard::check` over JSON: a `CheckInput` in, a
 * `ParentVerdict` out (`{ verdict: "clear" | "refuse" | "read", … }`), or
 * `{ "error": … }` for an input that does not read.
 */
export function parentSafeCheck(input_json: string): string;

export function parsePublicKey(hex: string): P256PublicKey;

/**
 * The status method's answer — its `result`, or the whole JSON-RPC body —
 * as the core's `TrackStatusAnswer` JSON (`{"status","stage","tx_hash"}`),
 * or `undefined` when it is no answer (an error, or a status the core does
 * not know). `tx_tracker::parse_user_op_status`.
 */
export function parseUserOpStatus(json: string): string | undefined;

/**
 * How a passkey prompt that failed as `kind` (a `FailureKind` wire name),
 * `elapsed_ms` after it was raised, ended — `passkey_end::ceremony_end`, as
 * its wire name (`"cancelled"`, `"timed_out"`, …). A kind this build does
 * not know is `"other"`.
 */
export function passkeyCeremonyEnd(kind: string, elapsed_ms: number): string;

/**
 * **Read a directory answer.** `undefined` unless the body is about the AAGUID
 * that was asked about and carries a usable name; `iconUrl` is present only
 * when the path is the service's own shape.
 */
export function passkeyDirectoryEntry(aaguid: string, json: string, dark: boolean, origin?: string | null): any;

/**
 * **Where to ask about a model the compiled catalog cannot name**, or
 * `undefined` when there is nothing to ask: a malformed or all-zero AAGUID, or
 * one the catalog already answers offline.
 *
 * `origin` is the directory node the person's service-endpoint settings
 * name (spec 038 #E4); absent, the crate's default.
 */
export function passkeyDirectoryUrl(aaguid: string, origin?: string | null): string | undefined;

/**
 * A platform passkey error's facts → the words a sheet draws
 * (`passkey_error::passkey_error_words`), as JSON text:
 * `{"kind":"app_not_associated","key":"onboarding.common.passkeyError.…","failure":"other"}`.
 * `code` is `undefined` when there is none. Round 10 (real-device S3): the
 * web drew `DOMException.message` — the browser's English — in a
 * translated sheet.
 */
export function passkeyErrorWords(platform: string, domain: string, code: number | null | undefined, message: string): string;

/**
 * [`passkey_error_words`] for the build it runs in (R21-3, §37): a test
 * build's association failure names its passkey domain.
 */
export function passkeyErrorWordsOn(platform: string, domain: string, code: number | null | undefined, message: string, test_build: boolean): string;

/**
 * **The security-key fallback mark**, as an `image/svg+xml` data URI, for a
 * key whose AAGUID the catalog cannot name. `undefined` when the row deserves
 * no mark of this kind — a platform authenticator, which the client already
 * draws its own way.
 *
 * The three colours are the caller's tokens: the artwork ships in one theme,
 * and one vendor's greys are not this app's greys in either.
 */
export function passkeyFallbackIconDataUri(authenticator_attachment: string, transports: string, chose_security_key: boolean, strong: string, soft: string, hole: string): string | undefined;

/**
 * **A passkey provider's mark**, as an `image/svg+xml` data URI, from the
 * vendored AAGUID catalog. `undefined` when the catalog does not know the
 * model — the caller then shows what it showed before this existed.
 *
 * A data URI rather than markup to inline: these marks carry `<style>` blocks
 * and `clipPath` ids, and several of them inlined into one document would
 * fight over both. The lookup is offline by construction — asking a directory
 * service would tell it which vault holds a Vela wallet's key.
 */
export function passkeyProviderIconDataUri(aaguid: string, dark: boolean): string | undefined;

/**
 * The provider's brand name, or an empty string when the catalog has no entry.
 */
export function passkeyProviderName(aaguid: string): string;

/**
 * The signing prompt's deadline, ms (`passkey_end::SIGN_TIMEOUT_MS`).
 */
export function passkeySignTimeoutMs(): number;

/**
 * Spec 111 B14: what a wallet not known to be active may receive where, and
 * the words for it (`{receive_chain_id, unconfirmed, card_body_key,
 * receive_title_key, receive_line_key, others_key, storage_key}`),
 * `undefined` once it is active. `basis` as [`activation_submit_gate`]'s —
 * `deployment_pending` titles Receive "still confirming", not "can't
 * confirm". `storageDurable`: the browser's answer to
 * `navigator.storage.persist()` (`false`: refused or unavailable;
 * `undefined`: not asked).
 */
export function preActivation(activation: string, basis?: string | null, storage_durable?: boolean | null): string | undefined;

/**
 * `{key: rawValue}` → `[{key, value | null}]`, the writes that bring an
 * older spelling to the shared record.
 */
export function prefsMigrations(entries_json: string): string;

/**
 * `{key: rawValue}` → `{theme, language, textScale, textScaleFactor,
 * numberFormat, dateFormat, timeFormat}`.
 */
export function prefsRead(entries_json: string): string;

/**
 * The asset whose feed prices a holding (`app::price_feeds::token_feed`),
 * or `undefined`: "price unavailable".
 */
export function priceFeedAsset(chain_id: number, token_address?: string | null): string | undefined;

/**
 * Every price feed, as JSON (`app::price_feeds::price_feeds_json`, spec 111
 * B5): `{chain_id, future_skew_s, feeds: [{asset, pair, address, decimals,
 * heartbeat_s, max_age_s, kind}], coin_aliases, display_currencies}`.
 */
export function priceFeeds(): string;

/**
 * The price a feed's round states, or `undefined` — never a stale or
 * meaningless one (`app::price_feeds::price_from_round`). `answer`: the
 * round's `int256` answer in decimal; `updatedAt` and `now`: epoch seconds.
 */
export function priceFromRound(answer: string, decimals: number, updated_at: number, now: number, heartbeat_s: number): number | undefined;

/**
 * [`price_from_round`] over `latestRoundData()`'s raw `0x` answer (five ABI
 * words), decoded by the core.
 */
export function priceFromRoundData(result_hex: string, decimals: number, now: number, heartbeat_s: number): number | undefined;

/**
 * `service_defaults::write_verdict` over JSON: a `{ testBuild,
 * allowProductionWrites, method, url, body }` ask in, a `{ verdict:
 * "allowed" } | { verdict: "refused", host, key, message }` out.
 */
export function productionWriteVerdict(ask_json: string): string;

/**
 * The curated public RPCs of a built-in network, in order — the RPC pool's
 * `public` tier (`network_admin::PUBLIC_RPCS`). Empty for a network with
 * none. One list for every shell: each used to hold its own copy, and a
 * dead endpoint had to be found and dropped in each.
 */
export function publicRpcUrls(chain_id: number): string[];

/**
 * `text` as a QR code — the core's encoder (`vela_core::qr`), the one every
 * platform draws with. Row-major modules, `1` dark; the side is the square
 * root of the length. `undefined` when the text cannot be a QR code at all.
 * `high` is error-correction level H (the saved share card), else M.
 */
export function qrMatrix(text: string, high: boolean): Uint8Array | undefined;

/**
 * §37: may the stored account be received at, and what Receive says when it
 * may not (`ReceiveStanding`). `undefined` for a record this build cannot read.
 */
export function receiveStanding(account_json: string): string | undefined;

/**
 * Returns `null` when the two assertions do not pin down exactly one key
 * (different credentials, or the same signature twice) — that is a legitimate
 * outcome, not an error.
 */
export function recoverPublicKeyFromAssertions(a_authenticator_data: Uint8Array, a_client_data_json: Uint8Array, a_signature_der: Uint8Array, b_authenticator_data: Uint8Array, b_client_data_json: Uint8Array, b_signature_der: Uint8Array): P256PublicKey | undefined;

/**
 * §37 (review 1-7): re-check an unconfirmed account on the chain alone —
 * `ask` with `eth_call`s to perform, or `done` with its `identity`. See
 * `vela_core::registry_resolve::confirm_step`.
 */
export function registryResolveConfirmStep(public_key_hex: string, address: string, answers_json: string): string;

/**
 * `service_defaults::relying_party_id` over JSON (the native rule, for the
 * shared vector's replay through the shipped wasm).
 */
export function relyingPartyJson(ask_json: string): string;

/**
 * **The address a typed name points to** (`alice.eth`, a member to add):
 * `vela_core::app::name_verify::resolve_step` over JSON — the same forward
 * walk as [`verified_name_step`], handing back the address (EIP-55) for the
 * shell to show beside the name before anything uses it. `answers_json` is
 * the transcript (`LookupAnswer[]`); the return a `ResolveStep`.
 */
export function resolvedNameStep(chain_id: number, registry: string, name: string, answers_json: string): string;

/**
 * The networks Vela stopped shipping (spec 111 D14,
 * `retired_networks::retire`): the stored `vela.retiredNetworks` bytes
 * (`""`: none) and what the shell gathered (`NetRetireInput` as JSON). A
 * `NetRetirement` as JSON — when `write` is true, store its lists, then its
 * `record`.
 */
export function retiredNetworksSettle(stored: string, input_json: string): string;

/**
 * R22: the one envelope a corroborated read hands the core — the first
 * node's JSON-RPC body (`undefined`: the pool gave up), the second,
 * independent node's (`undefined`: none answered) and whether the pool holds
 * the person's own node alone ("Only use my node"), and (§39, r22-2) whether the pool
 * holds no other provider to ask (`sole_provider` on the verdict). Pass it to `simOutcome`.
 * See `vela_core::app::corroborate`.
 */
export function rpcCorroboratedEnvelope(primary_json: string | null | undefined, witness_json: string | null | undefined, own_node: boolean, sole_provider?: boolean | null): string;

/**
 * The answer a hedge's outcome may hand the caller before the pool reaches
 * that endpoint in its own order — `rpc_pool::early_verdict` — as the
 * verdict's JSON, or `""` when it must wait (an outcome the shell cannot
 * read is never an answer).
 */
export function rpcEarlyVerdict(kind: string, method: string, url: string, outcome_json: string): string;

/**
 * How long a read waits on one endpoint before the shell also asks the one
 * the pool will ask next, ms — `rpc_pool::HEDGE_AFTER_MS` (spec 083 H6;
 * the web's perf-6).
 */
export function rpcHedgeAfterMs(): number;

/**
 * May this routed call be hedged — `rpc_pool::is_hedged_read`. `kind` is
 * the wire word (`rpc` / `bundler`); anything else is not a read.
 */
export function rpcIsHedgedRead(kind: string, method: string): boolean;

/**
 * Where `chain_id`'s reads stand in the pool's view — `rpc_pool::node_standing`:
 * `"pooled"`, `"own_only"`, `"own_node_unreached"` or `"falling_back"`;
 * `""` for a view the core cannot read.
 */
export function rpcNodeStanding(view_json: string, chain_id: number): string;

/**
 * "Only use my node" applied to a collected endpoint list —
 * `rpc_pool::own_only_pool`: `seeds_json` is `[{url, source}]`, the answer
 * `{"endpoints": [...], "own_only": bool}`. For the chain catalog Vela
 * Connect reads, held to this by its test; `""` for a list the core cannot
 * read.
 */
export function rpcOwnOnlyPool(seeds_json: string, own_only: boolean): string;

/**
 * The per-endpoint timeout of a chain read, ms — `rpc_pool::RPC_READ_TIMEOUT_MS`.
 */
export function rpcReadTimeoutMs(): number;

export function safeProxyRuntimeCode(): string;

/**
 * The corpus key of the body of the alert a failed Continue estimate shows
 * (`SendAlertKind::EstimateFailed`, PR 2 note 13): the chain out of reach by
 * its name (`{{chain}}`), a fault inside the app as that, else the general
 * sentence. `failure` is a `SendEstimateFailure` — its wire name, or its
 * JSON; anything unreadable reads as the general sentence.
 */
export function sendEstimateFailureBodyKey(failure: string): string;

/**
 * `ServiceDefaults` as JSON (camelCase).
 */
export function serviceDefaults(): string;

export function sha256(data: Uint8Array): Uint8Array;

/**
 * r11-6: an address in THE short form, on every surface
 * (`primitives::short_address`: EIP-55, `0x` + 6, `…`, 6).
 */
export function shortAddress(address: string): string;

/**
 * The device's shown Vela networks (owner decision 2026-10-29,
 * `shown_networks::settle`): the stored `vela.shownNetworks` bytes (`""`:
 * none) and the evidence the shell gathered (`NetUseEvidence` as JSON). A
 * `NetShownSettled` as JSON — store its `record` when `write` is true.
 */
export function shownNetworksSettle(stored: string, evidence_json: string): string;

/**
 * The hash or signature an answer to a page names (`payload_json`, the
 * core's `SignResponsePayload` JSON) — a batch's id read out of EIP-5792
 * 2.0.0's `{ id }` (spec 097 G) — `SignResponsePayload::answered`;
 * `undefined` for an error, a `null` answer or unreadable JSON.
 */
export function signAnswered(payload_json: string): string | undefined;

/**
 * Issue 212: how long a chain's fee signals may be held, in ms — the one
 * number every shell's cache used to carry its own copy of.
 * May the signing confirm be tapped, and if not why (spec 099 R7) — the one gate
 * every client reads: the four views' JSON, the speed in force, whether the
 * message on the sheet has not been read to its end yet (cs-10), a
 * `ConfirmState` JSON back (`undefined` when a view does not read).
 *
 * R22: `sim_json` is the sheet's own simulation verdict as held (`simOutcome`'s
 * record; `undefined` before it lands — a transaction without one is
 * unread). The state says the confirm's friction: `anyway`, `danger` and `hold_ms`.
 */
export function signConfirmState(sign_json: string, guard_json: string, clear_json: string, fee_json?: string | null, speed_tier?: string | null, message_unread?: boolean | null, sim_json?: string | null): string | undefined;

/**
 * The ending of a request whose answer to the page was `payload_json` (the
 * core's `SignResponsePayload` JSON) — `sign_request::ending_of`. Answers
 * the `SignEnding` JSON (`{"type":"signed"}`,
 * `{"type":"landed","tx_hash","user_op_hash"}`,
 * `{"type":"still_confirming","user_op_hash"}`), or `undefined` when there is
 * nothing to show. `submitted_user_op` is the op this request handed the
 * tracker.
 */
export function signEndingOf(method: string, payload_json: string, submitted_user_op?: string | null): string | undefined;

/**
 * What the sheet draws for `ending_json` (a `SignEnding`) once the tracker
 * has had its say — `sign_request::ending_state`. `entry_json` is the
 * tracker's `TrackEntryView` for the op (`null`, `undefined` or `""` = not
 * taken yet; an entry for another op is ignored). Answers the
 * `SignEndingState` JSON: `{"type":"signed"}`, `{"type":"confirmed","tx_hash"}`,
 * `{"type":"reverted","tx_hash"}`, `{"type":"not_sent"}` or
 * `{"type":"following","user_op_hash","outcome","fee_held"}`.
 */
export function signEndingState(ending_json: string, entry_json?: string | null): string;

/**
 * The message a dApp reads when signing ended in the error the core named
 * `kind` (a `SignErrorKind`'s wire name), with the notice's `detail` — the
 * core's `dapp_rpc::sign_error_words`. `null` for a kind it does not know.
 * For the developer, not the person: EIP-1193 messages are not UI.
 */
export function signErrorWords(kind: string, detail?: string | null): string | undefined;

/**
 * What a site's message request asks the account to sign, before the
 * Safe's `SafeMessage` wrap — the phones' `sign_message_hash`.
 */
export function signMessageHash(method: string, params_json: string): Uint8Array | undefined;

/**
 * SignThis's answer to a signature by a key the account holds
 * (`signthis::answer::accept`, rules 1–5), as the shell's passkey assertion
 * (`{credentialId, signatureHex, authenticatorDataHex, clientDataJSONHex}`,
 * hex, the signature DER) — or an error whose message is the refusal's code
 * (`not_this_request`, `unknown_version`, `wrong_origin`, `wrong_challenge`,
 * `foreign_key`, `bad_signature`, `not_verified`, `declined`,
 * `refused:<the page's code>`, `malformed`, …). Over exactly `digestHex`:
 * the core's `accept_over` refuses `wrong_challenge` otherwise.
 */
export function signThisAccept(args_json: string): string;

/**
 * SignThis's answer to creating a passkey (`signthis::answer::
 * accept_create`, rules 1–5): `{credentialId, publicKeyHex,
 * attestationObjectHex, clientDataJSONHex, transports, attachment}` — or an
 * error as `signThisAccept`'s.
 */
export function signThisAcceptCreate(args_json: string): string;

/**
 * SignThis's answer to a sign-in or a proof (`signthis::answer::
 * accept_discovery`, rules 1–4; rule 5 is the caller's once the key is
 * known): `{credentialId, signatureHex, authenticatorDataHex,
 * clientDataJSONHex, userHandleHex, attachment}` — or an error as
 * `signThisAccept`'s.
 */
export function signThisAcceptDiscovery(args_json: string): string;

/**
 * Spec 110 D16, B48: the record a create or a sign-in saves when the person
 * took that flow to `channel` (`'web'` | `'extension'`) —
 * `app::account_after_signthis_flow_json`: the extension's venue for a
 * `getvela.app` account taken there, else the record as the machine made it.
 * `null` for a record or channel this build cannot read.
 */
export function signThisAccountAfterFlow(account_json: string, channel: string): string | undefined;

/**
 * The Lumen Code file for a kept request (`signthis::camera::request_file`):
 * `{name, bytesHex}`, or an error `too_large` past 64 KiB (not shown).
 */
export function signThisCameraRequestFile(kept_json: string): string;

/**
 * The SignThis request for a key ceremony (`signthis::ceremony::request`):
 * the challenge is the core's (a creation's and a sign-in's from the
 * shell's clock and 8 random bytes), as
 * `signThisSignatureRequest` answers. `malformed: …` for an operation that
 * is not a ceremony.
 */
export function signThisCeremonyRequest(args_json: string, id_hex: string): string;

/**
 * Add `input`: `{ok: newStoredValue}` or `{error: 'invalid' | 'insecure' |
 * 'duplicate' | 'full', key}` (`key`: the corpus key of the line to show).
 */
export function signThisEndpointAdd(raw: string | null | undefined, input: string): string;

/**
 * The core's ruling on a check: `url` is the address fetched, `observed` the
 * SHA-256 hex of its body (`undefined`: nothing came back). `{state:
 * 'verified', version, launch} | {state: 'unreachable'} | {state:
 * 'not_release', observed} | {state: 'invalid'}` — only `verified` opens.
 */
export function signThisEndpointAdmit(url: string, observed?: string | null): string;

/**
 * The addresses a shell fetches, in order, to check `origin` before it opens
 * it (the first that answers 200 is hashed).
 */
export function signThisEndpointCheckUrls(origin: string): string;

/**
 * Make `origin` the default: the new stored value.
 */
export function signThisEndpointDefault(raw: string | null | undefined, origin: string): string;

/**
 * Remove `origin` (never Vela's own): the new stored value.
 */
export function signThisEndpointRemove(raw: string | null | undefined, origin: string): string;

/**
 * The rows of Settings → Service endpoints → SignThis for an account whose
 * passkeys are under `rp_id`: `[{origin, host, official, default,
 * compatible, in_use}]`.
 */
export function signThisEndpointRows(raw: string | null | undefined, rp_id: string): string;

/**
 * The endpoints from their stored value (`undefined`: none): `{list,
 * default}` — Vela's own first, the default one of the list.
 */
export function signThisEndpoints(raw?: string | null): string;

/**
 * The store key of the endpoints (`vela.signthis.endpoints`).
 */
export function signThisEndpointsKey(): string;

/**
 * The core's ruling on the extension's page (`handoff::admit_extension`,
 * spec 110 S6): `observed` is the SHA-256 hex of what `extensionPage`
 * served, `null` when nothing could be fetched. `{found: 'absent' |
 * 'accepted' | 'not_accepted', version, launch}` — `launch` (the address
 * to open) is `null` unless the bytes are a version this build accepts.
 */
export function signThisExtensionAdmit(observed?: string | null): string;

/**
 * The paste text for a kept request (`{kind, request}`, as the request
 * exports return it): `-----BEGIN SIGNTHIS REQUEST-----`, its exact bytes in
 * base64url lines of 64, `-----END SIGNTHIS REQUEST-----`. Accept its answer
 * with `byHand: true`.
 */
export function signThisPasteRequestText(kept_json: string): string;

/**
 * The deployments this build accepts an answer from, as JSON: `{rpId,
 * legacyRpId, webOrigin, launchVersion, webVersions,
 * extensionId, extensionOrigin, extensionPage, extensionVersions,
 * newChannelVersions, webHasPaste}`: `webHasPaste` — the page opened has a
 * paste screen (spec 110 O5: true since `25768ce` was deployed and opened,
 * 2026-12-03).
 * A web endpoint's check is `signThisEndpointCheckUrls` /
 * `signThisEndpointAdmit` (spec 111 B18).
 */
export function signThisPins(): string;

/**
 * One filmed file, judged (`signthis::camera::read_answer_file`): `{answer,
 * id}`, or an error `not_the_answer` | `too_large` | `unreadable` — drop it
 * and keep filming.
 */
export function signThisReadCameraAnswer(name: string, bytes: Uint8Array): string;

/**
 * A pasted text, read strictly (`signthis::paste::read_answer_text`):
 * `{answer, id}` — the answer's JSON verbatim and the `id` it names
 * (routing only) — or an error `not_an_answer` | `unreadable`.
 */
export function signThisReadPasteAnswer(text: string): string;

/**
 * The SignThis request for a transaction, a batch, the wallet's own send
 * (`method: ""`), a site's message or typed data (`signthis::request`), with
 * the request
 * id `id_hex` (16 random bytes from the shell). `{kind, id, expect,
 * requestHash, request}`, or an error `refused: …` | `unsupported: …` |
 * `malformed: …` — or `mismatch: …` when `digestHex` is given and the
 * request's `expect` is not it.
 */
export function signThisSignatureRequest(args_json: string, id_hex: string): string;

/**
 * Spec 112 (K8, K9): k of m collected — `request_json` a `SignatureRequest`
 * (`{use: {type: "user_operation", valid_after, valid_until} | {type:
 * "safe_message"}, challenge, signers: OwnerSet, assertions:
 * CollectedAssertion[]}`); `{type: "progress", progress:
 * SignatureProgress}` (`collected`, `threshold`, `signed_keys`,
 * `missing_keys` — what the next SignThis request's `credentials` lists —,
 * `signature` once k = m, `refused`) or `{type: "error", message}`.
 */
export function signatureProgress(request_json: string): string;

/**
 * An amount already written in the person's marks, signed the one way
 * money is signed in Vela (r11 S4): U+2212 when `outgoing`, `+` when not,
 * nothing when `undefined`. See `vela_core::l10n::signed_amount_text`.
 */
export function signedAmountText(amount: string, outgoing?: boolean | null): string;

/**
 * How an account signs on this device (spec 102), as JSON — a
 * `SigningPlan`: `{domain, venue, key?, key_label}`. `key` is the
 * key route (`{credential_id, method, transports, hints}`), absent for a
 * record written before the account named its sign-in key, which signs as it
 * always did; `key_label` the name of that key as the person reads it
 * (`{name?, place_key}`). `null` for a record this build cannot read.
 * `account_json` is the stored account record; where a signature goes is
 * `signingRoute`. See `vela_core::app::Account::signing_plan`.
 */
export function signingPlan(account_json: string): string | undefined;

/**
 * Spec 111 B18 — where a request of `method` by the stored account goes
 * (`signing_venue::signing_route`): `{type: 'signthis', channel, endpoint?}`,
 * `{type: 'blocked', block}`, or `{type: 'in_vela'}` on a development host
 * (off Vela's hosts). The web wallet confirms only in SignThis; a legacy
 * `getvela.app` key only in SignThis's extension (spec 114 C4). `method` is
 * the JSON-RPC method (`""` for the wallet's own send). `rp_id`: the rpId
 * of the keys asked when it is not the account's own (spec 114 C2, a
 * network not yet updated since a migration — `accountRpIdOfSigners`).
 * `null` for a record this build cannot read or a method nothing signs
 * (`eth_sign`) — refuse it.
 */
export function signingRoute(account_json: string, method: string, shell_rp_id: string, endpoints_raw?: string | null, rp_id?: string | null): string | undefined;

/**
 * What the pool's `eth_simulateV1` answer means for `user` (the signing
 * account), and every line the sheet draws for it: a `SimVerdict` JSON —
 * `{kind, deltas, revert_reason, notice_risk, notice_key, no_change_key}`.
 * `reply_json` is the JSON-RPC envelope as it came (`{"result": …}` or
 * `{"error": …}`), or `{"unreachable": true}` when the pool gave up;
 * anything else is an answer nobody can read ("could not check", never
 * "nothing moves"). `no_change_key` is "No asset changes" for a check under
 * which nothing of theirs moves. See `vela_core::app::sim_outcome`.
 */
export function simOutcome(user: string, reply_json: string, value_wei?: string | null): string;

/**
 * A site's name and the line under it — `dapp_site::site_label` (RE7):
 * `{"name","host_line"}`, `host_line` `null` when the name already is the
 * host, so it is said once.
 */
export function siteLabel(title: string, host: string): string;

/**
 * The chain a site with no chain of its own starts on (dapp-17):
 * `network_space::site_start_chain` — the space's chain ids in the list's
 * order, and the chain the person last put a site on there (`undefined`:
 * none).
 */
export function siteStartChain(space_chain_ids: Uint32Array, last_used?: number | null): number;

/**
 * [`site_start_chain`] for an account (r9): `network_space::
 * site_start_chain_for` — after the network last used, the first of
 * `account_chains` (where the account holds something, or used) the space
 * offers.
 */
export function siteStartChainFor(space_chain_ids: Uint32Array, last_used: number | null | undefined, account_chains: Uint32Array): number;

/**
 * `{value, unit}` — a byte count in 1024s, for the shell to format in the
 * person's numbers.
 */
export function storageBytesDisplay(bytes: number): string;

export function storageIsCacheKey(key: string): boolean;

/**
 * Is this key the wallet's at all (counted in the storage total)?
 */
export function storageIsOurs(key: string): boolean;

/**
 * A key of a feature the wallet no longer has (spec 111): delete it on sight.
 */
export function storageIsRetiredKey(key: string): boolean;

/**
 * The row a key belongs to, or `undefined`.
 */
export function storageItemOfKey(key: string): string | undefined;

/**
 * `[{id, group}]`, in the order the page draws them.
 */
export function storageItems(): string;

/**
 * Records in a stored list value; `undefined` when it is not a list.
 */
export function storageRecordsIn(value: string): number | undefined;

/**
 * §18 item 2: the stored account list (`vela.accounts`) as this build reads
 * it (`stored_accounts::read`): `raw` as stored (`undefined`: nothing) →
 * `{accounts, unreadable, unreadable_at}` — the records the core reads,
 * exactly as stored, and how many it cannot (kept, and said).
 */
export function storedAccountsRead(raw?: string | null): string;

/**
 * §18 item 2: drop the record `by_json` names (`{"id": …}` or `{"address":
 * …}`), every other kept as it was; `null` for anything else.
 */
export function storedAccountsRemove(raw: string | null | undefined, by_json: string): string;

/**
 * §18 item 2: upsert a stored account record by `id`, every record this
 * build cannot read kept as it was: `{stored, before, after, replaced,
 * unreadable_kept}`, or `null` (a record with no `id`).
 */
export function storedAccountsUpsert(raw: string | null | undefined, account_json: string): string;

export function toBase64Url(data: Uint8Array): string;

export function toHex(data: Uint8Array, prefixed: boolean): string;

export function toQuantity(value: string): string;

/**
 * A COIN's mark, a `MarkView` (`remote_mark::token_mark`): `tokenAddress`
 * `undefined`/`null` for the chain's native coin. Its logos are paths
 * relative to the app bundle (`logos/…`), never URLs.
 */
export function tokenMark(chain_id: number, symbol: string, token_address?: string | null): any;

/**
 * Who vouches for a token's name on its chain (`app::token_provenance`):
 * `{"trust": "native" | "vouched" | "unverified", "imitates": "USDC" | null}`.
 * `token` empty is the native coin. Synchronous, so a view model can call
 * it while it builds a row.
 */
export function tokenProvenance(chain_id: number, token: string, symbol: string, native_symbol: string): string;

/**
 * How far a failed POST got (r11-9) — `offline`, `dns`,
 * `connect_refused`, `connect_timeout`, `tls`, `refused`, `write_failed`,
 * `after_write`, `read_timeout`, `timeout`, `unknown` — to the pool's
 * transport outcome as JSON. See
 * `vela_core::app::rpc_pool::transport_outcome_of`.
 */
export function transportOutcomeOf(failure: string): string;

/**
 * The ONE document a typed-data request is read as — what the sheet
 * decodes, the same bytes `signMessageHash` covers (audit 2026-10-01).
 * `undefined` when the request is not a valid typed-data request.
 */
export function typedDataDocument(method: string, params_json: string): string | undefined;

/**
 * Spec 077: how long a submitted operation usually takes to land on a chain,
 * in seconds — `0` where Vela ships no estimate for it.
 *
 * The send receipt has had this number since spec 038 (#D3), through the
 * core's own `SendReceiptView`. A dApp transaction lands on the SAME receipt
 * but arrives through `tx_tracker`, whose entries carry no estimate — so the
 * web shell reads it from the core's table here rather than carrying a second
 * copy of twenty-four numbers that would quietly drift.
 *
 * `0` rather than `undefined` because that is what the receipt already does
 * with "no estimate": the ring circles instead of filling, which is the honest
 * drawing of a wallet that does not know.
 */
export function typicalInclusionSeconds(chain_id: number): number;

/**
 * A failed relay gas estimate, classified (spec 082 RJ19): `error_json` is
 * the JSON-RPC `error` member or the whole body. Answers the core's
 * `EstimateFailure` as JSON — `{"type":"reverts","reason":null|"…"}` or
 * `{"type":"unavailable"}`.
 */
export function userOpEstimateFailure(error_json: string): string;

/**
 * `topics[0]` of the `eth_getLogs` filter a `FindOpEvent` asks for (ruling
 * 8): the EntryPoint's `UserOperationEvent`; `topics[1]` is the op's hash.
 */
export function userOpEventTopic(): string;

/**
 * What a dApp is told when its operation expired before it was submitted
 * (`RelayRejection::Expired`, §35).
 */
export function userOpExpiredDetail(): string;

/**
 * The gas limits a submit signs, from the relay's estimate — the core's one
 * rule (`vela_core::user_op::in_band_gas_limits`, or Tempo's padding on a
 * Tempo chain; `fee_policy::user_op_gas_floors` chooses), raised to the inner
 * calls' measured floor (`inner_floor`, from `innerCallsGasFloor`) when there
 * is one. Quantities are decimal strings; `settlement_gas` is the relay's
 * `settlementGas`, `None` when it published none. Answers
 * `{"verificationGasLimit","callGasLimit","preVerificationGas"}` as decimal
 * strings.
 */
export function userOpGasLimits(chain_id: number, deployed: boolean, sub_calls: number, verification_gas_limit: string, call_gas_limit: string, pre_verification_gas: string, settlement_gas?: string | null, inner_floor?: string | null): string;

/**
 * The EntryPoint v0.7 `getUserOpHash` of `op_json` on `chain_id`,
 * 0x-lowercase — `user_op::user_op_hash`. `op_json` is the operation in the
 * `attestSafeOpHash` shape (gas fields decimal strings, byte fields hex); any
 * signature is ignored, so the hash is known before the passkey signs.
 */
export function userOpHash(op_json: string, chain_id: bigint): string;

/**
 * The dApp's `-32603` detail for a request whose nonce another transaction
 * of the account spent first (send-15, `RelayRejection::NonceUsed`).
 */
export function userOpNonceUsedDetail(): string;

/**
 * The dApp's `-32603` detail for a request that was not sent and has no
 * relay refusal to quote (RA10) — a fixed sentence, never the pool's text.
 */
export function userOpNotSentDetail(): string;

/**
 * The dApp's `-32603` detail for a request that could not go out behind
 * another of the account's operations (083, `RelayRejection::NonceHeld`) —
 * never that operation's hash as this one's answer.
 */
export function userOpPreviousPendingDetail(): string;

/**
 * The dApp's `-32603` detail for an operation the relay refused (spec 082
 * RJ3) — a fixed sentence.
 */
export function userOpRefusedDappDetail(): string;

/**
 * The relay's lifecycle-status method (RA7) — the only spelling it serves.
 */
export function userOpStatusMethod(): string;

/**
 * One step of the submit loop — `user_op::submit_step` (RA1). `reply_json`
 * is what the POST came back with (see [`submit_reply_of`]); `attempt` is the
 * 0-based count of POSTs of this op, the one just answered included;
 * `maybe_delivered` is the OR over every POST of this op of the pool's
 * `maybe_delivered`; `local_hash` is [`user_op_hash`]'s answer.
 *
 * Answers the core's `SubmitStep` as JSON:
 * `{"retry_after":{"delay_ms":3000}}`, or `{"done":<verdict>}` where the
 * verdict is `{"type":"accepted","user_op_hash":…}`,
 * `{"type":"maybe_sent","user_op_hash":…}` or
 * `{"type":"not_sent","rejection":null|"relayer_unavailable"|"bundler_underfunded"|{"other":…}}`.
 * The local nonce advances on `accepted` only.
 */
export function userOpSubmitStep(reply_json: string, attempt: number, maybe_delivered: boolean, local_hash: string): string;

/**
 * The window an operation stamped now is signed with (§35), `[validAfter,
 * validUntil]` in Unix seconds — `user_op::validity_window`, the one rule:
 * `validAfter` 0, `validUntil` `now_ms` (the shell's clock) + 30 minutes.
 * The web stamps its final operation with it just before the hash.
 */
export function userOpValidityWindow(now_ms: number): Float64Array;

/**
 * Spec 112 (K10): `[validAfter, validUntil]` for an account of threshold
 * `threshold` stamped at `now_ms`: m = 1 → now + 1800 s; m > 1 → now +
 * `lifetime_secs` (default and at most 86,400).
 */
export function userOpValidityWindowFor(now_ms: number, threshold: number, lifetime_secs?: number | null): Float64Array;

/**
 * How long the page waits for `ClearToPost` after `OpSigned` before it gives
 * up without POSTing (spec 082 RJ1), in ms.
 */
export function userOpWriteAheadWaitMs(): number;

/**
 * `kind` is `"create"` or `"get"` (anything else errors — the caller is
 * choosing which contract-mirrored rule set applies).
 */
export function validateClientData(kind: string, client_data_json: Uint8Array, authenticator_data: Uint8Array): void;

/**
 * The words of a venue refusal (spec 102), as JSON `{key, vars}`: the corpus
 * key `VenueBlock::key()` names and the values its line takes by name
 * (`domain`, `pageDomain`) — translate `key` with `vars` and the sentence is
 * the core's whole. `null` for something that is not a `VenueBlock`.
 */
export function venueBlockLine(block_json: string): string | undefined;

/**
 * **Does this name actually belong to this address — the next step of the
 * check.**
 *
 * A reverse record (`addr.reverse`) is written by the address itself, so it is
 * a CLAIM: anyone who funds an address can name it after whoever their victim
 * is about to pay. `vela_core::app::name_verify` resolves the claimed name
 * forward and compares, and nothing but `verified` may be drawn (spec 081,
 * FR-010).
 *
 * `answers_json` is the transcript so far (`LookupAnswer[]`, the same shape
 * `registryNameStep` uses); the return is a `VerifyStep` as JSON: `eth_call`s
 * to perform, or the verdict plus the name exactly as it was proven. The
 * shell owns the transport; every rule is the core's.
 */
export function verifiedNameStep(chain_id: number, registry: string, address: string, name: string, answers_json: string): string;

/**
 * Which passkeys control the wallet at `address` — the Settings keys view
 * (spec 062). `device_keys_json` is the account record's `keys` array (or a
 * one-element array built from the legacy scalars); the answer is `ask` with
 * `eth_call`s to perform, or `done` with the rows and where they came from.
 * `sign_in_credential` is the account's sign-in route credential
 * (`signInRoute`), empty for none: its row is marked `signs_here`.
 */
export function walletKeysStep(address: string, device_keys_json: string, answers_json: string, sign_in_credential: string): string;

/**
 * §35: the relying party the web wallet uses on `host`
 * (`service_defaults::web_relying_party_id`) — the rule `passkey.ts`
 * follows, replayed against the shared vector.
 */
export function webRelyingPartyId(host: string): string;

export function webauthnSigningHash(authenticator_data: Uint8Array, client_data_json: Uint8Array): Uint8Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_activityfeedcore_free: (a: number, b: number) => void;
    readonly __wbg_approvalguardcore_free: (a: number, b: number) => void;
    readonly __wbg_balancedashboardcore_free: (a: number, b: number) => void;
    readonly __wbg_batchimportcore_free: (a: number, b: number) => void;
    readonly __wbg_clearsigningcore_free: (a: number, b: number) => void;
    readonly __wbg_createwalletcore_free: (a: number, b: number) => void;
    readonly __wbg_dapppermissionscore_free: (a: number, b: number) => void;
    readonly __wbg_dappsessioncore_free: (a: number, b: number) => void;
    readonly __wbg_displaycurrencycore_free: (a: number, b: number) => void;
    readonly __wbg_extcachecore_free: (a: number, b: number) => void;
    readonly __wbg_feepolicycore_free: (a: number, b: number) => void;
    readonly __wbg_feespeedcore_free: (a: number, b: number) => void;
    readonly __wbg_feetierprefcore_free: (a: number, b: number) => void;
    readonly __wbg_i18n_free: (a: number, b: number) => void;
    readonly __wbg_logincore_free: (a: number, b: number) => void;
    readonly __wbg_managetokenscore_free: (a: number, b: number) => void;
    readonly __wbg_networkadmincore_free: (a: number, b: number) => void;
    readonly __wbg_paymentrequestcore_free: (a: number, b: number) => void;
    readonly __wbg_receivewatchcore_free: (a: number, b: number) => void;
    readonly __wbg_rpcpoolcore_free: (a: number, b: number) => void;
    readonly __wbg_sendcore_free: (a: number, b: number) => void;
    readonly __wbg_sessioncore_free: (a: number, b: number) => void;
    readonly __wbg_signrequestcore_free: (a: number, b: number) => void;
    readonly __wbg_tokentrustcore_free: (a: number, b: number) => void;
    readonly __wbg_txtrackercore_free: (a: number, b: number) => void;
    readonly abiEncodeAddress: (a: number, b: number) => [number, number, number, number];
    readonly abiEncodeBytes32: (a: number, b: number) => [number, number, number, number];
    readonly abiEncodeUint256: (a: number, b: number) => [number, number, number, number];
    readonly accountAfterMigration: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly accountAnnotateRecord: (a: number, b: number, c: number, d: number) => [number, number];
    readonly accountKeysState: (a: number, b: number) => [number, number];
    readonly accountRecordStep: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly accountRpIdOfSigners: (a: number, b: number, c: number, d: number) => [number, number];
    readonly accountSigners: (a: number, b: number, c: number, d: number) => [number, number];
    readonly accountWithActivation: (a: number, b: number, c: number, d: number) => [number, number];
    readonly accountWithCredential: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly accountWithCurrent: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly accountWithDeploymentBlock: (a: number, b: number, c: number) => [number, number];
    readonly accountWithIdentity: (a: number, b: number, c: number, d: number) => [number, number];
    readonly accountWithRecord: (a: number, b: number, c: number, d: number) => [number, number];
    readonly activateCard: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly activationCall: (a: number, b: number) => [number, number];
    readonly activationFromAnswer: (a: number, b: number) => [number, number];
    readonly activationFromAnswers: (a: number, b: number) => [number, number];
    readonly activationFromCode: (a: number, b: number) => [number, number];
    readonly activationGateView: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly activationSubmitGate: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly activityfeedcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly activityfeedcore_new: () => number;
    readonly activityfeedcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly activityfeedcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly activityfeedcore_view: (a: number) => [number, number, number, number];
    readonly addressEntry: (a: number, b: number) => [number, number];
    readonly amountTextCaret: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly amountTextClean: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number];
    readonly approvalguardcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly approvalguardcore_new: () => number;
    readonly approvalguardcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly approvalguardcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly approvalguardcore_view: (a: number) => [number, number, number, number];
    readonly assertionSignedBy: (a: number, b: number, c: number, d: number) => number;
    readonly attestDappMessageHash: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly attestDappSafeOpHash: (a: number, b: number, c: number, d: number, e: bigint) => [number, number, number, number];
    readonly attestReviewedSafeOpHash: (a: number, b: number, c: number, d: number, e: bigint) => [number, number, number, number];
    readonly attestSafeMessageHash: (a: number, b: number, c: bigint, d: number, e: number) => [number, number, number, number];
    readonly attestSafeOpHash: (a: number, b: number, c: number, d: number, e: bigint) => [number, number, number, number];
    readonly balanceChainReadDeadlineMs: () => number;
    readonly balanceReadPlan: (a: number, b: number, c: number) => [number, number, number, number];
    readonly balancedashboardcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly balancedashboardcore_new: () => number;
    readonly balancedashboardcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly balancedashboardcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly balancedashboardcore_view: (a: number) => [number, number, number, number];
    readonly batchimportcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly batchimportcore_new: () => number;
    readonly batchimportcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly batchimportcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly batchimportcore_view: (a: number) => [number, number, number, number];
    readonly builtinNetworkDisplayName: (a: number) => [number, number];
    readonly builtinNetworkIds: () => [number, number];
    readonly builtinRpcUrls: (a: number) => [number, number];
    readonly bundlerQuoteCacheable: (a: number, b: number) => number;
    readonly canonicalizeSignature: (a: number, b: number) => [number, number, number, number];
    readonly ceremonyRoute: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly chainLogoAsset: (a: number) => [number, number];
    readonly chainMark: (a: number, b: number, c: number) => any;
    readonly checksumAddress: (a: number, b: number) => [number, number, number, number];
    readonly classifyRelayRejection: (a: number, b: number) => [number, number];
    readonly clearsigningcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly clearsigningcore_new: () => number;
    readonly clearsigningcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly clearsigningcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly clearsigningcore_view: (a: number) => [number, number, number, number];
    readonly computeSafeAddress: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly computeSafeAddressMulti: (a: number, b: number) => [number, number, number];
    readonly computeSelector: (a: number, b: number) => [number, number, number, number];
    readonly computeSplitterAddress: (a: number, b: number) => [number, number, number, number];
    readonly computeWebauthnSignerAddress: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly confirmAgainWindowMs: () => number;
    readonly confirmFeeRow: (a: number, b: number) => [number, number];
    readonly create2Address: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly createwalletcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly createwalletcore_new: () => number;
    readonly createwalletcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly createwalletcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly createwalletcore_view: (a: number) => [number, number, number, number];
    readonly currencyFractionDigits: (a: number, b: number) => number;
    readonly cutTokenAmount: (a: number, b: number) => [number, number];
    readonly dappAddChainAsk: (a: number, b: number, c: number) => [number, number];
    readonly dappAddOutcomeError: (a: number, b: number, c: number) => [number, number];
    readonly dappOriginLock: (a: number, b: number) => [number, number];
    readonly dappReceiptWaitMs: (a: number) => number;
    readonly dappRequestCalls: (a: number, b: number, c: number, d: number) => [number, number];
    readonly dappRequestDisplay: (a: number, b: number, c: number, d: number) => [number, number];
    readonly dappRpcCallsStatus: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number];
    readonly dappRpcCallsStatusId: (a: number, b: number) => [number, number];
    readonly dappRpcCapabilities: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly dappRpcClassify: (a: number, b: number) => [number, number];
    readonly dapppermissionscore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly dapppermissionscore_new: () => number;
    readonly dapppermissionscore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly dapppermissionscore_skip_unchanged_views: (a: number, b: number) => void;
    readonly dapppermissionscore_view: (a: number) => [number, number, number, number];
    readonly dappsessioncore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly dappsessioncore_new: () => number;
    readonly dappsessioncore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly dappsessioncore_skip_unchanged_views: (a: number, b: number) => void;
    readonly dappsessioncore_view: (a: number) => [number, number, number, number];
    readonly decodeCalldata: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly deploymentBlockStep: (a: number, b: number, c: number, d: number) => [number, number];
    readonly derSignatureToRawLowS: (a: number, b: number) => [number, number, number, number];
    readonly displayRateFromRoundData: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly displaycurrencycore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly displaycurrencycore_new: () => number;
    readonly displaycurrencycore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly displaycurrencycore_skip_unchanged_views: (a: number, b: number) => void;
    readonly displaycurrencycore_view: (a: number) => [number, number, number, number];
    readonly dpermSettleOnClose: () => [number, number];
    readonly dummySignature: (a: number, b: number) => [number, number, number, number];
    readonly encodeSplitterDeployCall: (a: number, b: number) => [number, number, number, number];
    readonly encodeType: (a: number, b: number) => [number, number, number, number];
    readonly ensNamehash: (a: number, b: number) => [number, number];
    readonly ensReverseNode: (a: number, b: number) => [number, number, number, number];
    readonly extcachecore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly extcachecore_new: () => number;
    readonly extcachecore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly extcachecore_skip_unchanged_views: (a: number, b: number) => void;
    readonly extcachecore_view: (a: number) => [number, number, number, number];
    readonly extractAttestationPublicKey: (a: number, b: number) => [number, number, number];
    readonly feeEstimateGasOutcome: (a: number, b: number) => [number, number];
    readonly feeFailureReasonKey: (a: number, b: number) => [number, number];
    readonly feeFigure: (a: number, b: number, c: number, d: number) => [number, number];
    readonly feeQuoteDeadlineMs: () => number;
    readonly feeRequoteDelayMs: (a: number, b: number, c: number) => number;
    readonly feeRequoteTimeoutMs: () => number;
    readonly feepolicycore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly feepolicycore_new: () => number;
    readonly feepolicycore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly feepolicycore_skip_unchanged_views: (a: number, b: number) => void;
    readonly feepolicycore_view: (a: number) => [number, number, number, number];
    readonly feespeedcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly feespeedcore_new: () => number;
    readonly feespeedcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly feespeedcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly feespeedcore_view: (a: number) => [number, number, number, number];
    readonly feetierprefcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly feetierprefcore_new: () => number;
    readonly feetierprefcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly feetierprefcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly feetierprefcore_view: (a: number) => [number, number, number, number];
    readonly fiatSymbol: (a: number, b: number, c: number, d: number) => [number, number];
    readonly formatRelativeTime: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => [number, number, number, number];
    readonly formatSignedTokenAmount: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly fromBase64Url: (a: number, b: number) => [number, number, number, number];
    readonly fromHex: (a: number, b: number) => [number, number, number, number];
    readonly functionSelector: (a: number, b: number) => [number, number, number, number];
    readonly gasSignalsCacheable: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly handoffFeeRow: (a: number, b: number, c: number, d: number) => [number, number];
    readonly hashTypedData: (a: number, b: number) => [number, number, number, number];
    readonly holdToConfirmMs: () => number;
    readonly i18nEndonym: (a: number, b: number) => [number, number];
    readonly i18nInterpolate: (a: number, b: number, c: number) => [number, number, number, number];
    readonly i18nPluralSuffix: (a: number, b: number, c: number) => [number, number];
    readonly i18nPluralSuffixLegacy: (a: number) => [number, number];
    readonly i18nPluralSuffixes: (a: number, b: number) => [number, number];
    readonly i18nPluralSuffixesLegacy: () => [number, number];
    readonly i18nResolveLocale: (a: number, b: number) => [number, number];
    readonly i18nSupportedLanguages: () => [number, number];
    readonly i18nSystemLanguage: (a: number, b: number) => [number, number];
    readonly i18nTextDirection: (a: number, b: number) => [number, number];
    readonly i18n_changeLanguage: (a: number, b: number, c: number) => any;
    readonly i18n_dir: (a: number) => [number, number];
    readonly i18n_exists: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly i18n_language: (a: number) => [number, number];
    readonly i18n_loadCatalog: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly i18n_new: (a: number, b: number) => [number, number, number];
    readonly i18n_newWithLegacyPlurals: (a: number, b: number) => [number, number, number];
    readonly i18n_releaseCatalog: (a: number, b: number, c: number) => number;
    readonly i18n_residentBytes: (a: number) => number;
    readonly i18n_residentLocales: (a: number) => [number, number];
    readonly i18n_t: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly i18n_tFirst: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly identiconDataUri: (a: number, b: number) => [number, number, number, number];
    readonly identiconMakeHash: (a: number, b: number) => [number, number];
    readonly identiconNormalizeSeed: (a: number, b: number) => [number, number];
    readonly identiconParams: (a: number, b: number) => [number, number, number];
    readonly identiconSvg: (a: number, b: number) => [number, number, number, number];
    readonly identiconSvgCircular: (a: number, b: number) => [number, number, number, number];
    readonly inFlightOps: (a: number, b: number) => [number, number];
    readonly incomingNextScanMs: (a: number, b: number) => number;
    readonly incomingScanPlan: (a: number, b: number) => [number, number];
    readonly incomingScanWindows: (a: number, b: number) => [number, number];
    readonly initCodeForAccount: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly intentBaseline: (a: number, b: number, c: number, d: number) => [number, number];
    readonly intentCheck: (a: number, b: number) => [number, number];
    readonly intentExamine: (a: number, b: number, c: number, d: number) => [number, number];
    readonly intentVerdict: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly intentWorldNeeds: (a: number, b: number) => [number, number];
    readonly isLocalhostHttp: (a: number, b: number) => number;
    readonly keccak256: (a: number, b: number) => [number, number];
    readonly keyChangeBuild: (a: number, b: number) => [number, number];
    readonly keyMethodWords: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly landingPace: (a: number, b: number, c: number, d: number) => [number, number];
    readonly launchAnimationDue: (a: number, b: number, c: number, d: number) => number;
    readonly launchAnimationStorageKey: () => [number, number];
    readonly logincore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly logincore_new: () => number;
    readonly logincore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly logincore_skip_unchanged_views: (a: number, b: number) => void;
    readonly logincore_view: (a: number) => [number, number, number, number];
    readonly mOfNAccount: (a: number, b: number, c: number) => [number, number, number, number];
    readonly managetokenscore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly managetokenscore_new: () => number;
    readonly managetokenscore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly managetokenscore_skip_unchanged_views: (a: number, b: number) => void;
    readonly managetokenscore_view: (a: number) => [number, number, number, number];
    readonly markMissTtlMs: (a: number, b: number, c: number) => number;
    readonly maskedAmount: (a: number, b: number) => [number, number];
    readonly matchSelector: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly messageSignature: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number, number, number];
    readonly minGasPriceWei: (a: number) => [number, number];
    readonly networkChainIsTestnet: (a: number, b: number, c: number) => number;
    readonly networkDescribeForm: () => [number, number];
    readonly networkDescribeIssues: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number];
    readonly networkOwnersStep: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly networkSpaceChainIds: (a: number, b: number, c: number, d: number) => [number, number];
    readonly networkSpaceRead: (a: number, b: number) => [number, number];
    readonly networkSpaceShowsFiat: (a: number, b: number) => number;
    readonly networkUpdatePlan: (a: number, b: number) => [number, number];
    readonly networkadmincore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly networkadmincore_new: () => number;
    readonly networkadmincore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly networkadmincore_skip_unchanged_views: (a: number, b: number) => void;
    readonly networkadmincore_view: (a: number) => [number, number, number, number];
    readonly ownKeyChange: (a: number, b: number, c: number, d: number) => number;
    readonly parentSafeCheck: (a: number, b: number) => [number, number];
    readonly parsePublicKey: (a: number, b: number) => [number, number, number];
    readonly parseUserOpStatus: (a: number, b: number) => [number, number];
    readonly passkeyCeremonyEnd: (a: number, b: number, c: number) => [number, number];
    readonly passkeyDirectoryEntry: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number];
    readonly passkeyDirectoryUrl: (a: number, b: number, c: number, d: number) => [number, number];
    readonly passkeyErrorWords: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly passkeyErrorWordsOn: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number];
    readonly passkeyFallbackIconDataUri: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => [number, number];
    readonly passkeyProviderIconDataUri: (a: number, b: number, c: number) => [number, number];
    readonly passkeyProviderName: (a: number, b: number) => [number, number];
    readonly passkeySignTimeoutMs: () => number;
    readonly paymentrequestcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly paymentrequestcore_new: () => number;
    readonly paymentrequestcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly paymentrequestcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly paymentrequestcore_view: (a: number) => [number, number, number, number];
    readonly preActivation: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly prefsMigrations: (a: number, b: number) => [number, number];
    readonly prefsRead: (a: number, b: number) => [number, number];
    readonly priceFeedAsset: (a: number, b: number, c: number) => [number, number];
    readonly priceFeeds: () => [number, number];
    readonly priceFromRound: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly priceFromRoundData: (a: number, b: number, c: number, d: number, e: number) => [number, number];
    readonly productionWriteVerdict: (a: number, b: number) => [number, number];
    readonly publicRpcUrls: (a: number) => [number, number];
    readonly qrMatrix: (a: number, b: number, c: number) => [number, number];
    readonly receiveStanding: (a: number, b: number) => [number, number];
    readonly receivewatchcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly receivewatchcore_new: () => number;
    readonly receivewatchcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly receivewatchcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly receivewatchcore_view: (a: number) => [number, number, number, number];
    readonly recoverPublicKeyFromAssertions: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => [number, number, number];
    readonly registryResolveConfirmStep: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly relyingPartyJson: (a: number, b: number) => [number, number];
    readonly resolvedNameStep: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number];
    readonly retiredNetworksSettle: (a: number, b: number, c: number, d: number) => [number, number];
    readonly rpcCorroboratedEnvelope: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly rpcEarlyVerdict: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly rpcIsHedgedRead: (a: number, b: number, c: number, d: number) => number;
    readonly rpcNodeStanding: (a: number, b: number, c: number) => [number, number];
    readonly rpcOwnOnlyPool: (a: number, b: number, c: number) => [number, number];
    readonly rpcReadTimeoutMs: () => number;
    readonly rpcpoolcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly rpcpoolcore_new: () => number;
    readonly rpcpoolcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly rpcpoolcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly rpcpoolcore_view: (a: number) => [number, number, number, number];
    readonly safeProxyRuntimeCode: () => [number, number, number, number];
    readonly sendEstimateFailureBodyKey: (a: number, b: number) => [number, number];
    readonly sendcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly sendcore_new: () => number;
    readonly sendcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly sendcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly sendcore_view: (a: number) => [number, number, number, number];
    readonly serviceDefaults: () => [number, number];
    readonly sessioncore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly sessioncore_new: () => number;
    readonly sessioncore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly sessioncore_skip_unchanged_views: (a: number, b: number) => void;
    readonly sessioncore_view: (a: number) => [number, number, number, number];
    readonly sha256: (a: number, b: number) => [number, number];
    readonly shortAddress: (a: number, b: number) => [number, number];
    readonly shownNetworksSettle: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signAnswered: (a: number, b: number) => [number, number];
    readonly signConfirmState: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => [number, number];
    readonly signEndingOf: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly signEndingState: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly signErrorWords: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signMessageHash: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisAccept: (a: number, b: number) => [number, number, number, number];
    readonly signThisAcceptCreate: (a: number, b: number) => [number, number, number, number];
    readonly signThisAcceptDiscovery: (a: number, b: number) => [number, number, number, number];
    readonly signThisAccountAfterFlow: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisCameraRequestFile: (a: number, b: number) => [number, number, number, number];
    readonly signThisCeremonyRequest: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly signThisEndpointAdd: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisEndpointAdmit: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisEndpointCheckUrls: (a: number, b: number) => [number, number];
    readonly signThisEndpointDefault: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisEndpointRemove: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisEndpointRows: (a: number, b: number, c: number, d: number) => [number, number];
    readonly signThisEndpoints: (a: number, b: number) => [number, number];
    readonly signThisEndpointsKey: () => [number, number];
    readonly signThisExtensionAdmit: (a: number, b: number) => [number, number];
    readonly signThisPasteRequestText: (a: number, b: number) => [number, number, number, number];
    readonly signThisPins: () => [number, number];
    readonly signThisReadCameraAnswer: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly signThisReadPasteAnswer: (a: number, b: number) => [number, number, number, number];
    readonly signThisSignatureRequest: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly signatureProgress: (a: number, b: number) => [number, number];
    readonly signedAmountText: (a: number, b: number, c: number) => [number, number];
    readonly signingPlan: (a: number, b: number) => [number, number];
    readonly signingRoute: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number];
    readonly signrequestcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly signrequestcore_new: () => number;
    readonly signrequestcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly signrequestcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly signrequestcore_view: (a: number) => [number, number, number, number];
    readonly simOutcome: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly siteLabel: (a: number, b: number, c: number, d: number) => [number, number];
    readonly siteStartChain: (a: number, b: number, c: number) => number;
    readonly siteStartChainFor: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly storageBytesDisplay: (a: number) => [number, number];
    readonly storageIsCacheKey: (a: number, b: number) => number;
    readonly storageIsOurs: (a: number, b: number) => number;
    readonly storageIsRetiredKey: (a: number, b: number) => number;
    readonly storageItemOfKey: (a: number, b: number) => [number, number];
    readonly storageItems: () => [number, number];
    readonly storageRecordsIn: (a: number, b: number) => number;
    readonly storedAccountsRead: (a: number, b: number) => [number, number];
    readonly storedAccountsRemove: (a: number, b: number, c: number, d: number) => [number, number];
    readonly storedAccountsUpsert: (a: number, b: number, c: number, d: number) => [number, number];
    readonly toBase64Url: (a: number, b: number) => [number, number];
    readonly toHex: (a: number, b: number, c: number) => [number, number];
    readonly toQuantity: (a: number, b: number) => [number, number, number, number];
    readonly tokenMark: (a: number, b: number, c: number, d: number, e: number) => any;
    readonly tokenProvenance: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number];
    readonly tokentrustcore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly tokentrustcore_new: () => number;
    readonly tokentrustcore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly tokentrustcore_skip_unchanged_views: (a: number, b: number) => void;
    readonly tokentrustcore_view: (a: number) => [number, number, number, number];
    readonly transportOutcomeOf: (a: number, b: number) => [number, number];
    readonly txtrackercore_dispatch: (a: number, b: number, c: number) => [number, number, number, number];
    readonly txtrackercore_new: () => number;
    readonly txtrackercore_resolve_effect: (a: number, b: bigint, c: number, d: number) => [number, number, number, number];
    readonly txtrackercore_skip_unchanged_views: (a: number, b: number) => void;
    readonly txtrackercore_view: (a: number) => [number, number, number, number];
    readonly typedDataDocument: (a: number, b: number, c: number, d: number) => [number, number];
    readonly typicalInclusionSeconds: (a: number) => number;
    readonly userOpEstimateFailure: (a: number, b: number) => [number, number];
    readonly userOpEventTopic: () => [number, number];
    readonly userOpExpiredDetail: () => [number, number];
    readonly userOpGasLimits: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => [number, number, number, number];
    readonly userOpHash: (a: number, b: number, c: bigint) => [number, number, number, number];
    readonly userOpNonceUsedDetail: () => [number, number];
    readonly userOpNotSentDetail: () => [number, number];
    readonly userOpPreviousPendingDetail: () => [number, number];
    readonly userOpRefusedDappDetail: () => [number, number];
    readonly userOpStatusMethod: () => [number, number];
    readonly userOpSubmitStep: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number, number];
    readonly userOpValidityWindow: (a: number) => [number, number];
    readonly userOpValidityWindowFor: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly validateClientData: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly venueBlockLine: (a: number, b: number) => [number, number];
    readonly verifiedNameStep: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number];
    readonly walletKeysStep: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => [number, number];
    readonly webRelyingPartyId: (a: number, b: number) => [number, number];
    readonly webauthnSigningHash: (a: number, b: number, c: number, d: number) => [number, number];
    readonly feeSignalsCacheTtlMs: () => number;
    readonly rpcHedgeAfterMs: () => number;
    readonly userOpWriteAheadWaitMs: () => number;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_drop_slice: (a: number, b: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
