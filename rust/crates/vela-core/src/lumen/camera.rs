//! What the camera should do while a code is read: its exposure, its focus and its frame rate.
//! AirKeys' `core/app/src/camera.rs`, ported.
//! The shell says once what the camera can do ([`CameraAbilities`]), passes each frame's
//! exposure with the frame, and after each frame asks what to set ([`CameraControl`]).
//!
//! As the Lumen Code app does it (its Android `Camera.kt`, its core's exposure cap, and the web
//! receiver's hold and release):
//!
//! - **Exposure.** A screen is a light source showing a new picture every few milliseconds.
//!   Facing one, a phone's automatic exposure meters it like scenery (30 ms on a Redmi K40,
//!   33 ms on a Galaxy S22): every capture holds two frames blended, and next to nothing
//!   decodes. Once a code has been located three times within a second, the exposure is held
//!   at a sixteenth of the sender's frame (2 ms for 20 frames a second; 2.5 ms until the frame
//!   rate is known) and the sensitivity raised to make up for it, following the brightest of
//!   the code so that it sits just under clipping. Three seconds after the code has left the
//!   view the camera has its own exposure back. A camera that cannot be set by hand, or that
//!   does not do what it is set to, keeps its own exposure, half a stop under while a code is
//!   in view (a screen's brightest colours clip otherwise).
//! - **Focus.** A screen is flat and stays where it is: the focus is set on the code when it
//!   appears and held there (every new focus run sweeps the lens through a blur). It runs
//!   again only when the code has read badly for two seconds (under half of a frame's
//!   codewords, and nothing new of the message); a second after the code has left the view the
//!   camera focuses continuously again, to find the next one.
//! - **Frame rate.** Steady (the shell opens the camera at a fixed rate where it has one). A
//!   faster rate, where the camera offers one at the same size, is asked for while the sender
//!   plays 16 frames a second or more, so that each of its frames is captured about twice.

use super::picture::{bright, FrameRef};

/// A point of a camera frame: as fractions of its width and height in [`CameraControl::focus`],
/// in the frame's pixels elsewhere.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Corner {
    pub x: f32,
    pub y: f32,
}
use std::collections::VecDeque;

/// What the camera can do, as the shell found it when it opened (Camera2's characteristics).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CameraAbilities {
    /// Exposure time and sensitivity can be set by hand (`MANUAL_SENSOR`).
    pub manual: bool,
    pub iso_min: u32,
    pub iso_max: u32,
    pub exposure_min_ns: u64,
    pub exposure_max_ns: u64,
    /// The steady frame rate the camera runs at (30 on most phones).
    pub fps: u32,
    /// A faster steady rate it offers at the same picture size, or 0.
    pub fast_fps: u32,
    /// Exposure compensation: the size of a step in EV (0: none), and the steps allowed.
    pub ev_step: f32,
    pub ev_min: i32,
    pub ev_max: i32,
}

impl Default for CameraAbilities {
    /// A camera the shell has said nothing about: its own exposure, 30 frames a second.
    fn default() -> Self {
        CameraAbilities {
            manual: false,
            iso_min: 100,
            iso_max: 800,
            exposure_min_ns: 100_000,
            exposure_max_ns: 33_000_000,
            fps: 30,
            fast_fps: 0,
            ev_step: 0.0,
            ev_min: 0,
            ev_max: 0,
        }
    }
}

/// How the camera should expose.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum CameraExposure {
    /// The camera's own exposure, shifted by `compensation` steps of `ev_step` (0: as it is).
    Auto { compensation: i32 },
    /// Held by hand (automatic exposure off): this exposure, sensitivity and frame duration.
    Manual {
        exposure_ns: u64,
        iso: u32,
        frame_ns: u64,
    },
}

/// What the camera should do now. A shell applies what changed since the last one it applied.
#[derive(Clone, Debug, PartialEq)]
pub struct CameraControl {
    pub exposure: CameraExposure,
    /// Frames a second.
    pub fps: u32,
    /// Changes each time the focus should run again: on `focus` (a point of the frame as the
    /// camera delivers it, not turned upright, as fractions of its width and height) and held
    /// there, or, with `focus` empty, given back to the camera's continuous focus.
    pub focus_turn: u32,
    pub focus: Option<Corner>,
}

