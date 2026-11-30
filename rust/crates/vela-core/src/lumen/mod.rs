//! Lumen Code v1: a file carried from a screen to a camera as an animated
//! colour code — no network, no pairing. Spec 110 S3 (a phone and SignThis on
//! a computer) uses it first; I4 (an owner outside Vela, AirKeys) will use the
//! same module. Nothing in here knows what a file means: the file rules of a
//! channel are its own (`crate::signthis::camera` for SignThis).
//!
//! Where the code comes from:
//!
//! - **The format**: the Lumen Code reference's Rust crate, `lumen-code`
//!   (`rust/vendor/lumen-code`, vendored unchanged; its manifest names the
//!   commit) — frames, rendering, the scanner, the receiver state machine.
//! - **What a phone needs around it**: AirKeys' core (`core/app/src` at
//!   5ffb57d, MIT), which films and shows Lumen Codes on phones today:
//!   [`plan`] (its `plan.rs`: the grid for a screen area and the speeds),
//!   [`picture`] (`picture.rs`: a camera frame read in place through its
//!   strides, only the part around the code, scaled), [`reading`]
//!   (`reading.rs`: which part of each frame is read at which scale, tracking,
//!   frames already read, the tip), [`camera`] (`camera.rs`: the exposure and
//!   the focus while a code is in view), and [`send`] (its runtime's
//!   `CodeStream`). Ported to this crate's edition and lints, the transfer id
//!   taken from the shell (this crate has no randomness), and a finished
//!   file's name kept (a channel judges a file by its name).
//!
//! What a shell does: draws the frames [`send::Code`] hands it (one pixel a
//! cell, scaled by the whole number it says, never smoothed) at the rate it
//! says, and feeds [`receive::Reception`] each camera frame as it comes, then
//! sets the camera as [`receive::Reception::control`] says. It implements no
//! part of the format.
//!
//! Pure: no I/O, no clock (the shell gives each frame's time), no randomness
//! (the shell gives the transfer's seed).

pub mod camera;
pub mod picture;
pub mod plan;
pub mod reading;
pub mod receive;
pub mod send;

pub use camera::{CameraAbilities, CameraControl, CameraExposure, Corner};
pub use picture::{FrameRef, PlaneRef};
pub use plan::Speed;
pub use reading::{ScanReport, Tip};
pub use receive::{Reading, Received, Reception};
pub use send::{Code, CodeArea, CodeFrame};
