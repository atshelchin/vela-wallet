//! Spec 112 — an account's keys can change, and its threshold can be more
//! than one.
//!
//! Everything here is pure: it takes what the chain said
//! ([`crate::safe_config`]'s record and network readings) and what the
//! person's passkeys answered, and says what to sign, what to send and what
//! is refused. Five parts:
//!
//! - **m signatures** (K8): Safe's own encoding — m static parts sorted by
//!   verifier ascending, each `r = verifier, s = offset of its dynamic part,
//!   v = 0`, then the m dynamic parts in the same order. For an operation
//!   (with the 12-byte validity window in front), an EIP-1271 message, and —
//!   through `user_op::erc6492_wrap` — an undeployed account's message. The
//!   gas-estimation dummy has the same shape. [`signature_progress`] collects
//!   k of m checked assertions and says which keys are still missing.
//! - **Key changes** (K4, K11): add a key (`createSigner` +
//!   `addOwnerWithThreshold`), remove one (`removeOwner` with Safe's linked
//!   list `prevOwner`), replace one (`createSigner` + `swapOwner`), change m.
//!   CALLs only, never a write to the shared signer, and the checks: 1 ≤ m ≤ n
//!   ≤ 7 and at least m keys Vela can sign with remain.
//! - **The update plan** (K5–K7): per network, in step, needs updating (the
//!   self-calls that reach Ethereum's current set, signed by that network's
//!   keys), or needs deploying and updating (the founding `initCode` and the
//!   same self-calls, signed by the founding keys).
//! - **The validity window** (K10).
//! - **Which calls are the wallet's own key change** ([`own_key_change`]):
//!   dApps never get here — `app::self_call_guard` keeps refusing every one of
//!   these self-calls from a site; only the wallet's Keys screen builds them,
//!   through this module, and only this module's checker vouches for them.

use serde::{Deserialize, Serialize};

use crate::error::CoreError;
use crate::primitives::{self, abi_encode_address, function_selector, keccak256};
use crate::safe;
use crate::safe_config::{
    founding_owner_addresses, proxy_of_key, AccountRecord, FoundingSet, NetworkReading, Owner,
    OwnerKind, OwnerSet, SENTINEL,
};
use crate::user_op;

#[cfg(feature = "bindings")]
use ts_rs::TS;

/// `addOwnerWithThreshold(address,uint256)`.
pub const ADD_OWNER_SELECTOR: &str = "0x0d582f13";
/// `removeOwner(address,address,uint256)`.
pub const REMOVE_OWNER_SELECTOR: &str = "0xf8dc5dd9";
/// `swapOwner(address,address,address)`.
pub const SWAP_OWNER_SELECTOR: &str = "0xe318b52b";
/// `changeThreshold(uint256)`.
pub const CHANGE_THRESHOLD_SELECTOR: &str = "0x694e80c3";
/// `createSigner(uint256,uint256,uint176)` on SafeWebAuthnSignerFactory.
pub const CREATE_SIGNER_SELECTOR: &str = "0x0d2f0489";

/// K10: the longest an operation of an m > 1 account stays valid — one day,
/// for collecting signatures from several devices or people. m = 1 keeps
/// `user_op::SAFE_OP_LIFETIME_SECS` (30 minutes).
pub const MULTI_SIGNATURE_LIFETIME_MAX_SECS: u64 = 86_400;

// ---------------------------------------------------------------------------
// m signatures (K8)
// ---------------------------------------------------------------------------

/// One owner's contract signature: the verifier (the owner address) and its
/// dynamic payload, `abi.encode(bytes authenticatorData, string
/// clientDataFields, uint256 r, uint256 s)` for a WebAuthn signer.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignaturePart {
    pub verifier: String,
    pub data: Vec<u8>,
}

fn verifier_bytes(verifier: &str) -> Result<[u8; 20], CoreError> {
    let parsed = primitives::parse_address(verifier)?;
    let mut out = [0u8; 20];
    out.copy_from_slice(parsed.as_slice());
    Ok(out)
}

/// Safe's contract signatures for `parts` (Safe v1.4.1 `checkNSignatures`):
/// the static parts sorted by verifier ascending — `r` the verifier, `s` the
/// offset of its dynamic part from the start of the signatures, `v` 0 — then
/// each dynamic part, `length ‖ data`, in the same order. One part is
/// `verifier ‖ 65 ‖ 00 ‖ length ‖ data`, the historical encoding byte for
/// byte.
///
/// # Errors
/// No part, two parts for one verifier (Safe requires strictly ascending
/// owners, GS026), or a verifier that is not an address.
pub fn encode_contract_signatures(parts: &[SignaturePart]) -> Result<Vec<u8>, CoreError> {
    if parts.is_empty() {
        return Err(CoreError::InvalidSignature(
            "at least one signature is needed".to_owned(),
        ));
    }
    let mut sorted: Vec<([u8; 20], &SignaturePart)> = parts
        .iter()
        .map(|p| Ok((verifier_bytes(&p.verifier)?, p)))
        .collect::<Result<_, CoreError>>()?;
    sorted.sort_by_key(|a| a.0);
    if sorted.windows(2).any(|w| w[0].0 == w[1].0) {
        return Err(CoreError::InvalidSignature(
            "two signatures from one verifier".to_owned(),
        ));
    }
    let mut statics = Vec::with_capacity(65 * sorted.len());
    let mut dynamics = Vec::new();
    let mut offset = 65 * sorted.len();
    for (verifier, part) in &sorted {
        let mut r = vec![0u8; 12];
        r.extend_from_slice(verifier);
        statics.extend(r);
        statics.extend(word(offset as u128));
        statics.push(0);
        dynamics.extend(word(part.data.len() as u128));
        dynamics.extend_from_slice(&part.data);
        offset += 32 + part.data.len();
    }
    statics.extend(dynamics);
    Ok(statics)
}

fn word(value: u128) -> Vec<u8> {
    let mut out = vec![0u8; 16];
    out.extend(value.to_be_bytes());
    out
}

/// `validAfter(6) ‖ validUntil(6)`, big-endian — what Safe4337Module slices
/// off the front of `userOp.signature`.
///
/// # Errors
/// A bound that does not fit `uint48`.
pub fn window_prefix(valid_after: u64, valid_until: u64) -> Result<Vec<u8>, CoreError> {
    if valid_after > user_op::UINT48_MAX || valid_until > user_op::UINT48_MAX {
        return Err(CoreError::InvalidQuantity(
            "validity window does not fit uint48".to_owned(),
        ));
    }
    let mut out = valid_after.to_be_bytes()[2..].to_vec();
    out.extend(&valid_until.to_be_bytes()[2..]);
    Ok(out)
}