/// Located this many times within a second: the exposure is held.
const HOLD_AFTER: usize = 3;
/// The exposure is given back this long after the code was last located.
const RELEASE_MS: u64 = 3000;
/// The exposure before the sender's frame rate is known.
const FIRST_CAP_NS: f64 = 2_500_000.0;
/// Where the sensitivity stops (more is mostly noise on phone sensors).
const ISO_CEILING: u32 = 3200;
/// A held exposure the camera reports this far from what was set (either way), this many
/// frames in a row once it has had time to take it, was not taken: the camera keeps its own.
/// Cameras report the settings of a capture several frames after they are asked for, and round
/// an exposure to whole sensor lines; a Redmi K40 reported its own 20 ms for most of a second
/// after 2.5 ms was asked for, when a rule of 15 frames gave the hold up.
const REFUSED_FACTOR: f64 = 3.0;
const REFUSED_FRAMES: u32 = 30;
/// Frames after a held exposure changes before what the camera reports is held against it.
const SETTLE_FRAMES: u32 = 10;
/// A capture reported with an exposure and a sensitivity this close to the ones last asked
/// for was taken with them, and only such a capture says how bright they make the code: a
/// camera takes new settings some captures after they are asked for, and metering the
/// captures before would ask again for a change already on its way. (Cameras round an
/// exposure to whole sensor lines; a metering step is 5 % or more.)
const SHOWS_WITHIN: f64 = 0.04;
/// A camera that never reports the settings asked for is metered this many frames after the
/// last change, as it is.
const UNREPORTED_FRAMES: u32 = 30;
/// Half a stop under, for a camera that keeps its own exposure.
const AUTO_UNDER_EV: f32 = -0.5;
/// The faster frame rate from this sender rate, and back under the lower one.
const FAST_FROM: f32 = 16.0;
const FAST_UNTIL: f32 = 13.0;

/// The code as one frame saw it, for the camera.
pub(crate) struct Sighting {
    /// Its box in the frame's pixels (x0, y0, x1, y1).
    pub bounds: [f64; 4],
    /// Whether it read well: half of the frame's codewords or more (a frame already complete),
    /// or its message arriving.
    pub good: bool,
}

/// The camera's steering over one reading.
pub(crate) struct Steer {
    /// A code is in view: located [`HOLD_AFTER`] times within a second, and since then not
    /// gone for [`RELEASE_MS`].
    engaged: bool,
    /// The exposure is held by hand.
    held: bool,
    /// Exposure time × sensitivity for the brightness wanted (ns · ISO).
    product: f64,
    exposure_ns: u64,
    iso: u32,
    cap_ns: f64,
    /// The camera did not take a held exposure: its own from now on.
    refused: bool,
    mismatched: u32,
    /// Frames since the held exposure last changed, and since it or the sensitivity did.
    since_change: u32,
    since_ask: u32,
    /// What happened to the exposure and the focus, for a debug log (drained by the runtime).
    events: Vec<String>,
    /// What automatic exposure last chose (ns · ISO).
    auto_product: Option<f64>,
    located: VecDeque<u64>,
    last_located: Option<u64>,
    /// The code's box as last seen, and when.
    bounds: Option<([f64; 4], u64)>,
    frames: u32,
    fps: u32,
    fps_at: u64,
    focus_turn: u32,
    focus: Option<Corner>,
    focus_held: bool,
    focused_at: u64,
    poor_since: Option<u64>,
}

impl Steer {
    pub(crate) fn new(abilities: &CameraAbilities) -> Steer {
        Steer {
            engaged: false,
            held: false,
            product: 0.0,
            exposure_ns: 0,
            iso: 0,
            cap_ns: FIRST_CAP_NS,
            refused: false,
            mismatched: 0,
            since_change: 0,
            since_ask: 0,
            events: Vec::new(),
            auto_product: None,
            located: VecDeque::new(),
            last_located: None,
            bounds: None,
            frames: 0,
            fps: abilities.fps.max(1),
            fps_at: 0,
            focus_turn: 0,
            focus: None,
            focus_held: false,
            focused_at: 0,
            poor_since: None,
        }
    }

