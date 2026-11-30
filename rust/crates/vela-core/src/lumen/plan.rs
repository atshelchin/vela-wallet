//! How a code is shown at a [`Speed`]: its grid for an area of the screen and
//! its frame rate. AirKeys' `core/app/src/plan.rs`, ported.
//!
//! Every speed is plain Lumen Code v1 in four colours with 16 % parity at the
//! Lumen Code reference sender's low density ([`DENSITY`]), so any reader
//! reads it; the speeds differ in frame rate only: Slow up to 12 frames a
//! second, Fast 20, Ultra 30 (SignThis `CHANNELS.md` §3.1).
//!
//! A file a reader catching every frame has within [`READ_FRAMES`] frames
//! with large cells (44, 52 or 60 across) takes the largest that do, in the
//! area's shape and filling it — as AirKeys shows its replies: a computer's
//! camera across a desk reads large cells best (spec 110 B27). A larger file
//! takes the full density ([`full`]), as the reference sender lays it out.

use lumen::frame::packet_data_size;
use lumen::layout::{choose_codeword, codewords_per_frame, Layout, MAX_DIM, MIN_DIM};
use lumen::transfer::{Prepared, Receiver, Sender};

/// Four colours at every speed.
pub const MODE: usize = 1;
/// 16 % parity at every speed (the reference sender's default).
pub const ECC: usize = 1;
/// The quiet zone around the code, in cells.
pub const QUIET: usize = 2;
/// Lumen's limit on a code's shape, long side to short.
const MAX_ASPECT: f64 = 2.4;
/// Cells across the short side for a short file, from large cells to small.
/// A webcam across a desk reads large cells best (in a simulated 720p webcam,
/// AirKeys read these from a code 260 px wide in its image, 44 even from
/// 200 px).
const SHORT_SIDES: [usize; 3] = [44, 52, 60];
/// What "quickly" means: the whole file within this many frames.
pub const READ_FRAMES: usize = 4;
/// A pixel's size when the screen does not say: a phone of 400 dpi.
const MM_PER_PX: f64 = 25.4 / 400.0;

/// The reference sender's low density, at every speed: cells across the
/// short side, against its base of one cell per 0.75 mm (52 to 150).
pub const DENSITY: f64 = 0.72;

/// How fast a code plays. Every speed has the same cells.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Hash)]
pub enum Speed {
    /// Up to 12 frames a second: the easiest to read, for a camera that
    /// misses frames (a computer's).
    Slow,
    /// Up to 20 frames a second.
    #[default]
    Fast,
    /// Up to 30 frames a second: for a camera that films at least twice as
    /// fast.
    Ultra,
}

impl Speed {
    /// The most frames a second.
    #[must_use]
    pub const fn max_fps(self) -> f32 {
        match self {
            Self::Slow => 12.0,
            Self::Fast => 20.0,
            Self::Ultra => 30.0,
        }
    }

    /// Frames a second on a screen refreshing `refresh_hz` times a second:
    /// the refresh rate divided by the smallest whole number that brings it
    /// to [`max_fps`](Self::max_fps) or under, so every frame stays up for
    /// the same number of refreshes (Fast: 20 on 60 or 120 Hz, 18 on 90 or
    /// 144 Hz; Ultra: 30, 30, 30, 28.8). A screen slower than the speed plays
    /// at its own rate. Within 1 % counts as equal; an unknown rate (0) as
    /// 60 Hz.
    #[must_use]
    pub fn fps(self, refresh_hz: f32) -> f32 {
        let hz = if refresh_hz.is_finite() && refresh_hz >= 1.0 {
            refresh_hz
        } else {
            60.0
        };
        hz / (hz / self.max_fps() - 0.01).ceil().max(1.0)
    }
}

/// A grid and how it is drawn: `x` × `y` cells, `s` pixels a cell.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Geometry {
    pub x: usize,
    pub y: usize,
    pub s: usize,
}

/// The area a code may fill: `width` × `height` pixels, `scale` pixels a
/// point (Android: a dp), `mm_per_px` millimetres a pixel.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Area {
    pub width: f64,
    pub height: f64,
    pub scale: f64,
    pub mm_per_px: f64,
}