/// A WebAuthn signature part for `verifier`.
///
/// # Errors
/// `r` or `s` not 32 bytes.
pub fn webauthn_part(
    authenticator_data: &[u8],
    client_data_fields: &str,
    r: &[u8],
    s: &[u8],
    verifier: &str,
) -> Result<SignaturePart, CoreError> {
    Ok(SignaturePart {
        verifier: verifier.to_owned(),
        data: user_op::abi_encode_webauthn_sig(authenticator_data, client_data_fields, r, s)?,
    })
}

/// The verifier of `key` (normalised `04‖x‖y`) among `signers`: the shared
/// signer when `key` is its key, else the key's signer proxy — only when that
/// verifier is an owner there. `None`: this key cannot sign for that set.
#[must_use]
pub fn verifier_of(signers: &OwnerSet, key: &str) -> Option<String> {
    signers
        .owners
        .iter()
        .find(|o| o.signable() && o.key.as_deref() == Some(key))
        .map(|o| o.address.clone())
}

/// What the signature is for, and so what goes around the m parts.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum SignatureUse {
    /// A user operation: the parts follow `validAfter ‖ validUntil`; the
    /// challenge is the SafeOp hash.
    UserOperation {
        #[cfg_attr(feature = "bindings", ts(type = "number"))]
        valid_after: u64,
        #[cfg_attr(feature = "bindings", ts(type = "number"))]
        valid_until: u64,
    },
    /// An EIP-1271 message: the parts alone; the challenge is the SafeMessage
    /// hash. (An undeployed account's is then wrapped by ERC-6492.)
    SafeMessage,
}

/// One passkey's answer, as SignThis returned it (SIGNTHIS-PROTOCOL-001
/// §4.3 having accepted it), with the key it was made with.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct CollectedAssertion {
    /// The signing key, uncompressed `04‖x‖y` hex.
    pub public_key_hex: String,
    /// Hex.
    pub authenticator_data: String,
    /// Hex of the UTF-8 clientDataJSON.
    pub client_data_json: String,
    /// Hex of the DER signature, as the authenticator returned it.
    pub signature_der: String,
}

/// Why one collected assertion is not used.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum AssertionRefusal {
    /// Not hex, not a P-256 key, not a DER signature, or a clientDataJSON
    /// whose form the contracts cannot rebuild.
    Malformed,
    /// Its challenge is not this operation's or message's.
    OtherChallenge,
    /// The signature does not verify under the key.
    BadSignature,
    /// The key is not one that can sign for this network's owners.
    NotASigner,
    /// That key's signature is already collected.
    Duplicate,
}

/// What [`signature_progress`] is asked.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SignatureRequest {
    /// What the signature is for.
    #[serde(rename = "use")]
    pub use_: SignatureUse,
    /// The 32-byte challenge, hex: the SafeOp hash or the SafeMessage hash.
    pub challenge: String,
    /// The owners and threshold that will check it: the network's current
    /// set, or — for an operation that deploys the account — the founding set
    /// (`founding_signers`).
    pub signers: OwnerSet,
    pub assertions: Vec<CollectedAssertion>,
}

/// k of m: what is collected, what is missing, and — once m are in — the
/// signature.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SignatureProgress {
    /// m.
    pub threshold: u32,
    /// k: the accepted signatures, at most m counted.
    pub collected: u32,
    /// The keys that signed, in the order collected.
    pub signed_keys: Vec<String>,
    /// The keys that can still sign — what the next SignThis request lists
    /// in `params.credentials` (K9).
    pub missing_keys: Vec<String>,
    /// `0x` hex: the operation's `signature` (window included) or the
    /// EIP-1271 signature, when k = m. Exactly m parts: Safe4337Module refuses
    /// a signature longer than its threshold needs.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub signature: Option<String>,
    /// Assertions not used, by their index in the request.
    pub refused: Vec<RefusedAssertion>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct RefusedAssertion {
    pub index: u32,
    pub reason: AssertionRefusal,
}

fn check_assertion(
    request: &SignatureRequest,
    challenge: &[u8],
    a: &CollectedAssertion,
) -> Result<(String, SignaturePart), AssertionRefusal> {
    use p256::ecdsa::signature::hazmat::PrehashVerifier as _;
    let key = crate::safe_config::normalized_key(&a.public_key_hex);
    let hex = |s: &str| primitives::from_hex(s.trim()).map_err(|_| AssertionRefusal::Malformed);
    let auth = hex(&a.authenticator_data)?;
    let client = hex(&a.client_data_json)?;
    let der = hex(&a.signature_der)?;
    crate::webauthn::validate_client_data(crate::ClientDataKind::Get, &client, &auth)
        .map_err(|_| AssertionRefusal::Malformed)?;
    let wanted = format!(
        "{{\"type\":\"webauthn.get\",\"challenge\":\"{}\",",
        primitives::to_base64url(challenge)
    );
    if !client.starts_with(wanted.as_bytes()) {
        return Err(AssertionRefusal::OtherChallenge);
    }
    let raw = crate::webauthn::der_signature_to_raw_low_s(&der)
        .map_err(|_| AssertionRefusal::Malformed)?;
    let sec1 = primitives::from_hex(&key).map_err(|_| AssertionRefusal::Malformed)?;
    let verifying = p256::ecdsa::VerifyingKey::from_sec1_bytes(&sec1)
        .map_err(|_| AssertionRefusal::Malformed)?;
    let signature =
        p256::ecdsa::Signature::from_slice(&raw).map_err(|_| AssertionRefusal::Malformed)?;
    let message = crate::webauthn::webauthn_signing_hash(&auth, &client);
    verifying
        .verify_prehash(&message, &signature)
        .map_err(|_| AssertionRefusal::BadSignature)?;
    let verifier = verifier_of(&request.signers, &key).ok_or(AssertionRefusal::NotASigner)?;
    let fields = user_op::extract_client_data_fields(&client);
    if fields.is_empty() {
        return Err(AssertionRefusal::Malformed);
    }
    let part = webauthn_part(&auth, &fields, &raw[..32], &raw[32..], &verifier)
        .map_err(|_| AssertionRefusal::Malformed)?;
    Ok((key, part))
}