    /// Whether the exposure is held by hand now.
    pub(crate) fn holding(&self) -> bool {
        self.held
    }

    /// The held exposure and sensitivity asked for, while held.
    pub(crate) fn requested(&self) -> Option<(u64, u32)> {
        self.held.then_some((self.exposure_ns, self.iso))
    }

    /// What happened to the exposure and the focus since last asked (holds, releases, focus
    /// runs, and why).
    pub(crate) fn take_events(&mut self) -> Vec<String> {
        std::mem::take(&mut self.events)
    }

    fn release(&mut self, why: String) {
        if self.held {
            self.events.push(format!("exposure: release ({why})"));
        }
        self.held = false;
    }

    /// One frame taken at `now` (ms), with the exposure (ns) and sensitivity the camera reports
    /// for it (0: not known), what the reader saw of the code, and the sender's frame rate as
    /// observed (0: not yet).
    #[allow(clippy::too_many_arguments)]
    pub(crate) fn frame(
        &mut self,
        abilities: &CameraAbilities,
        frame: &FrameRef,
        (exposure_ns, iso): (u64, u32),
        now: u64,
        seen: Option<Sighting>,
        sender_fps: f32,
    ) {
        self.frames += 1;
        if !self.held && exposure_ns > 0 && iso > 0 {
            self.auto_product = Some(exposure_ns as f64 * iso as f64);
        }
        if let Some(s) = &seen {
            self.located.push_back(now);
            self.last_located = Some(now);
            self.bounds = Some((s.bounds, now));
        }
        while self
            .located
            .front()
            .is_some_and(|&t| now.saturating_sub(t) > 1000)
        {
            self.located.pop_front();
        }
        let in_view = self
            .last_located
            .is_some_and(|t| now.saturating_sub(t) < RELEASE_MS);
        if !in_view {
            // the camera's own exposure again once the code has gone
            self.engaged = false;
            self.release(format!("code out of view for {} s", RELEASE_MS / 1000));
        } else if self.located.len() >= HOLD_AFTER {
            self.engaged = true;
        }
        if self.held && !abilities.manual {
            self.refused = true;
            self.release("the shell saw the camera refuse the request".into());
        }
        if self.engaged && !self.held && abilities.manual && !self.refused {
            self.held = true;
            self.mismatched = 0;
            self.since_change = 0;
            self.since_ask = 0;
            // half a stop under what automatic exposure found; a monitor in a room at 2 ms
            // and ISO 800 when it has said nothing
            self.product = self.auto_product.map_or(800.0 * 2_000_000.0, |p| p * 0.5);
            self.cap_ns = cap_ns(sender_fps);
            self.settle(abilities);
            self.events.push(format!(
                "exposure: hold req {} us iso {} (located {} times in 1 s; auto had {} us iso {})",
                self.exposure_ns / 1000,
                self.iso,
                self.located.len(),
                exposure_ns / 1000,
                iso
            ));
        }
        if self.held {
            let before = (self.exposure_ns, self.iso);
            self.since_change += 1;
            self.since_ask += 1;
            let off = exposure_ns as f64 / self.exposure_ns.max(1) as f64;
            let near = |got: f64, want: f64| want > 0.0 && (got / want - 1.0).abs() <= SHOWS_WITHIN;
            let shows = near(exposure_ns as f64, self.exposure_ns as f64)
                && near(iso as f64, self.iso as f64);
            self.cap_ns = cap_ns(sender_fps);
            // at most every third frame, of those taken with what was last asked for
            if (shows || self.since_ask >= UNREPORTED_FRAMES) && self.frames % 3 == 0 {
                self.meter(frame, now);
            }
            self.settle(abilities);
            if exposure_ns > 0 && self.since_change > SETTLE_FRAMES {
                self.mismatched = if (1.0 / REFUSED_FACTOR..=REFUSED_FACTOR).contains(&off) {
                    0
                } else {
                    self.mismatched + 1
                };
                if self.mismatched >= REFUSED_FRAMES {
                    self.refused = true;
                    self.release(format!(
                        "camera reported {} us for {REFUSED_FRAMES} frames after {} us was asked for",
                        exposure_ns / 1000,
                        self.exposure_ns / 1000
                    ));
                }
            }
            if self.held && self.exposure_ns != before.0 {
                self.since_change = 0;
            }
            if self.held && (self.exposure_ns, self.iso) != before {
                self.since_ask = 0;
            }
        }
        self.steer_focus(&seen, now);
        self.steer_rate(abilities, sender_fps, now);
    }