impl Area {
    /// The part the code fills: a margin of 6 points a side, and long to
    /// short at most 2.4.
    fn usable(&self) -> (f64, f64) {
        let scale = if self.scale.is_finite() {
            self.scale.max(0.5)
        } else {
            1.0
        };
        let pad = 6.0 * scale;
        let w = (self.width - 2.0 * pad).max(100.0 * scale);
        let h = (self.height - 2.0 * pad).max(100.0 * scale);
        (w.min(h * MAX_ASPECT).floor(), h.min(w * MAX_ASPECT).floor())
    }
}

/// The grid for `prepared` in `area`: the largest cells that read quickly,
/// else the full density. The same at every speed.
#[must_use]
pub fn grid(prepared: &Prepared, area: Area) -> Geometry {
    let full = full(area);
    let (w, h) = area.usable();
    SHORT_SIDES
        .into_iter()
        .filter(|&side| side < full.x.min(full.y))
        .map(|side| {
            let (x, y) = shape(side, w, h);
            let s = ((w as usize / (x + 2 * QUIET)).min(h as usize / (y + 2 * QUIET))).max(1);
            Geometry { x, y, s }
        })
        .find(|g| frames_to_read(prepared, g.x, g.y) <= READ_FRAMES)
        .unwrap_or(full)
}

/// The grid with `side` cells across the short side, as long as the area's
/// shape allows.
fn shape(side: usize, w: f64, h: f64) -> (usize, usize) {
    let aspect = (w.max(h) / w.min(h).max(1.0)).min(MAX_ASPECT);
    let q = 2 * QUIET;
    let along = (((side + q) as f64 * aspect).floor() as usize).saturating_sub(q);
    let along = along.clamp(side, (side as f64 * MAX_ASPECT) as usize);
    if w > h {
        (along, side)
    } else {
        (side, along)
    }
}

/// The full density in `area`, as the Lumen Code reference sender lays it
/// out at its low density (`geometry::compute`; SignThis's `planCode`): about
/// one cell per 0.75 mm across the short side, held to 52–150 (what a
/// camera's picture resolves), times [`DENSITY`]; cells a whole number of
/// pixels; the area's shape; Lumen's limits (40 to 511 a side).
#[must_use]
pub fn full(area: Area) -> Geometry {
    let mm = if area.mm_per_px.is_finite() && area.mm_per_px > 0.0 {
        area.mm_per_px
    } else {
        MM_PER_PX
    };
    let (bw, bh) = area.usable();
    let short = bw.min(bh);
    let base = (short * mm / 0.75).round().clamp(52.0, 150.0);
    let target = (base * DENSITY).round();
    let q = 2 * QUIET;
    let mut s = ((short / (target + q as f64)).round() as usize).max(3);
    let fit = |s: usize| {
        let mut x = (bw as usize / s).saturating_sub(q);
        let mut y = (bh as usize / s).saturating_sub(q);
        if x as f64 > y as f64 * MAX_ASPECT {
            x = (y as f64 * MAX_ASPECT).floor() as usize;
        }
        if y as f64 > x as f64 * MAX_ASPECT {
            y = (x as f64 * MAX_ASPECT).floor() as usize;
        }
        (x, y)
    };
    let (mut x, mut y) = fit(s);
    while (x > MAX_DIM || y > MAX_DIM) && s < 64 {
        s += 1;
        (x, y) = fit(s);
    }
    while (x < MIN_DIM || y < MIN_DIM) && s > 2 {
        s -= 1;
        (x, y) = fit(s);
    }
    Geometry {
        x: x.clamp(MIN_DIM, MAX_DIM),
        y: y.clamp(MIN_DIM, MAX_DIM),
        s,
    }
}

/// File bytes a frame carries on an `x` × `y` grid; 0 when Lumen has no such
/// code.
#[must_use]
pub fn bytes_per_frame(x: usize, y: usize) -> usize {
    let Some(layout) = Layout::new(x, y) else {
        return 0;
    };
    let (n, nsym) = choose_codeword(&layout, MODE, ECC);
    codewords_per_frame(&layout, MODE, n) * packet_data_size(n, nsym)
}

