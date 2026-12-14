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

/// Each text beside its message (core round 26, stage 2 part 4): `<field>_msg`
/// words the same sentence by its id and slots; `None` where the text is
/// not one yet (the second gate counts it).
#[derive(Facet, Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[repr(C)]
pub enum Basis {
    Verified {
        how: String,
        #[serde(default)]
        how_msg: Option<super::msg::Msg>,
    },
    Rpc {
        rpc: String,
        #[serde(default)]
        rpc_msg: Option<super::msg::Msg>,
    },
    Claim {
        source: String,
        #[serde(default)]
        source_msg: Option<super::msg::Msg>,
    },
    Simulated {
        on: String,
        #[serde(default)]
        on_msg: Option<super::msg::Msg>,
    },
    Inference,
    Inconclusive {
        reason: String,
        #[serde(default)]
        reason_msg: Option<super::msg::Msg>,
    },
}

impl Basis {
    /// Read from the request itself, or computed from it here.
    #[must_use]
    pub fn request() -> Self {
        Self::verified(crate::msg!(BasisReadFromRequest))
    }

    #[must_use]
    pub fn verified(how: impl Into<super::msg::Said>) -> Self {
        let s = how.into();
        Self::Verified {
            how: s.text,
            how_msg: s.msg,
        }
    }

    #[must_use]
    pub fn rpc(rpc: impl Into<super::msg::Said>) -> Self {
        let s = rpc.into();
        Self::Rpc {
            rpc: s.text,
            rpc_msg: s.msg,
        }
    }

    #[must_use]
    pub fn claim(source: impl Into<super::msg::Said>) -> Self {
        let s = source.into();
        Self::Claim {
            source: s.text,
            source_msg: s.msg,
        }
    }

    #[must_use]
    pub fn simulated(on: impl Into<super::msg::Said>) -> Self {
        let s = on.into();
        Self::Simulated {
            on: s.text,
            on_msg: s.msg,
        }
    }

    #[must_use]
    pub fn inconclusive(reason: impl Into<super::msg::Said>) -> Self {
        let s = reason.into();
        Self::Inconclusive {
            reason: s.text,
            reason_msg: s.msg,
        }
    }

    /// The same kind and text, its message aside (tests compare a basis by
    /// what it says).
    #[cfg(test)]
    #[must_use]
    pub fn same(&self, other: &Self) -> bool {
        std::mem::discriminant(self) == std::mem::discriminant(other) && self.text() == other.text()
    }

    /// The basis's text, as the core's English (`None` for an inference).
    #[must_use]
    pub fn text(&self) -> Option<&str> {
        match self {
            Self::Verified { how: t, .. }
            | Self::Rpc { rpc: t, .. }
            | Self::Claim { source: t, .. }
            | Self::Simulated { on: t, .. }
            | Self::Inconclusive { reason: t, .. } => Some(t),
            Self::Inference => None,
        }
    }
}