/// Spec 112 (K8, K9): the signatures collected so far, each checked — its
/// challenge is this one, it verifies under its key, and its key is one that
/// can sign for `signers` — and, once m are in, the signature itself.
///
/// # Errors
/// A challenge that is not 32 bytes, or a window that does not fit.
pub fn signature_progress(request: &SignatureRequest) -> Result<SignatureProgress, CoreError> {
    let challenge = primitives::from_hex(request.challenge.trim())?;
    if challenge.len() != 32 {
        return Err(CoreError::InvalidSignature(
            "the challenge is 32 bytes".to_owned(),
        ));
    }
    let threshold = request.signers.threshold;
    let mut signed_keys: Vec<String> = Vec::new();
    let mut parts = Vec::new();
    let mut refused = Vec::new();
    for (index, a) in request.assertions.iter().enumerate() {
        let index = u32::try_from(index).unwrap_or(u32::MAX);
        match check_assertion(request, &challenge, a) {
            Ok((key, part)) => {
                if signed_keys.contains(&key) {
                    refused.push(RefusedAssertion {
                        index,
                        reason: AssertionRefusal::Duplicate,
                    });
                } else {
                    signed_keys.push(key);
                    parts.push(part);
                }
            }
            Err(reason) => refused.push(RefusedAssertion { index, reason }),
        }
    }
    let missing_keys: Vec<String> = request
        .signers
        .signable()
        .iter()
        .filter_map(|o| o.key.clone())
        .filter(|k| !signed_keys.contains(k))
        .collect();
    let m = threshold as usize;
    let signature = if m >= 1 && parts.len() >= m {
        let body = encode_contract_signatures(&parts[..m])?;
        let bytes = match request.use_ {
            SignatureUse::UserOperation {
                valid_after,
                valid_until,
            } => {
                let mut out = window_prefix(valid_after, valid_until)?;
                out.extend(body);
                out
            }
            SignatureUse::SafeMessage => body,
        };
        Some(primitives::to_hex(&bytes, true))
    } else {
        None
    };
    Ok(SignatureProgress {
        threshold,
        collected: u32::try_from(parts.len().min(m)).unwrap_or(u32::MAX),
        signed_keys,
        missing_keys,
        signature,
        refused,
    })
}

/// The founding set as the owners that check an operation which deploys the
/// account (K6: validation runs against the owners setup just wrote).
#[must_use]
pub fn founding_signers(founding: &FoundingSet) -> OwnerSet {
    let addresses = founding_owner_addresses(&founding.keys).unwrap_or_default();
    OwnerSet {
        owners: founding
            .keys
            .iter()
            .zip(addresses)
            .enumerate()
            .map(|(i, (key, address))| Owner {
                address,
                kind: if i == 0 {
                    OwnerKind::SharedSigner
                } else {
                    OwnerKind::SignerProxy
                },
                key: Some(key.clone()),
            })
            .collect(),
        threshold: founding.threshold,
    }
}

/// The verifiers the gas-estimation dummy names: m owners Vela can sign with,
/// the shared signer first when it is one (its check reads the key from
/// storage and costs the most), then in `getOwners()` order.
#[must_use]
pub fn dummy_verifiers(signers: &OwnerSet) -> Vec<String> {
    let mut signable: Vec<&Owner> = signers.signable();
    signable.sort_by_key(|o| o.kind != OwnerKind::SharedSigner);
    signable
        .iter()
        .take(signers.threshold as usize)
        .map(|o| o.address.clone())
        .collect()
}

/// A gas-estimation signature with the real one's shape (A.13.6): one part
/// per verifier, each `authenticatorData = SHA-256(rpId) ‖ 05 ‖ 00000000`,
/// `clientDataFields` as given, r = s = 1 — so it verifies nothing; with the
/// zero window in front for an operation. One verifier is the historical
/// dummy byte for byte.
///
/// # Errors
/// As [`encode_contract_signatures`].
pub fn dummy_signature(
    verifiers: &[String],
    rp_id: &str,
    client_data_fields: &str,
    for_operation: bool,
) -> Result<Vec<u8>, CoreError> {
    let mut auth = primitives::sha256(rp_id.as_bytes());
    auth.push(0x05);
    auth.extend([0u8; 4]);
    let mut one = [0u8; 32];
    one[31] = 1;
    let parts = verifiers
        .iter()
        .map(|v| webauthn_part(&auth, client_data_fields, &one, &one, v))
        .collect::<Result<Vec<_>, _>>()?;
    let body = encode_contract_signatures(&parts)?;
    if for_operation {
        let mut out = window_prefix(0, 0)?;
        out.extend(body);
        Ok(out)
    } else {
        Ok(body)
    }
}

// ---------------------------------------------------------------------------
// The validity window (K10)
// ---------------------------------------------------------------------------

/// Spec 112 (K10): `(validAfter, validUntil)` for an operation of an account
/// whose threshold is `threshold`, stamped at `now_ms` (the shell's clock).
/// m = 1: `now + 1800 s`, as always (`lifetime_secs` is not asked).
/// m > 1: `now + lifetime_secs`, at most [`MULTI_SIGNATURE_LIFETIME_MAX_SECS`]
/// and that by default — shown as the deadline. Never an operation that does
/// not expire.
///
/// # Errors
/// m = 0, a lifetime of 0 or past one day, or a clock that gives no time.
pub fn validity_window_for(
    now_ms: f64,
    threshold: u32,
    lifetime_secs: Option<u64>,
) -> Result<(u64, u64), CoreError> {
    if threshold == 0 {
        return Err(CoreError::InvalidQuantity("threshold 0".to_owned()));
    }
    let (after, until) = user_op::validity_window(now_ms);
    if until <= user_op::SAFE_OP_LIFETIME_SECS {
        return Err(CoreError::InvalidQuantity("no clock".to_owned()));
    }
    if threshold == 1 {
        return Ok((after, until));
    }
    let lifetime = lifetime_secs.unwrap_or(MULTI_SIGNATURE_LIFETIME_MAX_SECS);
    if lifetime == 0 || lifetime > MULTI_SIGNATURE_LIFETIME_MAX_SECS {
        return Err(CoreError::InvalidQuantity(format!(
            "an operation stays valid 1 to {MULTI_SIGNATURE_LIFETIME_MAX_SECS} seconds, not {lifetime}"
        )));
    }
    let now = until - user_op::SAFE_OP_LIFETIME_SECS;
    Ok((after, now + lifetime))
}

// ---------------------------------------------------------------------------
// Key changes (K4, K11)
// ---------------------------------------------------------------------------

