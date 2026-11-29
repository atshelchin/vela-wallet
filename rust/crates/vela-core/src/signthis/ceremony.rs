//! Spec 110 I1 for the ceremonies besides signing — creating a passkey,
//! sign-in, the proofs and a member proof — from the operation a shell
//! already holds ([`Ceremony`], as [`crate::trusted_signer::ceremony::request`]
//! takes it).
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
//! | `SignMemberProof` | `get`, its credential | `keccak256` over `abi` ([`super::recipe::member_proof`]) |
//!
//! A text challenge is never 32 bytes (SPEC §3.1), so none of them can be
//! taken for an operation hash. A member proof's `expect` is the challenge
//! the shell fetched from the registry (`expected_member_challenge`, as
//! [`crate::trusted_signer::ceremony::verify`] takes it): the registry
//! computes it, the core writes the recipe, the page compares the two.

use serde_json::{json, Map};

use super::SignThisRequest;
use super::{assemble, claim, credential_id, pins, recipe, route, transports, BuildError, Kind};
use crate::app::shell::ProofPurpose;
use crate::primitives::to_hex;
use crate::trusted_signer::ceremony::{Ceremony, RegistryDeployment};

/// SPEC §2: `name` is 1 to 64 bytes.
const MAX_NAME_BYTES: usize = 64;

/// What a shell hands over to ask SignThis for a ceremony.
#[derive(Clone, Debug)]
pub struct CeremonyInput<'a> {
    pub ceremony: &'a Ceremony,
    /// The wallet's name, as `ceremony::request` takes it — a claim.
    pub wallet_name: &'a str,
    /// The registry service, for a member proof — a claim.
    pub registry: &'a str,
    /// A member proof's registry deployment (its chain and contract).
    pub deployment: Option<&'a RegistryDeployment>,
    /// A member proof's challenge as the registry answered it: its `expect`.
    pub member_challenge: Option<&'a [u8]>,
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
/// NUL), a credential id that is not hex, a member proof without its
/// deployment or its 32-byte registry challenge.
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
        Ceremony::SignMemberProof {
            credential_id,
            public_key_hex,
            attestation_hex,
            group_public_key_hex,
            transports,
            ..
        } => {
            params.insert("credentials".into(), credential(credential_id, transports)?);
            let deployment = input.deployment.ok_or_else(|| {
                BuildError::Malformed("a member proof without its registry deployment".into())
            })?;
            let expect = input
                .member_challenge
                .filter(|c| c.len() == 32)
                .ok_or_else(|| {
                    BuildError::Malformed("a member proof without the registry's challenge".into())
                })?
                .to_vec();
            claim(&mut claims, "registry", Some(input.registry));
            let challenge = recipe::member_proof(
                deployment.chain_id,
                &deployment.contract,
                pins::RP_ID,
                public_key_hex,
                group_public_key_hex,
                attestation_hex,
            )?;
            (Kind::MemberProof, challenge, expect)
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