    /// Brightness: the 99th percentile of the code (of the middle of the picture while it is
    /// not located) aims just under clipping, damped.
    fn meter(&mut self, frame: &FrameRef, now: u64) {
        let (w, h) = (frame.width as f64, frame.height as f64);
        let [x0, y0, x1, y1] = match self.bounds {
            Some((b, at)) if now.saturating_sub(at) < 1000 => b,
            _ => [w / 5.0, h / 5.0, w * 4.0 / 5.0, h * 4.0 / 5.0],
        };
        let at = |v: f64, max: f64| v.clamp(0.0, max) as usize;
        let Some(p99) = bright(frame, [at(x0, w), at(y0, h), at(x1, w), at(y1, h)]) else {
            return;
        };
        let mut ratio = 228.0 / (p99.max(8) as f64);
        if p99 >= 250 {
            ratio = ratio.min(0.6); // clipped: how far is unknown, step down hard
        }
        let ratio = ratio.powf(0.6).clamp(0.5, 1.6);
        if (ratio - 1.0).abs() >= 0.05 {
            self.product *= ratio;
        }
    }

    /// Exposure time and sensitivity for `product`: as long as the cap allows, gain for the
    /// rest; longer than the cap only when even the most gain is too dark.
    fn settle(&mut self, a: &CameraAbilities) {
        let iso_min = a.iso_min.max(1) as f64;
        let iso_max = a.iso_max.min(ISO_CEILING).max(a.iso_min.max(1)) as f64;
        let frame_ns = 1e9 / self.fps.max(1) as f64;
        let (emin, emax) = (
            a.exposure_min_ns.max(1) as f64,
            (a.exposure_max_ns.max(1) as f64).min(frame_ns * 0.9),
        );
        self.product = self.product.clamp(
            emin * iso_min,
            (frame_ns * 0.9 * iso_max).max(emin * iso_min),
        );
        let mut t = self.cap_ns.min(self.product / iso_min);
        if self.product / t > iso_max {
            t = self.product / iso_max; // too dark for the cap even at full gain
        }
        self.exposure_ns = t.clamp(emin, emax.max(emin)) as u64;
        self.iso = ((self.product / self.exposure_ns as f64) as u32)
            .clamp(a.iso_min, a.iso_max.max(a.iso_min));
    }

    fn steer_focus(&mut self, seen: &Option<Sighting>, now: u64) {
        match seen {
            Some(s) => {
                if s.good {
                    self.poor_since = None;
                } else {
                    self.poor_since.get_or_insert(now);
                }
                let again = self
                    .poor_since
                    .is_some_and(|t| now.saturating_sub(t) > 2000)
                    && now.saturating_sub(self.focused_at) > 3000;
                if self.focus_held && !again {
                    return;
                }
                self.events.push(
                    if self.focus_held {
                        "focus: again (read badly for 2 s)"
                    } else {
                        "focus: on the code"
                    }
                    .into(),
                );
                self.focus_turn = self.focus_turn.wrapping_add(1);
                self.focus_held = true;
                self.focused_at = now;
                self.poor_since = None;
                let [x0, y0, x1, y1] = s.bounds;
                self.focus = Some(Corner {
                    x: ((x0 + x1) / 2.0) as f32,
                    y: ((y0 + y1) / 2.0) as f32,
                });
            }
            None => {
                if self.focus_held
                    && self
                        .last_located
                        .is_none_or(|t| now.saturating_sub(t) > 1000)
                {
                    self.events.push("focus: the camera's own again".into());
                    self.focus_turn = self.focus_turn.wrapping_add(1);
                    self.focus_held = false;
                    self.focus = None;
                }
            }
        }
    }