/// One CALL the account makes (value 0): a self-call to change its owners,
/// or `createSigner` on the signer factory.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct SelfCall {
    /// Lowercase `0x` hex.
    pub to: String,
    /// `0x` hex calldata.
    pub data: String,
}

impl SelfCall {
    /// As a MultiSend leg: a CALL (operation 0), value 0.
    ///
    /// # Errors
    /// Calldata that is not hex.
    pub fn to_multi_send(&self) -> Result<user_op::MultiSendCall, CoreError> {
        Ok(user_op::MultiSendCall {
            to: self.to.clone(),
            value_hex: "0x0".to_owned(),
            data: primitives::from_hex(&self.data)?,
        })
    }
}

/// A change the Keys screen asks for (K11). Keys are uncompressed `04‖x‖y`
/// hex; owners are addresses as `getOwners()` lists them.
///
/// Spec 114 (C2): a new key names its rpId (`rp_id`), which must be the
/// wallet's ([`AccountRecord::rp_id`]): a wallet's keys are of one rpId,
/// never mixed. Absent on both sides (a record and a key that name none, as
/// before C1) the change is not judged by rpId.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum KeyChange {
    /// A new P-256 key, through its own signer proxy, and the threshold after.
    AddKey {
        key: String,
        threshold: u32,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        rp_id: Option<String>,
    },
    /// An owner removed, and the threshold after.
    RemoveKey {
        owner: String,
        threshold: u32,
    },
    /// An owner replaced by a new key's signer proxy, in its place.
    ReplaceKey {
        owner: String,
        key: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        rp_id: Option<String>,
    },
    ChangeThreshold {
        threshold: u32,
    },
    /// Spec 114 (C3): every key of the wallet replaced by `keys`, all of
    /// `rp_id` (another rpId than the wallet's), and m set to `threshold` —
    /// one operation, signed by m of the keys it replaces. Each new key gets
    /// its own signer proxy; then every old owner is removed. Each network is
    /// all-old or all-new at every moment.
    MigrateRpId {
        keys: Vec<String>,
        threshold: u32,
        rp_id: String,
    },
}

/// Why a change is refused (K11).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum KeyChangeRefusal {
    /// The account is not saved to Ethereum: every change is made there first
    /// (D3, K5).
    NotSavedOnEthereum,
    /// Not a P-256 key.
    InvalidKey,
    /// That key is already one of the account's keys.
    KeyAlreadyAdded,
    /// That address is not an owner.
    NotAnOwner,
    /// m would be 0.
    ThresholdTooLow,
    /// m would be more than the keys.
    ThresholdTooHigh,
    /// More than seven keys.
    TooManyKeys,
    /// Fewer than m keys Vela can sign with would remain.
    TooFewKeys,
    /// The change changes nothing.
    NoChange,
    /// Spec 114 (C2): the new key is of another rpId than the wallet's keys —
    /// a wallet's keys are of one rpId, never mixed.
    MixedRpIds,
    /// Spec 114 (C3): a migration of a wallet whose keys' rpId this device
    /// does not know.
    RpIdUnknown,
}

impl KeyChangeRefusal {
    /// The corpus key the refusal is said in (`keyChange.refused.*`).
    #[must_use]
    pub const fn reason_key(self) -> &'static str {
        match self {
            Self::NotSavedOnEthereum => "keyChange.refused.notSavedOnEthereum",
            Self::InvalidKey => "keyChange.refused.invalidKey",
            Self::KeyAlreadyAdded => "keyChange.refused.keyAlreadyAdded",
            Self::NotAnOwner => "keyChange.refused.notAnOwner",
            Self::ThresholdTooLow => "keyChange.refused.thresholdTooLow",
            Self::ThresholdTooHigh => "keyChange.refused.thresholdTooHigh",
            Self::TooManyKeys => "keyChange.refused.tooManyKeys",
            Self::TooFewKeys => "keyChange.refused.tooFewKeys",
            Self::NoChange => "keyChange.refused.noChange",
            Self::MixedRpIds => "keyChange.refused.mixedRpIds",
            Self::RpIdUnknown => "keyChange.refused.rpIdUnknown",
        }
    }
}

/// A built change: the self-calls for Ethereum (chain 1, K5), and the owners
/// and threshold they leave (and, spec 114, the rpId of their keys).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct KeyChangePlan {
    /// Always [`crate::safe_config::CONFIG_CHAIN_ID`]: a change is built for
    /// Ethereum first; every other network follows it ([`plan_updates`]).
    pub chain_id: u32,
    pub calls: Vec<SelfCall>,
    /// The current set once the calls ran (`getOwners()` order).
    pub resulting: OwnerSet,
    /// m before the change — the signatures this change needs on Ethereum.
    pub signatures_needed: u32,
    /// Spec 114 (C2): the rpId of the keys that sign this change (the
    /// current set's), when the record names it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub signers_rp_id: Option<String>,
    /// Spec 114 (C2): the rpId of the resulting set's keys, when known — a
    /// migration's target, else the wallet's own.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "bindings", ts(optional))]
    pub resulting_rp_id: Option<String>,
}

/// An rpId as compared: trimmed, lowercase; empty reads as none.
fn rp_norm(rp: Option<&str>) -> Option<String> {
    rp.map(|r| r.trim().to_ascii_lowercase())
        .filter(|r| !r.is_empty())
}

fn lower(address: &str) -> String {
    address.trim().to_ascii_lowercase()
}

fn address_word(address: &str) -> Result<Vec<u8>, CoreError> {
    abi_encode_address(address)
}

fn call(to: &str, selector_sig: &str, args: &[Vec<u8>]) -> Result<SelfCall, CoreError> {
    let mut data = function_selector(selector_sig)?;
    for a in args {
        data.extend_from_slice(a);
    }
    Ok(SelfCall {
        to: lower(to),
        data: primitives::to_hex(&data, true),
    })
}

fn create_signer_call(key: &str) -> Result<SelfCall, CoreError> {
    let parsed = safe::parse_public_key(key)?;
    let mut verifiers = vec![0u8; 30];
    verifiers.extend([0x01, 0x00]);
    call(
        safe::WEBAUTHN_SIGNER_FACTORY,
        "createSigner(uint256,uint256,uint176)",
        &[parsed.x, parsed.y, verifiers],
    )
}

/// The account's own owner list as Safe's linked list, changed one call at a
/// time — so every `prevOwner` is the one the contract will see.
struct OwnerList {
    account: String,
    owners: Vec<Owner>,
    threshold: u32,
    calls: Vec<SelfCall>,
}

