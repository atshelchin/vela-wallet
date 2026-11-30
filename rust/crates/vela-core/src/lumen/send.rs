//! A file shown as a code: the frames a screen shows, as data the shell
//! draws. AirKeys' runtime `CodeStream`, ported: the grid follows the area the
//! shell lays out ([`super::plan::grid`]), and a new grid is a new transfer.
//!
//! The shell draws each [`CodeFrame`] `cell_px` times as large with
//! nearest-neighbour filtering — never smoothed — centred on a dark
//! background, and shows the next one `1 / fps` seconds after this one, on
//! the refresh nearest that time.

use lumen::transfer::{prepare, Prepared, Sender};
use lumen::Renderer;

use super::plan::{full, grid, Area, Speed, ECC, MODE, QUIET};

/// Where a code is drawn: the area it may fill, in the screen's pixels, how
/// large a pixel is, and how often the screen refreshes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CodeArea {
    pub width: u32,
    pub height: u32,
    /// Pixels a point (Android: `DisplayMetrics.density`; iOS: the screen's
    /// scale).
    pub scale: f32,
    /// Millimetres a pixel; 0 when unknown.
    pub mm_per_px: f32,
    /// The display's refresh rate; 0 when unknown.
    pub refresh_hz: f32,
}

/// One frame: one pixel per cell, RGBA, the quiet zone included.
#[derive(Clone, Debug, PartialEq)]
pub struct CodeFrame {
    pub width: u32,
    pub height: u32,
    /// `width × height × 4` bytes, R, G, B, A.
    pub rgba: Vec<u8>,
    /// Screen pixels a cell.
    pub cell_px: u32,
    /// Frames a second at the code's speed on this display.
    pub fps: f32,
}

/// A file on screen: its payload, its speed, and its code for the area last
/// asked for.
pub struct Code {
    prepared: Prepared,
    speed: Speed,
    seed: u32,
    /// Transfers made so far: each new grid is a new one, with its own id.
    transfers: u32,
    /// The first frame number of the transfer on screen.
    first_seq: u32,
    area: (u32, u32, u32, u32),
    code: Option<(Sender, Renderer)>,
    cell_px: usize,
    /// One pixel per cell, kept between frames: the quiet zone stays ink.
    pixels: Vec<u32>,
    /// Always the reference sender's low density ([`full`]), never the large
    /// cells a short file takes ([`grid`]): a code a phone films (spec 110
    /// I4, B45).
    reference: bool,
}

/// A 32-bit mix (Murmur3's finaliser): the transfer id and first frame
/// number of transfer `n`, from the shell's seed.
const fn mix(seed: u32, n: u32) -> u32 {
    let mut h = seed ^ n.wrapping_mul(0x9e37_79b9);
    h ^= h >> 16;
    h = h.wrapping_mul(0x85eb_ca6b);
    h ^= h >> 13;
    h = h.wrapping_mul(0xc2b2_ae35);
    h ^ (h >> 16)
}

impl Code {
    /// `bytes` shown as the file `name`, compressed by Lumen Code's own
    /// DEFLATE when that makes it smaller (CHANNELS §3.3 allows that and no
    /// other). `seed` is random from the shell, new for each code: transfer
    /// ids "differ between transfers" (Lumen PROTOCOL §10.1).
    #[must_use]
    pub fn new(name: &str, bytes: &[u8], speed: Speed, seed: u32) -> Self {
        Self {
            prepared: prepare(bytes, name, true),
            speed,
            seed,
            transfers: 0,
            first_seq: 0,
            area: (0, 0, 0, 0),
            code: None,
            cell_px: 1,
            pixels: Vec::new(),
            reference: false,
        }
    }

    /// As [`Code::new`], at the reference sender's low density at every size
    /// ([`full`]): the grid follows the area alone, whatever the file's
    /// length, as SignThis and AirKeys show a code a phone films (spec 110
    /// I4).
    #[must_use]
    pub fn reference(name: &str, bytes: &[u8], speed: Speed, seed: u32) -> Self {
        Self {
            reference: true,
            ..Self::new(name, bytes, speed, seed)
        }
    }

