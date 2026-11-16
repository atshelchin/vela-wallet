//! How each reported value is known. Every [`Fact`](super::Fact) and every
//! [`Finding`](super::Finding) carries a [`Basis`], so nothing reaches the
//! user without saying where it comes from:
//!
//! - **verified**: established here — read from the request's own bytes,
//!   hashed, decoded strictly, recompiled and compared with the chain;
//! - **RPC**: an RPC's answer, not proven (no state proof);
//! - **claim**: a third party's word — Sourcify, Blockscout, 4byte, a
//!   descriptor's author, a token's own events or code, a list;
//! - **simulated**: computed here, by revm, on state an RPC returned;
//! - **inference**: concluded from other evidence; the finding says what it
//!   rests on and what it cannot confirm;
//! - **inconclusive**: could not be established, and says why.
//!
//! A basis says how a value is known, never whether a request is safe: no
//! basis, and no claim, turns into a verdict.

use facet::Facet;
use serde::{Deserialize, Serialize};

#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Basis {
    Verified { how: String },
    Rpc { rpc: String },
    Claim { source: String },
    Simulated { on: String },
    Inference,
    Inconclusive { reason: String },
}

impl Basis {
    /// Read from the request itself, or computed from it here.
    #[must_use]
    pub fn request() -> Self {
        Self::Verified {
            how: "read from the request".into(),
        }
    }

    #[must_use]
    pub fn verified(how: impl Into<String>) -> Self {
        Self::Verified { how: how.into() }
    }

    #[must_use]
    pub fn rpc(rpc: impl Into<String>) -> Self {
        Self::Rpc { rpc: rpc.into() }
    }

    #[must_use]
    pub fn claim(source: impl Into<String>) -> Self {
        Self::Claim {
            source: source.into(),
        }
    }

    #[must_use]
    pub fn simulated(on: impl Into<String>) -> Self {
        Self::Simulated { on: on.into() }
    }

    #[must_use]
    pub fn inconclusive(reason: impl Into<String>) -> Self {
        Self::Inconclusive {
            reason: reason.into(),
        }
    }
}