/// The frames a reader that catches every one needs: the sender's own
/// schedule played into a receiver. `usize::MAX` past [`READ_FRAMES`], or for
/// a file too large to fit in them.
#[must_use]
pub fn frames_to_read(prepared: &Prepared, x: usize, y: usize) -> usize {
    if bytes_per_frame(x, y) * READ_FRAMES < prepared.payload.len() {
        return usize::MAX;
    }
    let Some(mut sender) = Sender::new(prepared, MODE, ECC, x, y, 0, 0) else {
        return usize::MAX;
    };
    let mut receiver = Receiver::new();
    for n in 1..=READ_FRAMES {
        for packet in sender.next_packets() {
            receiver.push(&packet);
        }
        if receiver.try_finish().is_some() {
            return n;
        }
    }
    usize::MAX
}

#[cfg(test)]
mod tests {
    use super::*;
    use lumen::transfer::prepare;

    #[test]
    fn a_speed_plays_at_the_refresh_rate_or_a_whole_fraction_of_it() {
        for (speed, rates) in [
            (Speed::Slow, [12.0, 11.25, 12.0, 12.0, 10.0]),
            (Speed::Fast, [20.0, 18.0, 20.0, 18.0, 15.0]),
            (Speed::Ultra, [30.0, 30.0, 30.0, 28.8, 30.0]),
        ] {
            for (hz, fps) in [60.0, 90.0, 120.0, 144.0, 30.0].into_iter().zip(rates) {
                assert!(
                    (speed.fps(hz) - fps).abs() < 1e-3,
                    "{speed:?} at {hz} Hz: {}",
                    speed.fps(hz)
                );
            }
        }
        assert!((Speed::Ultra.fps(59.94) - 29.97).abs() < 1e-3);
        assert!((Speed::Ultra.fps(0.0) - 30.0).abs() < 1e-6);
        assert!((Speed::Fast.fps(f32::NAN) - 20.0).abs() < 1e-6);
    }

    /// As the reference sender's own tests (at its low density): an
    /// iPhone-class screen and a laptop.
    #[test]
    fn the_full_density_is_the_reference_senders_low() {
        let phone = Area {
            width: 1170.0,
            height: 2532.0,
            scale: 3.0,
            mm_per_px: 0.055,
        };
        let g = full(phone);
        assert!(g.y > g.x && g.y as f64 <= g.x as f64 * MAX_ASPECT);
        assert!((g.x + 4) * g.s <= 1170 && (g.y + 4) * g.s <= 2532);
        let laptop = Area {
            width: 2880.0,
            height: 1800.0,
            scale: 2.0,
            mm_per_px: 0.125,
        };
        let g = full(laptop);
        // 150 × 0.72 = 108 across the short side
        assert!(g.x > g.y && (104..=112).contains(&g.y), "{g:?}");
        for area in [
            phone,
            laptop,
            Area {
                width: 200.0,
                height: 300.0,
                scale: 2.75,
                mm_per_px: 0.0635,
            },
        ] {
            let g = full(area);
            assert!(
                (MIN_DIM..=MAX_DIM).contains(&g.x) && (MIN_DIM..=MAX_DIM).contains(&g.y),
                "{g:?}"
            );
            assert!(
                g.x.max(g.y) as f64 <= g.x.min(g.y) as f64 * MAX_ASPECT,
                "{g:?}"
            );
        }
    }

    /// A short request on a phone takes large cells; a long one the full
    /// density (B27).
    #[test]
    fn a_short_file_takes_large_cells_and_a_long_one_the_full_density() {
        let phone = Area {
            width: 1080.0,
            height: 1900.0,
            scale: 2.625,
            mm_per_px: 25.4 / 420.0,
        };
        let short = prepare(&[b'a'; 1200], "signthis-request.json", false);
        let g = grid(&short, phone);
        assert_eq!(g.x.min(g.y), 44, "{g:?}");
        assert!(frames_to_read(&short, g.x, g.y) <= READ_FRAMES);
        let mut state = 0x2545_f491_u32;
        let long: Vec<u8> = (0..60_000)
            .map(|_| {
                state ^= state << 13;
                state ^= state >> 17;
                state ^= state << 5;
                state as u8
            })
            .collect();
        let long = prepare(&long, "signthis-request.json", true);
        assert_eq!(grid(&long, phone), full(phone));
    }
}