    fn steer_rate(&mut self, a: &CameraAbilities, sender_fps: f32, now: u64) {
        if a.fast_fps <= a.fps || now.saturating_sub(self.fps_at) < 2000 {
            return;
        }
        let want = if sender_fps >= FAST_FROM {
            a.fast_fps
        } else if sender_fps > 0.0 && sender_fps < FAST_UNTIL {
            a.fps
        } else {
            self.fps
        };
        if want != self.fps {
            self.fps = want;
            self.fps_at = now;
        }
    }

    /// What to set now. `focus` is turned into fractions of a `width` × `height` frame.
    pub(crate) fn control(&self, a: &CameraAbilities, width: u32, height: u32) -> CameraControl {
        let exposure = if self.held {
            CameraExposure::Manual {
                exposure_ns: self.exposure_ns,
                iso: self.iso,
                frame_ns: 1_000_000_000 / self.fps.max(1) as u64,
            }
        } else {
            // a camera that keeps its own exposure: half a stop under while a code is in view
            let steps = if self.engaged && a.ev_step > 0.0 {
                ((AUTO_UNDER_EV / a.ev_step).round() as i32).clamp(a.ev_min, a.ev_max)
            } else {
                0
            };
            CameraExposure::Auto {
                compensation: steps,
            }
        };
        let (w, h) = (width.max(1) as f32, height.max(1) as f32);
        CameraControl {
            exposure,
            fps: self.fps,
            focus_turn: self.focus_turn,
            focus: self.focus.map(|c| Corner {
                x: (c.x / w).clamp(0.0, 1.0),
                y: (c.y / h).clamp(0.0, 1.0),
            }),
        }
    }
}

/// The longest exposure for a sender at `fps` frames a second: a sixteenth of its frame, in
/// steps. While the shutter is open across a frame change the capture holds a blend of two
/// frames, and a screen takes a few milliseconds over each change as it is; a longer exposure
/// only widens that band. The gain a short exposure needs costs less (measured by Lumen Code
/// at 60 frames a second: 1/1000 s decodes a seventh more of each capture than 1/500 s).
pub(crate) fn cap_ns(sender_fps: f32) -> f64 {
    if sender_fps <= 0.0 {
        return FIRST_CAP_NS;
    }
    let fit = 1_000_000.0 / sender_fps as f64 / 16.0;
    let us = [8000u32, 4000, 2000, 1000]
        .into_iter()
        .find(|&b| b as f64 <= fit)
        .unwrap_or(500);
    us as f64 * 1000.0
}

#[cfg(test)]
mod tests {
    use super::super::picture::PlaneRef;
    use super::*;

    const K40: CameraAbilities = CameraAbilities {
        manual: true,
        iso_min: 50,
        iso_max: 3200,
        exposure_min_ns: 65_442,
        exposure_max_ns: 35_158_714_500,
        fps: 30,
        fast_fps: 0,
        ev_step: 1.0 / 6.0,
        ev_min: -24,
        ev_max: 24,
    };

    fn grey(level: u8) -> (Vec<u8>, Vec<u8>) {
        (vec![level; 640 * 480], vec![128; 640 * 240])
    }

    fn frame<'a>(y: &'a [u8], c: &'a [u8]) -> FrameRef<'a> {
        FrameRef {
            width: 640,
            height: 480,
            y: PlaneRef {
                data: y,
                row_stride: 640,
                pixel_stride: 1,
            },
            u: PlaneRef {
                data: c,
                row_stride: 640,
                pixel_stride: 2,
            },
            v: PlaneRef {
                data: &c[1..],
                row_stride: 640,
                pixel_stride: 2,
            },
        }
    }

    fn seen() -> Option<Sighting> {
        Some(Sighting {
            bounds: [100.0, 100.0, 500.0, 300.0],
            good: true,
        })
    }

    #[test]
    fn the_cap_is_a_sixteenth_of_the_senders_frame() {
        assert_eq!(cap_ns(0.0), 2_500_000.0, "not yet known");
        assert_eq!(cap_ns(12.0), 4_000_000.0, "Slow: 83 ms / 16 = 5.2 ms");
        assert_eq!(cap_ns(20.0), 2_000_000.0, "Fast: 50 ms / 16 = 3.1 ms");
        assert_eq!(cap_ns(30.0), 2_000_000.0, "Ultra: 33 ms / 16 = 2.1 ms");
        assert_eq!(
            cap_ns(60.0),
            1_000_000.0,
            "a sender at 60: 16.7 ms / 16 = 1.04 ms"
        );
        assert_eq!(cap_ns(120.0), 500_000.0);
    }