    /// What the code carries: the payload (the file, or its DEFLATE stream)
    /// and whether it is compressed.
    #[must_use]
    pub fn payload(&self) -> (&[u8], bool) {
        (
            &self.prepared.payload,
            self.prepared.descriptor.flags & lumen::frame::FLAG_DEFLATE != 0,
        )
    }

    /// The transfer on screen: its id, its first frame number and its grid
    /// (`None` before the first frame).
    #[must_use]
    pub fn transfer(&self) -> Option<(u16, u32, usize, usize)> {
        self.code
            .as_ref()
            .map(|(s, _)| (s.tid, self.first_seq, s.layout.x, s.layout.y))
    }

    /// The speed. A new one changes only the frame rate: the cells, the
    /// grid and the transfer go on.
    pub fn set_speed(&mut self, speed: Speed) {
        self.speed = speed;
    }

    /// The next frame for `area`, or `None` when Lumen Code has no code for
    /// it. The code is made again, as a new transfer, when the area changes
    /// its grid.
    pub fn frame(&mut self, area: CodeArea) -> Option<CodeFrame> {
        let key = (
            area.width,
            area.height,
            area.scale.to_bits(),
            area.mm_per_px.to_bits(),
        );
        if self.code.is_none() || self.area != key {
            self.area = key;
            let to = Area {
                width: f64::from(area.width),
                height: f64::from(area.height),
                scale: f64::from(area.scale),
                mm_per_px: f64::from(area.mm_per_px),
            };
            let g = if self.reference {
                full(to)
            } else {
                grid(&self.prepared, to)
            };
            self.cell_px = g.s;
            let same = self
                .code
                .as_ref()
                .is_some_and(|(s, _)| (s.layout.x, s.layout.y) == (g.x, g.y));
            if !same {
                let ids = mix(self.seed, self.transfers);
                self.transfers = self.transfers.wrapping_add(1);
                let sender = Sender::new(
                    &self.prepared,
                    MODE,
                    ECC,
                    g.x,
                    g.y,
                    (ids >> 16) as u16,
                    ids & 255,
                )?;
                let renderer = Renderer::new(&sender.layout, sender.mode, 1, QUIET);
                self.pixels = vec![renderer.ink; renderer.width * renderer.height];
                self.first_seq = ids & 255;
                self.code = Some((sender, renderer));
            }
        }
        let (sender, r) = self.code.as_mut()?;
        r.cell_pixels(&sender.next_frame().cells, &mut self.pixels);
        let mut rgba = Vec::with_capacity(self.pixels.len() * 4);
        for p in &self.pixels {
            rgba.extend_from_slice(&p.to_le_bytes());
        }
        Some(CodeFrame {
            width: r.width as u32,
            height: r.height as u32,
            rgba,
            cell_px: self.cell_px as u32,
            fps: self.speed.fps(area.refresh_hz),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::super::picture::{FrameRef, PlaneRef};
    use super::super::receive::Reception;
    use super::super::CameraAbilities;
    use super::*;

    const PHONE: CodeArea = CodeArea {
        width: 1080,
        height: 1700,
        scale: 2.625,
        mm_per_px: 25.4 / 420.0,
        refresh_hz: 60.0,
    };

    /// A frame as a camera that sees only the code would give it: each cell
    /// `k` pixels, in full-range BT.601 Y′CbCr 4:2:0 (Cb, Cr interleaved).
    fn filmed(frame: &CodeFrame, k: usize) -> (usize, usize, Vec<u8>, Vec<u8>) {
        let (w, h) = (frame.width as usize * k, frame.height as usize * k);
        let mut y = vec![0u8; w * h];
        let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
        let mut cbcr = vec![128u8; cw * ch * 2];
        for py in 0..h {
            for px in 0..w {
                let at = ((py / k) * frame.width as usize + px / k) * 4;
                let (r, g, b) = (
                    f64::from(frame.rgba[at]),
                    f64::from(frame.rgba[at + 1]),
                    f64::from(frame.rgba[at + 2]),
                );
                y[py * w + px] = (0.299 * r + 0.587 * g + 0.114 * b)
                    .round()
                    .clamp(0.0, 255.0) as u8;
                if py % 2 == 0 && px % 2 == 0 {
                    let c = (py / 2 * cw + px / 2) * 2;
                    cbcr[c] = (128.0 - 0.168_736 * r - 0.331_264 * g + 0.5 * b)
                        .round()
                        .clamp(0.0, 255.0) as u8;
                    cbcr[c + 1] = (128.0 + 0.5 * r - 0.418_688 * g - 0.081_312 * b)
                        .round()
                        .clamp(0.0, 255.0) as u8;
                }
            }
        }
        (w, h, y, cbcr)
    }

    fn read_back(
        code: &mut Code,
        k: usize,
        max: u64,
        frames: usize,
    ) -> Option<(String, Vec<u8>, usize)> {
        let mut rx = Reception::new(max, CameraAbilities::default());
        for n in 0..frames {
            let frame = code.frame(PHONE)?;
            let (w, h, y, cbcr) = filmed(&frame, k);
            let f = FrameRef {
                width: w,
                height: h,
                y: PlaneRef {
                    data: &y,
                    row_stride: w,
                    pixel_stride: 1,
                },
                u: PlaneRef {
                    data: &cbcr,
                    row_stride: w.div_ceil(2) * 2,
                    pixel_stride: 2,
                },
                v: PlaneRef {
                    data: &cbcr[1..],
                    row_stride: w.div_ceil(2) * 2,
                    pixel_stride: 2,
                },
            };
            if let Some(file) = rx.read(&f, 0, n as u64 * 50, (0, 0)).file {
                return Some((file.name, file.bytes, n + 1));
            }
        }
        None
    }

    #[test]
    fn a_code_reads_back_through_the_reception_as_its_file() {
        let bytes: Vec<u8> = (0..3000u32).map(|i| (i * 31 % 251) as u8).collect();
        let mut code = Code::new("signthis-request.json", &bytes, Speed::Slow, 7);
        let (name, got, frames) =
            read_back(&mut code, 3, 1 << 16, 40).unwrap_or_else(|| unreachable!("read"));
        assert_eq!(name, "signthis-request.json");
        assert_eq!(got, bytes);
        assert!(frames <= 8, "{frames} frames");
        let f = code.frame(PHONE).unwrap_or_else(|| unreachable!("a frame"));
        assert!((f.fps - 12.0).abs() < 1e-3, "Slow on 60 Hz");
        assert_eq!(f.rgba.len(), (f.width * f.height * 4) as usize);
    }

    #[test]
    fn a_file_over_the_receptions_limit_is_refused_not_read() {
        let bytes: Vec<u8> = (0..5000u32)
            .map(|i| (i.wrapping_mul(2_654_435_761) >> 11) as u8)
            .collect();
        let mut code = Code::new("big.bin", &bytes, Speed::Fast, 9);
        assert!(read_back(&mut code, 3, 4096, 30).is_none());
    }

    #[test]
    fn a_new_grid_is_a_new_transfer_and_a_new_speed_is_not() {
        let mut code = Code::new("a.json", b"{\"a\":1}", Speed::Fast, 1);
        let a = code.frame(PHONE).unwrap_or_else(|| unreachable!("a frame"));
        let tid = code.code.as_ref().map(|(s, _)| s.tid);
        code.set_speed(Speed::Ultra);
        let b = code.frame(PHONE).unwrap_or_else(|| unreachable!("a frame"));
        assert_eq!(code.code.as_ref().map(|(s, _)| s.tid), tid);
        assert!((a.fps - 20.0).abs() < 1e-3 && (b.fps - 30.0).abs() < 1e-3);
        let wide = CodeArea {
            width: 1700,
            height: 1080,
            ..PHONE
        };
        code.frame(wide).unwrap_or_else(|| unreachable!("a frame"));
        assert_ne!(code.code.as_ref().map(|(s, _)| s.tid), tid);
    }
}
