//! sub3's transport: PeerConnect v1 two-peer rooms, end-to-end encrypted over an untrusted, stateless
//! WebSocket relay. Wire-compatible with PeerConnect v1 (its `SPEC.md`); groups are not implemented.
//!
//! Derived from PeerConnect (MIT OR Apache-2.0), two-peer parts only.
//!
//! This crate is the protocol, without I/O:
//!
//! - [`Room`] and [`Invite`]: room credentials, created by one peer and accepted by the other, persisted by both.
//! - [`Peer`]: the peer state machine, driven by any WebSocket implementation (the browser one, in `pair-wasm`).
//! - [`RoomId::verify_join`] and [`relay`]: what a relay needs.

mod base64;
mod noise;
mod peer;
pub mod relay;
mod room;
pub mod wire;

#[cfg(test)]
mod vectors;

pub use peer::{CloseReason, Event, OUTBOX_LIMIT, Output, Peer, SendError, State};
pub use room::{Invite, Room, RoomId};
pub use wire::Role;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Error {
    /// Not a `ws://` or `wss://` URL without query or fragment.
    InvalidRelayUrl,
    InvalidInvite,
    InvalidRoomId,
    /// A persisted room record that does not parse.
    InvalidRecord,
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            Error::InvalidRelayUrl => "invalid relay URL",
            Error::InvalidInvite => "invalid invite",
            Error::InvalidRoomId => "invalid room id",
            Error::InvalidRecord => "invalid room record",
        })
    }
}

impl std::error::Error for Error {}

fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0u8; N];
    getrandom::fill(&mut bytes).expect("the system random number generator is available");
    bytes
}