impl OwnerList {
    fn prev_of(&self, owner: &str) -> Option<String> {
        let i = self.owners.iter().position(|o| o.address == owner)?;
        Some(if i == 0 {
            SENTINEL.to_owned()
        } else {
            self.owners[i - 1].address.clone()
        })
    }

    fn add(&mut self, owner: Owner, threshold: u32) -> Result<(), CoreError> {
        if let Some(key) = owner
            .key
            .as_deref()
            .filter(|_| owner.kind == OwnerKind::SignerProxy)
        {
            self.calls.push(create_signer_call(key)?);
        }
        self.calls.push(call(
            &self.account,
            "addOwnerWithThreshold(address,uint256)",
            &[address_word(&owner.address)?, word(u128::from(threshold))],
        )?);
        // Safe inserts a new owner at the head of the list.
        self.owners.insert(0, owner);
        self.threshold = threshold;
        Ok(())
    }

    fn remove(&mut self, owner: &str, threshold: u32) -> Result<(), CoreError> {
        let prev = self
            .prev_of(owner)
            .ok_or_else(|| CoreError::InvalidAddress("not an owner".to_owned()))?;
        self.calls.push(call(
            &self.account,
            "removeOwner(address,address,uint256)",
            &[
                address_word(&prev)?,
                address_word(owner)?,
                word(u128::from(threshold)),
            ],
        )?);
        self.owners.retain(|o| o.address != owner);
        self.threshold = threshold;
        Ok(())
    }

    fn swap(&mut self, old: &str, new: Owner) -> Result<(), CoreError> {
        let prev = self
            .prev_of(old)
            .ok_or_else(|| CoreError::InvalidAddress("not an owner".to_owned()))?;
        if let Some(key) = new.key.as_deref() {
            self.calls.push(create_signer_call(key)?);
        }
        self.calls.push(call(
            &self.account,
            "swapOwner(address,address,address)",
            &[
                address_word(&prev)?,
                address_word(old)?,
                address_word(&new.address)?,
            ],
        )?);
        if let Some(slot) = self.owners.iter_mut().find(|o| o.address == old) {
            *slot = new;
        }
        Ok(())
    }

    fn change_threshold(&mut self, threshold: u32) -> Result<(), CoreError> {
        self.calls.push(call(
            &self.account,
            "changeThreshold(uint256)",
            &[word(u128::from(threshold))],
        )?);
        self.threshold = threshold;
        Ok(())
    }

    fn set(&self) -> OwnerSet {
        OwnerSet {
            owners: self.owners.clone(),
            threshold: self.threshold,
        }
    }
}

/// A new key as the owner it becomes: always its own signer proxy (K4 — the
/// shared signer is never written after creation).
fn proxy_owner(key: &str) -> Option<Owner> {
    let key = crate::safe_config::normalized_key(key);
    let address = proxy_of_key(&key)?;
    Some(Owner {
        address,
        kind: OwnerKind::SignerProxy,
        key: Some(key),
    })
}

/// The K11 checks on the set a change leaves.
fn check_result(set: &OwnerSet) -> Result<(), KeyChangeRefusal> {
    let n = set.owners.len();
    let m = set.threshold as usize;
    if m == 0 {
        return Err(KeyChangeRefusal::ThresholdTooLow);
    }
    if n > safe::MAX_MULTI_KEYS {
        return Err(KeyChangeRefusal::TooManyKeys);
    }
    if m > n {
        return Err(KeyChangeRefusal::ThresholdTooHigh);
    }
    if set.signable().len() < m {
        return Err(KeyChangeRefusal::TooFewKeys);
    }
    Ok(())
}