    #[test]
    fn exposure_is_held_short_once_a_code_is_located_and_given_back_when_it_goes() {
        // as bright as wanted: the metering leaves it
        let (y, c) = grey(228);
        let f = frame(&y, &c);
        let mut s = Steer::new(&K40);
        // automatic exposure facing a screen: a whole frame at ISO 100
        let auto = (30_000_000u64, 100u32);
        s.frame(&K40, &f, auto, 0, None, 0.0);
        assert_eq!(
            s.control(&K40, 640, 480).exposure,
            CameraExposure::Auto { compensation: 0 }
        );
        for (i, t) in [33u64, 66].into_iter().enumerate() {
            s.frame(&K40, &f, auto, t, seen(), 0.0);
            assert!(!s.holding(), "located {} times", i + 1);
        }
        s.frame(&K40, &f, auto, 99, seen(), 0.0);
        let CameraExposure::Manual {
            exposure_ns,
            iso,
            frame_ns,
        } = s.control(&K40, 640, 480).exposure
        else {
            unreachable!("held")
        };
        // 2.5 ms until the sender's rate is known; the gain makes up for the rest (half a stop under)
        assert_eq!((exposure_ns, frame_ns), (2_500_000, 33_333_333));
        assert_eq!(iso, 600, "30 ms × 100 × 0.5 / 2.5 ms");
        // the sender plays 20 a second: 2 ms, gain up to match
        let mut t = 132;
        for _ in 0..2 {
            s.frame(&K40, &f, (exposure_ns, iso), t, seen(), 20.0);
            t += 33;
        }
        let CameraExposure::Manual {
            exposure_ns, iso, ..
        } = s.control(&K40, 640, 480).exposure
        else {
            unreachable!("held")
        };
        assert_eq!(exposure_ns, 2_000_000);
        assert_eq!(iso, 750);
        // the code leaves the view: held for three seconds, then the camera's own again
        let last = t - 33;
        while t < last + 2990 {
            s.frame(&K40, &f, (exposure_ns, iso), t, None, 20.0);
            t += 33;
        }
        assert!(s.holding());
        s.frame(&K40, &f, (exposure_ns, iso), last + 3000, None, 20.0);
        assert!(!s.holding());
        assert_eq!(
            s.control(&K40, 640, 480).exposure,
            CameraExposure::Auto { compensation: 0 }
        );
    }

    #[test]
    fn the_brightest_of_the_code_sits_under_clipping() {
        let mut s = Steer::new(&K40);
        let (y, c) = grey(255);
        let clipped = frame(&y, &c);
        for t in 0..3 {
            s.frame(&K40, &clipped, (10_000_000, 100), t * 33, seen(), 20.0);
        }
        let before = s.product;
        // clipped: steps down hard, every third frame the camera shows what was asked for
        for t in 3..9 {
            let set = s.requested().unwrap_or_else(|| unreachable!("held"));
            s.frame(&K40, &clipped, set, t * 33, seen(), 20.0);
        }
        assert!(s.product < before * 0.6, "{} {}", s.product, before);
        // dark: steps up; never past the most gain the cap allows
        let (y, c) = grey(20);
        let dark = frame(&y, &c);
        for t in 9..300 {
            // the camera reports what it was set to
            let set = match s.control(&K40, 640, 480).exposure {
                CameraExposure::Manual {
                    exposure_ns, iso, ..
                } => (exposure_ns, iso),
                CameraExposure::Auto { .. } => unreachable!("still held"),
            };
            s.frame(&K40, &dark, set, t * 33, seen(), 20.0);
        }
        let CameraExposure::Manual {
            exposure_ns, iso, ..
        } = s.control(&K40, 640, 480).exposure
        else {
            unreachable!("held")
        };
        assert_eq!(iso, 3200, "the most gain");
        assert!(
            exposure_ns > 2_000_000 && exposure_ns <= 30_000_000,
            "too dark: longer than the cap, {exposure_ns}"
        );
    }

