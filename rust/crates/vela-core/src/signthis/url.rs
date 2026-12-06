//! What an answer that came back by hand reads as (SignThis `CHANNELS.md` §4,
//! §3.3): its routing `id` and its exact text, bounded by the protocol's own
//! limit. The URL channel of the native shells (the request in an address's
//! fragment, the answer on a `signthis-vela://` link) went with those shells
//! (spec 111 D8/D9); the web opens SignThis by `postMessage`.
//!
//! Pure: no I/O.

/// The most an answer's decoded text may hold: 1 MiB, SignThis's own limit on
/// a request (SPEC §1). No answer Vela accepts comes near it (an ES256
/// assertion or attestation is a few kB), but an answer is read only to be
/// judged by [`super::answer`], so the bound is the protocol's, not a guess at
/// what an authenticator returns.
pub const MAX_ANSWER_BYTES: usize = 1024 * 1024;

/// An answer, read.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LinkAnswer {
    /// The answer's top-level `id`, when it is a string — which pending
    /// request to hand it to. Routing only: never part of acceptance.
    pub id: Option<String>,
    /// The answer's JSON text, exactly as decoded.
    pub answer: String,
}