/// Spec 112 (K4, K11): the self-calls for `change`, on Ethereum, from the
/// account's record. Refused when the result leaves m < 1, m > n, n > 7 or
/// fewer than m keys Vela can sign with; when an added key is already one of
/// the keys; when the owner named is not one. CALLs only: to the account
/// itself, and to the signer factory for a new key's proxy.
///
/// # Errors
/// The refusal, by reason.
pub fn build_key_change(
    record: &AccountRecord,
    change: &KeyChange,
) -> Result<KeyChangePlan, KeyChangeRefusal> {
    let current = &record.current;
    let mut list = OwnerList {
        account: lower(&record.address),
        owners: current.owners.clone(),
        threshold: current.threshold,
        calls: Vec::new(),
    };
    let has_key = |key: &str| current.owners.iter().any(|o| o.key.as_deref() == Some(key));
    let fail = |_: CoreError| KeyChangeRefusal::InvalidKey;
    let owner_named = |owner: &str| -> Result<String, KeyChangeRefusal> {
        let owner = lower(owner);
        current
            .owners
            .iter()
            .any(|o| o.address == owner)
            .then_some(owner)
            .ok_or(KeyChangeRefusal::NotAnOwner)
    };
    let new_key = |key: &str| -> Result<Owner, KeyChangeRefusal> {
        let owner = proxy_owner(key).ok_or(KeyChangeRefusal::InvalidKey)?;
        let address_taken = current.owners.iter().any(|o| o.address == owner.address);
        if address_taken || owner.key.as_deref().is_some_and(has_key) {
            return Err(KeyChangeRefusal::KeyAlreadyAdded);
        }
        Ok(owner)
    };
    // C2: a key joins only a wallet of its own rpId.
    let wallet_rp = rp_norm(record.rp_id.as_deref());
    let same_rp = |rp: Option<&String>| -> Result<(), KeyChangeRefusal> {
        if rp_norm(rp.map(String::as_str)) == wallet_rp {
            Ok(())
        } else {
            Err(KeyChangeRefusal::MixedRpIds)
        }
    };
    let mut resulting_rp = wallet_rp.clone();
    match change {
        KeyChange::AddKey {
            key,
            threshold,
            rp_id,
        } => {
            same_rp(rp_id.as_ref())?;
            let owner = new_key(key)?;
            if *threshold == 0 {
                return Err(KeyChangeRefusal::ThresholdTooLow);
            }
            if current.owners.len() + 1 > safe::MAX_MULTI_KEYS {
                return Err(KeyChangeRefusal::TooManyKeys);
            }
            if *threshold as usize > current.owners.len() + 1 {
                return Err(KeyChangeRefusal::ThresholdTooHigh);
            }
            list.add(owner, *threshold).map_err(fail)?;
        }
        KeyChange::RemoveKey { owner, threshold } => {
            let owner = owner_named(owner)?;
            if *threshold == 0 {
                return Err(KeyChangeRefusal::ThresholdTooLow);
            }
            if *threshold as usize > current.owners.len().saturating_sub(1) {
                return Err(KeyChangeRefusal::ThresholdTooHigh);
            }
            list.remove(&owner, *threshold).map_err(fail)?;
        }
        KeyChange::ReplaceKey { owner, key, rp_id } => {
            same_rp(rp_id.as_ref())?;
            let owner = owner_named(owner)?;
            let new = new_key(key)?;
            list.swap(&owner, new).map_err(fail)?;
        }
        KeyChange::MigrateRpId {
            keys,
            threshold,
            rp_id,
        } => {
            let target = rp_norm(Some(rp_id)).ok_or(KeyChangeRefusal::RpIdUnknown)?;
            let from = wallet_rp.clone().ok_or(KeyChangeRefusal::RpIdUnknown)?;
            if from == target {
                return Err(KeyChangeRefusal::NoChange);
            }
            if keys.is_empty() {
                return Err(KeyChangeRefusal::TooFewKeys);
            }
            if keys.len() > safe::MAX_MULTI_KEYS {
                return Err(KeyChangeRefusal::TooManyKeys);
            }
            if *threshold == 0 {
                return Err(KeyChangeRefusal::ThresholdTooLow);
            }
            if *threshold as usize > keys.len() {
                return Err(KeyChangeRefusal::ThresholdTooHigh);
            }
            let mut owners: Vec<Owner> = Vec::with_capacity(keys.len());
            for key in keys {
                let owner = new_key(key)?;
                if owners.iter().any(|o| o.address == owner.address) {
                    return Err(KeyChangeRefusal::KeyAlreadyAdded);
                }
                owners.push(owner);
            }
            let target_set = OwnerSet {
                owners,
                threshold: *threshold,
            };
            if current.owners.len() == 1 && target_set.owners.len() == 1 && *threshold == 1 {
                // One key for one: a single `swapOwner`, no state between
                // (spec 114 §3, measured on the fork).
                let old = current.owners[0].address.clone();
                list.swap(&old, target_set.owners[0].clone())
                    .map_err(fail)?;
                if list.threshold != 1 {
                    list.change_threshold(1).map_err(fail)?;
                }
            } else {
                // Adds first (each proxy created before it), then every old
                // owner removed, m carried so each call is valid in turn,
                // then m — one batch: on chain all-old or all-new (C3).
                list.reach(&target_set).map_err(fail)?;
            }
            if list
                .owners
                .iter()
                .any(|o| !target_set.owners.iter().any(|t| t.address == o.address))
            {
                return Err(KeyChangeRefusal::MixedRpIds);
            }
            resulting_rp = Some(target);
        }
        KeyChange::ChangeThreshold { threshold } => {
            if *threshold == current.threshold {
                return Err(KeyChangeRefusal::NoChange);
            }
            if *threshold == 0 {
                return Err(KeyChangeRefusal::ThresholdTooLow);
            }
            if *threshold as usize > current.owners.len() {
                return Err(KeyChangeRefusal::ThresholdTooHigh);
            }
            list.change_threshold(*threshold).map_err(fail)?;
        }
    }
    let resulting = list.set();
    check_result(&resulting)?;
    Ok(KeyChangePlan {
        chain_id: crate::safe_config::CONFIG_CHAIN_ID,
        calls: list.calls,
        resulting,
        signatures_needed: current.threshold,
        signers_rp_id: wallet_rp,
        resulting_rp_id: resulting_rp,
    })
}

/// The self-calls that take `from` (a network's owners, `getOwners()` order,
/// and threshold) to `to` (the record's current set): new owners added first
/// (each signer proxy created before it), then the owners `to` does not have
/// removed — the threshold carried so that every call is valid in turn — and
/// the threshold set last if it still differs.
///
/// # Errors
/// A key that is not a P-256 key.
pub fn diff_calls(
    account: &str,
    from: &OwnerSet,
    to: &OwnerSet,
) -> Result<Vec<SelfCall>, CoreError> {
    let mut list = OwnerList {
        account: lower(account),
        owners: from.owners.clone(),
        threshold: from.threshold,
        calls: Vec::new(),
    };
    list.reach(to)?;
    Ok(list.calls)
}

impl OwnerList {
    /// The calls that take this list to `to` (B5, `networkDiff`): `to`'s
    /// owners it lacks added first, in reverse so they end up in `to`'s own
    /// order at the head, with the list's threshold; then the owners `to`
    /// does not have removed in list order with min(threshold, owners left);
    /// then the threshold, if it still differs.
    fn reach(&mut self, to: &OwnerSet) -> Result<(), CoreError> {
        let has = |set: &[Owner], a: &str| set.iter().any(|o| o.address == a);
        for owner in to.owners.iter().rev() {
            if !has(&self.owners, &owner.address) {
                let t = self.threshold;
                self.add(owner.clone(), t)?;
            }
        }
        let gone: Vec<String> = self
            .owners
            .iter()
            .filter(|o| !has(&to.owners, &o.address))
            .map(|o| o.address.clone())
            .collect();
        for owner in gone {
            let remaining = u32::try_from(self.owners.len() - 1).unwrap_or(u32::MAX);
            let t = self.threshold.min(remaining).max(1);
            self.remove(&owner, t)?;
        }
        if self.threshold != to.threshold {
            self.change_threshold(to.threshold)?;
        }
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Ethereum first, then every other network (K5–K7)
// ---------------------------------------------------------------------------

/// One network the account is used on, as read ([`crate::safe_config::network_step`]).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "bindings", derive(TS))]
pub struct NetworkInput {
    pub chain_id: u32,
    pub reading: NetworkReading,
}

/// Why a network's state cannot be planned.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum PlanUnknown {
    /// Its reads went unanswered.
    Unreadable,
    /// Its code does not answer as a Safe.
    NotASafe,
    /// It must be deployed from the founding set, and the founding set could
    /// not be read (no deployment block to read `SafeSetup` at).
    FoundingUnread,
}

/// What one network needs (K6).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum NetworkPlan {
    /// Its owners and threshold are the record's current set.
    InStep {
        chain_id: u32,
    },
    /// Not deployed, and the founding set is the current set: its first
    /// operation deploys it in step.
    NotDeployed {
        chain_id: u32,
    },
    /// Deployed, not in step: one operation with these self-calls, signed by
    /// m of this network's own current keys (`signers`).
    NeedsUpdate {
        chain_id: u32,
        calls: Vec<SelfCall>,
        signers: OwnerSet,
        /// Spec 114 (C2): the rpId of `signers`' keys, when the record names
        /// one — after a migration, a network not yet updated answers to the
        /// keys from before it.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        rp_id: Option<String>,
    },
    /// Not deployed, and the current set is not the founding set: one
    /// operation whose `initCode` deploys the founding set and whose calls
    /// reach the current set, signed by m founding keys (`signers`) — until
    /// then a founding key, even a removed one, controls this network (K7).
    NeedsDeployAndUpdate {
        chain_id: u32,
        /// `0x` hex.
        init_code: String,
        calls: Vec<SelfCall>,
        signers: OwnerSet,
        /// Spec 114 (C2): the founding keys' rpId, when the record names one.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[cfg_attr(feature = "bindings", ts(optional))]
        rp_id: Option<String>,
    },
    Unknown {
        chain_id: u32,
        reason: PlanUnknown,
    },
}