    /// A camera takes new settings some captures after they are asked for (a K40 showed a held
    /// exposure 11 frames late). Metered on the captures before, the gain would be raised again
    /// and again for the same dark picture and overshoot; it rises to where the code is as
    /// bright as wanted, and stays.
    #[test]
    fn the_gain_is_metered_on_captures_taken_with_it() {
        const LATE: usize = 6;
        let mut s = Steer::new(&K40);
        // a screen as bright as the code wants at 2 ms and ISO 1400; the camera's own exposure
        // facing it, 20 ms at ISO 140, so the hold starts half a stop under that
        let level =
            |(e, i): (u64, u32)| (228.0 * e as f64 * i as f64 / (2e6 * 1400.0)).min(255.0) as u8;
        let mut asked: Vec<(u64, u32)> = vec![(20_000_000, 140); LATE];
        let mut most = 0;
        for n in 0..300u64 {
            let taken = asked[asked.len() - LATE];
            let (y, c) = grey(level(taken));
            s.frame(&K40, &frame(&y, &c), taken, n * 33, seen(), 20.0);
            let now = s.requested().unwrap_or((20_000_000, 140));
            if n > 30 {
                most = most.max(now.1);
            }
            asked.push(now);
        }
        let (exposure_ns, iso) = s.requested().unwrap_or_else(|| unreachable!("held"));
        assert_eq!(exposure_ns, 2_000_000);
        assert!((1300..=1500).contains(&iso), "settled at {iso}");
        assert!(most <= 1500, "overshot to ISO {most}");
    }

    #[test]
    fn a_camera_that_does_not_take_the_exposure_keeps_its_own() {
        let (y, c) = grey(150);
        let f = frame(&y, &c);
        let mut s = Steer::new(&K40);
        for t in 0..3 {
            s.frame(&K40, &f, (30_000_000, 100), t * 33, seen(), 20.0);
        }
        assert!(s.holding());
        // it goes on reporting a whole frame: given time to take the request, then given up
        for t in 3..3 + (SETTLE_FRAMES + REFUSED_FRAMES) as u64 {
            s.frame(&K40, &f, (30_000_000, 100), t * 33, seen(), 20.0);
        }
        assert!(!s.holding());
        for t in 100..110 {
            s.frame(&K40, &f, (30_000_000, 100), t * 33, seen(), 20.0);
        }
        assert!(!s.holding(), "not tried again in this reading");
        // its own exposure, half a stop under (three steps of a sixth)
        assert_eq!(
            s.control(&K40, 640, 480).exposure,
            CameraExposure::Auto { compensation: -3 }
        );
    }

    /// A camera reports what it was asked for several frames late (a K40: its own 20 ms for
    /// most of a second): that is not a refusal.
    #[test]
    fn a_camera_slow_to_take_the_exposure_keeps_the_hold() {
        let (y, c) = grey(228);
        let f = frame(&y, &c);
        let mut s = Steer::new(&K40);
        let mut t = 0;
        for _ in 0..3 {
            s.frame(&K40, &f, (20_000_000, 80), t, seen(), 0.0);
            t += 33;
        }
        assert!(s.holding());
        // 25 frames still at the camera's own exposure, then what was asked for
        for _ in 0..25 {
            s.frame(&K40, &f, (20_000_000, 80), t, seen(), 20.0);
            t += 33;
        }
        for _ in 0..200 {
            let (e, i) = s.requested().unwrap_or_else(|| unreachable!("held"));
            s.frame(&K40, &f, (e, i), t, seen(), 20.0);
            t += 33;
        }
        assert!(s.holding(), "{:?}", s.take_events());
        let events: Vec<String> = s
            .take_events()
            .into_iter()
            .filter(|e| e.starts_with("exposure"))
            .collect();
        assert_eq!(events.len(), 1, "{events:?}");
        assert!(
            events[0].starts_with("exposure: hold req 2500 us"),
            "{events:?}"
        );
        assert_eq!(s.requested().map(|r| r.0), Some(2_000_000));
    }

