//! Spec 110 I1 for the ceremonies besides signing — creating a passkey,
//! sign-in and the proofs — from the operation a shell
//! already holds ([`Ceremony`]).
//!
//! Today the page MADE these challenges (32 random bytes for a creation, its
//! clock and 8 random bytes for a sign-in, `PROTOCOL.md` §10.1). SignThis
//! makes none: the requester says what the challenge is and the page signs
//! only that. So the core writes them, in the forms the page and the native
//! shells already use — which is why this takes two inputs the page used to
//! supply: the shell's clock (`now_ms`) and 8 random bytes (`nonce`).
//!
//! | Ceremony | `method` | Challenge |
//! |---|---|---|
//! | `RegisterPasskey` | `create` | `text` `vela-create-<ms>-<16 hex>` |
//! | `AuthenticatePasskey` | `get`, no credentials | `text` `vela-signin-<ms>-<16 hex>` |
//! | `SignProof` | `get`, its credential | `text` `vela-verify-<ms>` / `vela-recover-<ms>` |
//!
//! A text challenge is never 32 bytes (SPEC §3.1), so none of them can be
//! taken for an operation hash. (The registry member proof went with the
//! registry publish in spec 111; SignThis's protocol keeps its `member_proof`
//! kind and recipe, which this wallet no longer asks for.)

use serde_json::{json, Map};

use super::SignThisRequest;
use super::{assemble, claim, credential_id, recipe, route, transports, BuildError, Kind};
use crate::app::shell::ProofPurpose;
use crate::app::KeyMethod;
use crate::primitives::to_hex;
use serde::Deserialize;

/// The three passkey operations a ceremony runs, with only the fields a
/// ceremony needs. It reads the operation's own wire JSON (anything else in
/// it is ignored), so a shell passes the operation it already holds — and the
/// web's wasm does not link a reader for every machine operation.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Ceremony {
    RegisterPasskey {
        name: String,
        #[serde(default)]
        exclude_credential_ids: Vec<String>,
        #[serde(default)]
        method: KeyMethod,
    },
    AuthenticatePasskey {
        #[serde(default)]
        method: KeyMethod,
    },
    SignProof {
        credential_id: String,
        purpose: ProofPurpose,
        #[serde(default)]
        method: KeyMethod,
        #[serde(default)]
        transports: String,
    },
}

impl Ceremony {
    /// Read from an operation's wire JSON; `None` for any other operation.
    #[must_use]
    pub fn from_json(operation_json: &str) -> Option<Self> {
        serde_json::from_str(operation_json).ok()
    }

    /// The corpus key of the title a shell draws while this ceremony waits on
    /// SignThis (spec 102 core round) — not the hand-off card's "Review and
    /// sign on a trusted signing page": a ceremony has nothing to review,
    /// and the person is making a key, signing in, or confirming with one.
    ///
    /// - create a key (the first, or another) → `ceremonyCreate`;
    /// - sign in, and the two recovery proofs of a sign-in → `ceremonySignIn`;
    /// - the proof that a new key signs → `ceremonyConfirm`.
    #[must_use]
    pub const fn title_key(&self) -> &'static str {
        match self {
            Self::RegisterPasskey { .. } => "componentsUi.signing.ceremonyCreate",
            Self::AuthenticatePasskey { .. }
            | Self::SignProof {
                purpose: ProofPurpose::RecoverFirst | ProofPurpose::RecoverSecond,
                ..
            } => "componentsUi.signing.ceremonySignIn",
            Self::SignProof {
                purpose: ProofPurpose::Verify,
                ..
            } => "componentsUi.signing.ceremonyConfirm",
        }
    }

    /// The key row a shell draws while this ceremony waits on the page
    /// (spec 102 integration), as the page draws its own: "New key on | This
    /// device" while a key is made, "Confirm with | Phone or tablet" when one
    /// signs in or proves.
    #[must_use]
    pub fn key_label(&self) -> crate::signing_venue::KeyLabel {
        let place = self.place().unwrap_or_default();
        crate::signing_venue::KeyLabel::of_ceremony(
            place.name(),
            matches!(self, Self::RegisterPasskey { .. }),
        )
    }

    /// Where the key this ceremony makes or uses lives.
    #[must_use]
    pub fn place(&self) -> Option<KeyMethod> {
        Some(match self {
            Self::RegisterPasskey { method, .. }
            | Self::AuthenticatePasskey { method }
            | Self::SignProof { method, .. } => *method,
        })
    }
}