/// What [`plan_updates`] refuses.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
#[cfg_attr(feature = "bindings", derive(TS))]
pub enum PlanRefusal {
    /// Ethereum does not hold the account: there is no record to follow (K5).
    NotSavedOnEthereum,
}

/// A network's owners resolved against what the record knows: the shared
/// signer is key 0 wherever the account is deployed; a proxy is a known key's
/// when its address is that key's proxy; anything else is
/// [`OwnerKind::Other`].
#[must_use]
pub fn resolve_owners(record: &AccountRecord, owners: &[String], threshold: u32) -> OwnerSet {
    let mut known: Vec<String> = record.key_list();
    if let Some(f) = &record.founding {
        for k in &f.keys {
            if !known.contains(k) {
                known.push(k.clone());
            }
        }
    }
    let owners = owners
        .iter()
        .map(|a| {
            let address = lower(a);
            if address.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER) {
                return Owner {
                    address,
                    kind: OwnerKind::SharedSigner,
                    key: Some(record.key0.clone()),
                };
            }
            match known
                .iter()
                .find(|k| proxy_of_key(k).as_deref() == Some(address.as_str()))
            {
                Some(k) => Owner {
                    address,
                    kind: OwnerKind::SignerProxy,
                    key: Some(k.clone()),
                },
                None => Owner {
                    address,
                    kind: OwnerKind::Other,
                    key: None,
                },
            }
        })
        .collect();
    OwnerSet { owners, threshold }
}

fn same_set(a: &[String], b: &[String]) -> bool {
    let mut a: Vec<String> = a.iter().map(|x| lower(x)).collect();
    let mut b: Vec<String> = b.iter().map(|x| lower(x)).collect();
    a.sort();
    b.sort();
    a == b
}

/// Spec 112 (K5–K7): per network, what it takes to follow Ethereum. `record`
/// is chain 1's ([`crate::safe_config::record_step`]) — there is no plan
/// without it; Ethereum itself is never planned (it is the record).
///
/// # Errors
/// [`PlanRefusal::NotSavedOnEthereum`] when `record` is `None`.
pub fn plan_updates(
    record: Option<&AccountRecord>,
    networks: &[NetworkInput],
) -> Result<Vec<NetworkPlan>, PlanRefusal> {
    let record = record.ok_or(PlanRefusal::NotSavedOnEthereum)?;
    let target = &record.current;
    let target_addresses = target.addresses();
    let mut plans = Vec::new();
    for net in networks {
        let chain_id = net.chain_id;
        if chain_id == crate::safe_config::CONFIG_CHAIN_ID {
            continue;
        }
        let unknown = |reason| NetworkPlan::Unknown { chain_id, reason };
        let plan = match &net.reading {
            NetworkReading::Unreadable => unknown(PlanUnknown::Unreadable),
            NetworkReading::NotASafe => unknown(PlanUnknown::NotASafe),
            NetworkReading::Deployed { owners, threshold } => {
                if same_set(owners, &target_addresses) && *threshold == target.threshold {
                    NetworkPlan::InStep { chain_id }
                } else {
                    let from = resolve_owners(record, owners, *threshold);
                    match diff_calls(&record.address, &from, target) {
                        Ok(calls) => NetworkPlan::NeedsUpdate {
                            chain_id,
                            calls,
                            rp_id: record.rp_id_of(&from),
                            signers: from,
                        },
                        Err(_) => unknown(PlanUnknown::NotASafe),
                    }
                }
            }
            NetworkReading::NotDeployed => match &record.founding {
                None => unknown(PlanUnknown::FoundingUnread),
                Some(founding) => {
                    let from = founding_signers(founding);
                    if same_set(&from.addresses(), &target_addresses)
                        && from.threshold == target.threshold
                    {
                        NetworkPlan::NotDeployed { chain_id }
                    } else {
                        let init_code = founding_init_code(&record.address, founding);
                        match (init_code, diff_calls(&record.address, &from, target)) {
                            (Ok(init_code), Ok(calls)) => NetworkPlan::NeedsDeployAndUpdate {
                                chain_id,
                                init_code: primitives::to_hex(&init_code, true),
                                calls,
                                signers: from,
                                rp_id: record
                                    .founding_rp_id
                                    .clone()
                                    .or_else(|| record.rp_id.clone()),
                            },
                            _ => unknown(PlanUnknown::FoundingUnread),
                        }
                    }
                }
            },
        };
        plans.push(plan);
    }
    Ok(plans)
}

/// The `initCode` of the founding set — refused unless it makes `account`.
///
/// # Errors
/// The founding set does not make `account`.
pub fn founding_init_code(account: &str, founding: &FoundingSet) -> Result<Vec<u8>, CoreError> {
    user_op::build_init_code_m_of_n(account, &founding.keys, founding.threshold as usize)
}

// ---------------------------------------------------------------------------
// The wallet's own key change, recognised
// ---------------------------------------------------------------------------