    #[test]
    fn a_held_exposure_the_shell_saw_refused_is_given_back() {
        let (y, c) = grey(228);
        let f = frame(&y, &c);
        let mut s = Steer::new(&K40);
        for t in 0..3 {
            s.frame(&K40, &f, (30_000_000, 100), t * 33, seen(), 20.0);
        }
        assert!(s.holding());
        let refused = CameraAbilities {
            manual: false,
            ..K40
        };
        s.frame(&refused, &f, (30_000_000, 100), 99, seen(), 20.0);
        assert!(!s.holding());
        assert_eq!(
            s.control(&refused, 640, 480).exposure,
            CameraExposure::Auto { compensation: -3 }
        );
    }

    #[test]
    fn a_camera_without_manual_exposure_is_left_its_own_half_a_stop_under() {
        let auto_only = CameraAbilities {
            manual: false,
            ..K40
        };
        let (y, c) = grey(150);
        let f = frame(&y, &c);
        let mut s = Steer::new(&auto_only);
        s.frame(&auto_only, &f, (30_000_000, 100), 0, None, 0.0);
        assert_eq!(
            s.control(&auto_only, 640, 480).exposure,
            CameraExposure::Auto { compensation: 0 },
            "as today"
        );
        for t in 1..10 {
            s.frame(&auto_only, &f, (30_000_000, 100), t * 33, seen(), 20.0);
        }
        assert!(!s.holding());
        assert_eq!(
            s.control(&auto_only, 640, 480).exposure,
            CameraExposure::Auto { compensation: -3 }
        );
        // and back as it was once the code has gone
        for t in 10..110 {
            s.frame(&auto_only, &f, (30_000_000, 100), t * 33, None, 20.0);
        }
        assert_eq!(
            s.control(&auto_only, 640, 480).exposure,
            CameraExposure::Auto { compensation: 0 }
        );
    }

    #[test]
    fn the_focus_is_set_on_the_code_held_and_given_back() {
        let (y, c) = grey(150);
        let f = frame(&y, &c);
        let mut s = Steer::new(&K40);
        s.frame(&K40, &f, (0, 0), 0, seen(), 0.0);
        let c0 = s.control(&K40, 640, 480);
        assert_eq!(c0.focus_turn, 1);
        assert_eq!(
            c0.focus,
            Some(Corner {
                x: 0.46875,
                y: 200.0 / 480.0
            })
        );
        // held while it reads well
        for t in 1..100 {
            s.frame(&K40, &f, (0, 0), t * 33, seen(), 0.0);
        }
        assert_eq!(s.control(&K40, 640, 480).focus_turn, 1);
        // reading badly for two seconds: once more
        let poor = || {
            Some(Sighting {
                bounds: [100.0, 100.0, 500.0, 300.0],
                good: false,
            })
        };
        let mut t = 100 * 33;
        while t < 100 * 33 + 2100 {
            s.frame(&K40, &f, (0, 0), t, poor(), 0.0);
            t += 33;
        }
        assert_eq!(s.control(&K40, 640, 480).focus_turn, 2);
        // gone for a second: continuous focus again
        let gone = t;
        while t < gone + 1100 {
            s.frame(&K40, &f, (0, 0), t, None, 0.0);
            t += 33;
        }
        let c = s.control(&K40, 640, 480);
        assert_eq!((c.focus_turn, c.focus), (3, None));
    }

    #[test]
    fn a_faster_rate_only_where_the_camera_has_one() {
        let (y, c) = grey(150);
        let f = frame(&y, &c);
        for (fast, want) in [(0, 30), (60, 60)] {
            let a = CameraAbilities {
                fast_fps: fast,
                ..K40
            };
            let mut s = Steer::new(&a);
            for t in 0..100 {
                s.frame(&a, &f, (0, 0), 2000 + t * 33, seen(), 20.0);
            }
            assert_eq!(s.control(&a, 640, 480).fps, want);
            if let CameraExposure::Manual { frame_ns, .. } = s.control(&a, 640, 480).exposure {
                assert_eq!(frame_ns, 1_000_000_000 / want as u64);
            }
        }
    }
}