/// SPEC §2: `name` is 1 to 64 bytes.
const MAX_NAME_BYTES: usize = 64;

/// What a shell hands over to ask SignThis for a ceremony.
#[derive(Clone, Debug)]
pub struct CeremonyInput<'a> {
    pub ceremony: &'a Ceremony,
    /// The wallet's name, as `ceremony::request` takes it — a claim.
    pub wallet_name: &'a str,
    /// The shell's clock, Unix milliseconds: the time a text challenge names.
    pub now_ms: u64,
    /// 8 random bytes from the shell: the nonce of a creation's and a
    /// sign-in's challenge.
    pub nonce: [u8; 8],
}

/// A creation's challenge: `vela-create-<ms>-<16 hex>`.
#[must_use]
pub fn create_text(now_ms: u64, nonce: &[u8; 8]) -> String {
    format!("vela-create-{now_ms}-{}", to_hex(nonce, false))
}

/// A sign-in's challenge — the page's own form: `vela-signin-<ms>-<16 hex>`.
#[must_use]
pub fn sign_in_text(now_ms: u64, nonce: &[u8; 8]) -> String {
    format!("vela-signin-{now_ms}-{}", to_hex(nonce, false))
}

/// A proof's challenge — the shells' own form: `vela-verify-<ms>`, or
/// `vela-recover-<ms>` for either of the two recovery signatures.
#[must_use]
pub fn proof_text(purpose: ProofPurpose, now_ms: u64) -> String {
    match purpose {
        ProofPurpose::Verify => format!("vela-verify-{now_ms}"),
        ProofPurpose::RecoverFirst | ProofPurpose::RecoverSecond => {
            format!("vela-recover-{now_ms}")
        }
    }
}

/// The SignThis request for `input.ceremony`, with `id` (16 random bytes,
/// SPEC §1).
///
/// # Errors
/// [`BuildError::Malformed`]: a name SignThis cannot take (1–64 bytes, no
/// NUL), a credential id that is not hex.
pub fn request(input: &CeremonyInput<'_>, id: &[u8; 16]) -> Result<SignThisRequest, BuildError> {
    let mut params = Map::new();
    let mut claims = Map::new();
    claim(&mut claims, "wallet", Some(input.wallet_name));
    let mut named = Vec::new();
    // The one credential a proof names, with its transports.
    let mut credential = |hex_id: &str, list: &str| -> Result<serde_json::Value, BuildError> {
        let (id, plain) = credential_id(hex_id)?;
        let mut entry = Map::new();
        entry.insert("id".into(), json!(id));
        if let Some(transports) = transports(list) {
            entry.insert("transports".into(), transports);
        }
        named.push(plain);
        Ok(json!([entry]))
    };
    let (kind, challenge, expect) = match input.ceremony {
        Ceremony::RegisterPasskey {
            name,
            exclude_credential_ids,
            ..
        } => {
            if name.is_empty() || name.len() > MAX_NAME_BYTES || name.contains('\0') {
                return Err(BuildError::Malformed(format!(
                    "a passkey name of {} bytes",
                    name.len()
                )));
            }
            params.insert("name".into(), json!(name));
            params.insert("algs".into(), json!([-7]));
            let exclude = exclude_credential_ids
                .iter()
                .map(|id| credential_id(id).map(|(id, _)| id))
                .collect::<Result<Vec<_>, _>>()?;
            if !exclude.is_empty() {
                params.insert("exclude".into(), json!(exclude));
            }
            let text = create_text(input.now_ms, &input.nonce);
            (Kind::CreatePasskey, recipe::text(&text)?, text.into_bytes())
        }
        Ceremony::AuthenticatePasskey { .. } => {
            let text = sign_in_text(input.now_ms, &input.nonce);
            (Kind::SignIn, recipe::text(&text)?, text.into_bytes())
        }
        Ceremony::SignProof {
            credential_id,
            purpose,
            transports,
            ..
        } => {
            params.insert("credentials".into(), credential(credential_id, transports)?);
            let text = proof_text(*purpose, input.now_ms);
            (Kind::Proof, recipe::text(&text)?, text.into_bytes())
        }
    };
    let hints: Vec<String> = input
        .ceremony
        .place()
        .map(|place| {
            crate::signing_venue::hints_of(place.name())
                .iter()
                .map(|h| (*h).to_owned())
                .collect()
        })
        .unwrap_or_default();
    if let Some(route) = route(&hints) {
        params.insert("route".into(), route);
    }
    assemble(kind, id, params, challenge, expect, named, claims)
}