/// Spec 112 (K11): are `calls` (the batch before its fee leg) exactly a key
/// change of `account` — CALLs to the account itself with
/// `addOwnerWithThreshold`, `removeOwner`, `swapOwner` or `changeThreshold`,
/// and `createSigner` on the signer factory, nothing else? The Keys screen's
/// send path asks it before submitting; a dApp's batch never reaches it
/// (`app::self_call_guard` refuses every one of these from a site).
#[must_use]
pub fn own_key_change(account: &str, calls: &[SelfCall]) -> bool {
    let account = lower(account);
    !calls.is_empty()
        && calls.iter().all(|c| {
            let data = c.data.trim().to_ascii_lowercase();
            let selector = data.get(..10).unwrap_or_default();
            if c.to.eq_ignore_ascii_case(&account) {
                [
                    ADD_OWNER_SELECTOR,
                    REMOVE_OWNER_SELECTOR,
                    SWAP_OWNER_SELECTOR,
                    CHANGE_THRESHOLD_SELECTOR,
                ]
                .contains(&selector)
            } else {
                c.to.eq_ignore_ascii_case(safe::WEBAUTHN_SIGNER_FACTORY)
                    && selector == CREATE_SIGNER_SELECTOR
            }
        })
}

/// The SafeOp-independent digest of a change, for a review to name it:
/// `keccak256` of the calls' `to ‖ data`. (Not signed; the SafeOp hash is.)
#[must_use]
pub fn calls_digest(calls: &[SelfCall]) -> String {
    let mut bytes = Vec::new();
    for c in calls {
        bytes.extend(c.to.as_bytes());
        bytes.extend(c.data.as_bytes());
    }
    primitives::to_hex(&keccak256(&bytes), true)
}

// ---------------------------------------------------------------------------
// JSON doors, for the bindings
// ---------------------------------------------------------------------------

fn json_error(message: &str) -> String {
    serde_json::json!({ "type": "error", "message": message }).to_string()
}

/// [`signature_progress`] over JSON: a [`SignatureRequest`] in;
/// `{type: "progress", progress}` or `{type: "error", message}` out.
#[must_use]
pub fn signature_progress_json(request_json: &str) -> String {
    let request: SignatureRequest = match serde_json::from_str(request_json) {
        Ok(r) => r,
        Err(e) => return json_error(&e.to_string()),
    };
    match signature_progress(&request) {
        Ok(progress) => serde_json::json!({ "type": "progress", "progress": progress }).to_string(),
        Err(e) => json_error(&e.to_string()),
    }
}

/// [`build_key_change`] over JSON: `{record, change}` in; `{type: "plan",
/// plan}` | `{type: "refused", reason, reason_key}` | `{type: "error",
/// message}` out. `record: null` is [`KeyChangeRefusal::NotSavedOnEthereum`].
#[must_use]
pub fn key_change_json(input_json: &str) -> String {
    #[derive(Deserialize)]
    struct Input {
        record: Option<AccountRecord>,
        change: KeyChange,
    }
    let input: Input = match serde_json::from_str(input_json) {
        Ok(i) => i,
        Err(e) => return json_error(&e.to_string()),
    };
    let refused = |r: KeyChangeRefusal| {
        serde_json::json!({ "type": "refused", "reason": r, "reason_key": r.reason_key() })
            .to_string()
    };
    let Some(record) = input.record else {
        return refused(KeyChangeRefusal::NotSavedOnEthereum);
    };
    match build_key_change(&record, &input.change) {
        Ok(plan) => serde_json::json!({ "type": "plan", "plan": plan }).to_string(),
        Err(r) => refused(r),
    }
}

/// [`plan_updates`] over JSON: `{record, networks}` in; `{type: "plans",
/// plans}` | `{type: "refused", reason}` | `{type: "error", message}` out.
#[must_use]
pub fn plan_updates_json(input_json: &str) -> String {
    #[derive(Deserialize)]
    struct Input {
        record: Option<AccountRecord>,
        networks: Vec<NetworkInput>,
    }
    let input: Input = match serde_json::from_str(input_json) {
        Ok(i) => i,
        Err(e) => return json_error(&e.to_string()),
    };
    match plan_updates(input.record.as_ref(), &input.networks) {
        Ok(plans) => serde_json::json!({ "type": "plans", "plans": plans }).to_string(),
        Err(r) => serde_json::json!({ "type": "refused", "reason": r }).to_string(),
    }
}

/// [`dummy_signature`] over JSON: `{signers, rpId, clientDataFields,
/// forOperation}` (`signers` an [`OwnerSet`]: its m verifiers by
/// [`dummy_verifiers`]) in; `0x` hex out.
///
/// # Errors
/// Unreadable input, or no verifier.
pub fn dummy_signature_json(input_json: &str) -> Result<String, CoreError> {
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Input {
        signers: OwnerSet,
        rp_id: String,
        client_data_fields: String,
        #[serde(default = "yes")]
        for_operation: bool,
    }
    fn yes() -> bool {
        true
    }
    let input: Input =
        serde_json::from_str(input_json).map_err(|e| CoreError::InvalidSignature(e.to_string()))?;
    let verifiers = dummy_verifiers(&input.signers);
    if verifiers.len() != input.signers.threshold as usize {
        return Err(CoreError::InvalidSignature(
            "fewer keys Vela can sign with than the threshold".to_owned(),
        ));
    }
    dummy_signature(
        &verifiers,
        &input.rp_id,
        &input.client_data_fields,
        input.for_operation,
    )
    .map(|b| primitives::to_hex(&b, true))
}

/// The account of `keys` (founding order, key 0 first; `04‖x‖y` hex) with
/// threshold `threshold`, as JSON: `{address, saltNonce, setupData,
/// initCode}` (`0x` hex).
///
/// # Errors
/// Unreadable keys, or a threshold outside 1..=n.
pub fn m_of_n_account_json(keys_json: &str, threshold: u32) -> Result<String, CoreError> {
    let hexes: Vec<String> =
        serde_json::from_str(keys_json).map_err(|e| CoreError::InvalidPublicKey(e.to_string()))?;
    let keys = hexes
        .iter()
        .map(|h| safe::parse_public_key(h))
        .collect::<Result<Vec<_>, _>>()?;
    let info = safe::compute_safe_address_m_of_n(&keys, threshold as usize)?;
    let init_code = user_op::build_init_code_m_of_n(&info.address, &hexes, threshold as usize)?;
    Ok(serde_json::json!({
        "address": info.address,
        "saltNonce": primitives::to_hex(&info.salt_nonce, true),
        "setupData": primitives::to_hex(&info.setup_data, true),
        "initCode": primitives::to_hex(&init_code, true),
    })
    .to_string())
}

/// [`own_key_change`] over JSON (`calls_json`: `SelfCall[]`).
#[must_use]
pub fn own_key_change_json(account: &str, calls_json: &str) -> bool {
    serde_json::from_str::<Vec<SelfCall>>(calls_json)
        .is_ok_and(|calls| own_key_change(account, &calls))
}

#[cfg(test)]
mod tests;
