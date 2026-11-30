//! Lumen Code over uniffi (`vela_core::lumen`): a code the phones draw, and
//! the reading of camera frames. General, like the module: SignThis's camera
//! channel (`signthis_camera_sender`, `signthis_camera_receiver` in
//! `signthis_bridge.rs`) is its first user, an outside signer (spec 110 I4)
//! will be the next.
//!
//! ```text
//!  display link ── LumenSender.frame(area) ──► the next frame: one pixel a cell,
//!                                              the whole number to scale it by, its rate
//!  camera thread ── LumenReceiver.read(frame) ──► located? progress, tip, a finished file
//!               ── LumenReceiver.camera_control() ──► exposure, frame rate, focus to set
//! ```
//!
//! **Frames are read where they lie.** A camera frame crosses as its three
//! planes, each with its strides, as the platform hands them over (Android's
//! `YUV_420_888`; an iPhone's biplanar 4:2:0 passes its chroma plane as `u`
//! and no `v`), by address ([`LumenReceiver::read_planes`], as AirKeys does):
//! the core reads only the part around the code. Measured on an emulator
//! (spec 110 step 6, `LumenDebugFeed`'s bench): copied into the call
//! ([`LumenReceiver::read`]), crossing cost 18, 42 and 52 ms a frame at
//! 1280 × 720, 1920 × 1080 and 1920 × 1440 (uniffi lifts a `Vec<u8>` a byte
//! at a time, about 10 ms a megabyte) beside a scan of 11 to 14 ms; read in
//! place, under 1 ms. The copied form stays for tests and tools.

use std::sync::{Arc, Mutex, MutexGuard};

use vela_core::lumen::{
    self, camera::CameraExposure as Exposure, reading::Tip, CameraAbilities, Code, CodeArea,
    FrameRef, PlaneRef, Reception, Speed,
};

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    // a panic on another thread leaves plain data behind; carry on with it
    m.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

/// How fast a code plays (SignThis `CHANNELS.md` §3.1): Slow up to 12 frames
/// a second, Fast 20, Ultra 30. The cells are the same at every speed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum LumenSpeed {
    Slow,
    Fast,
    Ultra,
}

impl From<LumenSpeed> for Speed {
    fn from(speed: LumenSpeed) -> Self {
        match speed {
            LumenSpeed::Slow => Self::Slow,
            LumenSpeed::Fast => Self::Fast,
            LumenSpeed::Ultra => Self::Ultra,
        }
    }
}

/// Where a code is drawn: the area it may fill, in the screen's pixels, how
/// large a pixel is, and how often the screen refreshes.
#[derive(Debug, Clone, Copy, PartialEq, uniffi::Record)]
pub struct LumenCodeArea {
    pub width: u32,
    pub height: u32,
    /// Pixels a point (Android: `DisplayMetrics.density`; iOS: the screen's
    /// scale).
    pub scale: f32,
    /// Millimetres a pixel (Android: 25.4 / `xdpi`); 0 when unknown.
    pub mm_per_px: f32,
    /// The display's refresh rate; 0 when unknown.
    pub refresh_hz: f32,
}

/// One code frame: one pixel per cell (RGBA: R, G, B, A bytes; the quiet
/// zone included). Draw it `cell_px` times as large with nearest-neighbour
/// filtering — never smoothed — centred on a dark background, and show the
/// next one `1 / fps` seconds after this one, on the refresh nearest that
/// time.
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct LumenCodeFrame {
    pub width: u32,
    pub height: u32,
    pub rgba: Vec<u8>,
    pub cell_px: u32,
    pub fps: f32,
}

/// A file shown as a code. Its grid follows the area it is drawn in; a new
/// grid starts a new transfer.
#[derive(uniffi::Object)]
pub struct LumenSender(Mutex<Code>);

impl LumenSender {
    /// A code the core made (`airkeys::code`).
    pub(crate) fn of(code: Code) -> Arc<Self> {
        Arc::new(Self(Mutex::new(code)))
    }
}

#[uniffi::export]
impl LumenSender {
    /// `bytes` shown as the file `name`, at `speed`, compressed only by Lumen
    /// Code's own DEFLATE. `seed`: random from the shell, new for each code
    /// (the transfer ids come from it).
    #[uniffi::constructor]
    #[must_use]
    #[allow(clippy::needless_pass_by_value)]
    pub fn new(name: String, bytes: Vec<u8>, speed: LumenSpeed, seed: u32) -> Arc<Self> {
        Arc::new(Self(Mutex::new(Code::new(
            &name,
            &bytes,
            speed.into(),
            seed,
        ))))
    }

    /// As [`LumenSender::new`], at the reference sender's low density at
    /// every size: no large cells for a short file. A code a phone films
    /// (spec 110 I4, B45).
    #[uniffi::constructor]
    #[must_use]
    #[allow(clippy::needless_pass_by_value)]
    pub fn reference(name: String, bytes: Vec<u8>, speed: LumenSpeed, seed: u32) -> Arc<Self> {
        Self::of(Code::reference(&name, &bytes, speed.into(), seed))
    }

    /// The next frame for `area`, or `None` when Lumen Code has no code that
    /// size. Call it at the frame's `fps` while the code is on screen.
    pub fn frame(&self, area: LumenCodeArea) -> Option<LumenCodeFrame> {
        let frame = lock(&self.0).frame(CodeArea {
            width: area.width,
            height: area.height,
            scale: area.scale,
            mm_per_px: area.mm_per_px,
            refresh_hz: area.refresh_hz,
        })?;
        Some(LumenCodeFrame {
            width: frame.width,
            height: frame.height,
            rgba: frame.rgba,
            cell_px: frame.cell_px,
            fps: frame.fps,
        })
    }

    /// A new speed: the frame rate changes, the transfer goes on.
    pub fn set_speed(&self, speed: LumenSpeed) {
        lock(&self.0).set_speed(speed.into());
    }
}

/// One plane of a camera frame, copied: sample (x, y) is
/// `data[y · row_stride + x · pixel_stride]`.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct LumenPlane {
    pub data: Vec<u8>,
    pub row_stride: u32,
    pub pixel_stride: u32,
}

/// A camera frame in Y′CbCr 4:2:0 (full range), its planes copied into the
/// call. `v` with no data: the chroma is interleaved in `u`, Cr one byte after
/// each Cb (an iPhone's biplanar frame, `pixel_stride` 2).
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct LumenCameraFrame {
    pub width: u32,
    pub height: u32,
    pub y: LumenPlane,
    pub u: LumenPlane,
    pub v: LumenPlane,
    /// Degrees clockwise that turn the frame upright as the preview shows it
    /// (CameraX: `rotationDegrees`). The back camera only: never mirrored.
    pub rotation: u32,
    /// When the frame was captured, in milliseconds on a clock that only goes
    /// forward (the camera's own timestamps).
    pub time_ms: u64,
    /// The exposure (ns) and sensitivity (ISO) the camera reports for this
    /// capture; 0 when it does not say.
    pub exposure_ns: u64,
    pub iso: u32,
}

/// One plane of a camera frame where the platform keeps it: `len` bytes from
/// `address` (Android: a direct buffer's, `Native.getDirectBufferPointer`;
/// iOS: `CVPixelBufferGetBaseAddressOfPlane` while the buffer is locked);
/// sample (x, y) at `y · row_stride + x · pixel_stride`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Record)]
pub struct LumenPlaneAt {
    pub address: u64,
    pub len: u64,
    pub row_stride: u32,
    pub pixel_stride: u32,
}

/// A camera frame read where it lies, without a copy. The memory must stay
/// valid and unchanged until [`LumenReceiver::read_planes`] returns (CameraX:
/// the image is closed after the call; iOS: unlock after it). `v` with address
/// 0: the chroma is interleaved in `u`, Cr one byte after each Cb.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Record)]
pub struct LumenCameraPlanes {
    pub width: u32,
    pub height: u32,
    pub y: LumenPlaneAt,
    pub u: LumenPlaneAt,
    pub v: LumenPlaneAt,
    /// As [`LumenCameraFrame::rotation`].
    pub rotation: u32,
    /// As [`LumenCameraFrame::time_ms`].
    pub time_ms: u64,
    pub exposure_ns: u64,
    pub iso: u32,
}

/// The bytes of a plane where the shell says they are; `None` for an address
/// or a length that cannot be one.
#[allow(unsafe_code)]
fn at(p: &LumenPlaneAt) -> Option<&[u8]> {
    if p.address == 0 || p.len == 0 || p.len > isize::MAX as u64 {
        return None;
    }
    let len = usize::try_from(p.len).ok()?;
    // SAFETY: the shell passes a buffer's address and its length, valid and
    // unchanged for the duration of this call (LumenCameraPlanes); every read
    // the core makes of it is checked against this length first
    // (`FrameRef::is_valid`, then indexing), so nothing outside it is read.
    Some(unsafe { std::slice::from_raw_parts(p.address as usize as *const u8, len) })
}

fn plane_at(p: &LumenPlaneAt) -> Option<PlaneRef<'_>> {
    at(p).map(|data| PlaneRef {
        data,
        row_stride: p.row_stride as usize,
        pixel_stride: p.pixel_stride as usize,
    })
}

/// What the camera can do, as the shell found it when it opened.
#[derive(Debug, Clone, Copy, PartialEq, uniffi::Record)]
pub struct LumenCameraAbilities {
    /// Exposure time and sensitivity can be set by hand (Camera2's
    /// `MANUAL_SENSOR`).
    pub manual: bool,
    pub iso_min: u32,
    pub iso_max: u32,
    pub exposure_min_ns: u64,
    pub exposure_max_ns: u64,
    /// The steady frame rate the camera runs at (30 on most phones).
    pub fps: u32,
    /// A faster steady rate it offers at the same picture size, or 0.
    pub fast_fps: u32,
    /// Exposure compensation: the size of a step in EV (0: none), and the
    /// steps allowed.
    pub ev_step: f32,
    pub ev_min: i32,
    pub ev_max: i32,
}

impl From<LumenCameraAbilities> for CameraAbilities {
    fn from(a: LumenCameraAbilities) -> Self {
        Self {
            manual: a.manual,
            iso_min: a.iso_min,
            iso_max: a.iso_max,
            exposure_min_ns: a.exposure_min_ns,
            exposure_max_ns: a.exposure_max_ns,
            fps: a.fps,
            fast_fps: a.fast_fps,
            ev_step: a.ev_step,
            ev_min: a.ev_min,
            ev_max: a.ev_max,
        }
    }
}

/// A camera the shell knows nothing about: its own exposure, 30 frames a
/// second.
#[uniffi::export]
#[must_use]
pub fn lumen_camera_abilities_unknown() -> LumenCameraAbilities {
    let a = CameraAbilities::default();
    LumenCameraAbilities {
        manual: a.manual,
        iso_min: a.iso_min,
        iso_max: a.iso_max,
        exposure_min_ns: a.exposure_min_ns,
        exposure_max_ns: a.exposure_max_ns,
        fps: a.fps,
        fast_fps: a.fast_fps,
        ev_step: a.ev_step,
        ev_min: a.ev_min,
        ev_max: a.ev_max,
    }
}

/// How the camera should expose.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum LumenExposure {
    /// The camera's own exposure, shifted by `compensation` steps (0: as it
    /// is).
    Auto { compensation: i32 },
    /// Held by hand (automatic exposure off).
    Manual {
        exposure_ns: u64,
        iso: u32,
        frame_ns: u64,
    },
}

/// A point: in a [`LumenCameraControl`], fractions of the frame's width and
/// height as the camera delivers it (not turned upright); in a
/// [`LumenReading`], the frame's pixels.
#[derive(Debug, Clone, Copy, PartialEq, uniffi::Record)]
pub struct LumenPoint {
    pub x: f32,
    pub y: f32,
}

/// What the camera should do now. Apply what changed since the last one.
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct LumenCameraControl {
    pub exposure: LumenExposure,
    /// Frames a second.
    pub fps: u32,
    /// Changes each time the focus should run again: on `focus` and held
    /// there, or, with `focus` empty, given back to continuous focus.
    pub focus_turn: u32,
    pub focus: Option<LumenPoint>,
}

/// What the filming screen should say about a code it sees but reads badly.
#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum LumenTip {
    /// The cells are too small in the picture: move closer, turn the phone,
    /// or both.
    Cells { closer: bool, turn: bool },
    /// Too few of the code's frames arrive whole: a slower speed (Fast when
    /// `fast`, else Slow) on the screen that shows it.
    Slower { fast: bool },
}

/// A file read whole: the name its sender gave it (not a path) and its bytes.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct LumenFile {
    pub name: String,
    pub bytes: Vec<u8>,
}

/// What one camera frame gave.
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct LumenReading {
    /// This frame located a code.
    pub located: bool,
    /// Its corners, in the frame's pixels, in order around it (empty when
    /// not located).
    pub corners: Vec<LumenPoint>,
    /// Fountain symbols of the file being read, received and needed (0 and 0
    /// before its descriptor, and once it is complete).
    pub received: u32,
    pub needed: u32,
    /// The file being read is over the limit: it is not read.
    pub refused: bool,
    pub tip: Option<LumenTip>,
    /// A file this frame completed, handed out once. Reading goes on: the
    /// next file is read as this one was.
    pub file: Option<LumenFile>,
}

/// Numbers about the last second of reading, for a debug log (nothing of what
/// is read).
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
pub struct LumenScanReport {
    pub frame_width: u32,
    pub frame_height: u32,
    pub camera_fps: f32,
    pub scans: u32,
    pub located: u32,
    pub grid_x: u32,
    pub grid_y: u32,
    pub cell_px: f32,
    pub sender_fps: f32,
    pub codewords_ok: u32,
    pub codewords_total: u32,
    /// Time a scan took inside the core (the crop and scale included), mean
    /// and longest, in milliseconds.
    pub scan_ms_mean: f32,
    pub scan_ms_max: f32,
    pub scanned_width: u32,
    pub scanned_height: u32,
    pub received: u32,
    pub needed: u32,
    pub exposure_ns: u64,
    pub iso: u32,
    pub exposure_held: bool,
}

/// One time the camera is open, reading files: a frame at a time from any
/// thread, the camera set after each as [`Self::camera_control`] says.
#[derive(uniffi::Object)]
pub struct LumenReceiver(Mutex<Reception>);

impl LumenReceiver {
    pub(crate) fn with_limit(max_bytes: u64, abilities: LumenCameraAbilities) -> Arc<Self> {
        Arc::new(Self(Mutex::new(Reception::new(
            max_bytes,
            abilities.into(),
        ))))
    }
}

fn plane(p: &LumenPlane) -> PlaneRef<'_> {
    PlaneRef {
        data: &p.data,
        row_stride: p.row_stride as usize,
        pixel_stride: p.pixel_stride as usize,
    }
}

#[uniffi::export]
impl LumenReceiver {
    /// A receiver that refuses any file over `max_bytes`, from its
    /// descriptor, before it is complete.
    #[uniffi::constructor]
    #[must_use]
    pub fn new(max_bytes: u64, abilities: LumenCameraAbilities) -> Arc<Self> {
        Self::with_limit(max_bytes, abilities)
    }

    /// One camera frame. A frame whose planes do not hold what its size and
    /// strides name is ignored.
    #[allow(clippy::needless_pass_by_value)]
    pub fn read(&self, frame: LumenCameraFrame) -> LumenReading {
        let u = plane(&frame.u);
        // biplanar: Cr is the byte after each Cb
        let v = if frame.v.data.is_empty() {
            PlaneRef {
                data: frame.u.data.get(1..).unwrap_or_default(),
                ..u
            }
        } else {
            plane(&frame.v)
        };
        let f = FrameRef {
            width: frame.width as usize,
            height: frame.height as usize,
            y: plane(&frame.y),
            u,
            v,
        };
        let read = lock(&self.0).read(
            &f,
            frame.rotation,
            frame.time_ms,
            (frame.exposure_ns, frame.iso),
        );
        reading(read)
    }

    /// One camera frame read where the platform keeps it ([`LumenCameraPlanes`]),
    /// from the camera's thread: as [`Self::read`], without copying the frame.
    pub fn read_planes(&self, frame: LumenCameraPlanes) -> LumenReading {
        let (Some(y), Some(u)) = (plane_at(&frame.y), plane_at(&frame.u)) else {
            return self.idle();
        };
        let v = if frame.v.address == 0 {
            PlaneRef {
                data: u.data.get(1..).unwrap_or_default(),
                ..u
            }
        } else {
            let Some(v) = plane_at(&frame.v) else {
                return self.idle();
            };
            v
        };
        let f = FrameRef {
            width: frame.width as usize,
            height: frame.height as usize,
            y,
            u,
            v,
        };
        let read = lock(&self.0).read(
            &f,
            frame.rotation,
            frame.time_ms,
            (frame.exposure_ns, frame.iso),
        );
        reading(read)
    }

    /// What the camera can do, once it is open (and again when that changes:
    /// a held exposure the camera refused).
    pub fn camera_opened(&self, abilities: LumenCameraAbilities) {
        lock(&self.0).set_abilities(abilities.into());
    }

    /// What the camera should do now: exposure, frame rate, focus. Ask after
    /// each frame; apply what changed.
    pub fn camera_control(&self) -> LumenCameraControl {
        let c = lock(&self.0).control();
        LumenCameraControl {
            exposure: match c.exposure {
                Exposure::Auto { compensation } => LumenExposure::Auto { compensation },
                Exposure::Manual {
                    exposure_ns,
                    iso,
                    frame_ns,
                } => LumenExposure::Manual {
                    exposure_ns,
                    iso,
                    frame_ns,
                },
            },
            fps: c.fps,
            focus_turn: c.focus_turn,
            focus: c.focus.map(|p| LumenPoint { x: p.x, y: p.y }),
        }
    }

    /// What happened to the exposure and the focus since last asked, one line
    /// each, for a debug log.
    pub fn camera_events(&self) -> Vec<String> {
        lock(&self.0).take_events()
    }

    /// Numbers about the last second of reading, for a debug log.
    pub fn report(&self) -> LumenScanReport {
        let r: lumen::ScanReport = lock(&self.0).report();
        LumenScanReport {
            frame_width: r.frame_width,
            frame_height: r.frame_height,
            camera_fps: r.camera_fps,
            scans: r.scans,
            located: r.located,
            grid_x: r.grid_x,
            grid_y: r.grid_y,
            cell_px: r.cell_px,
            sender_fps: r.sender_fps,
            codewords_ok: r.codewords_ok,
            codewords_total: r.codewords_total,
            scan_ms_mean: r.scan_ms_mean,
            scan_ms_max: r.scan_ms_max,
            scanned_width: r.scanned_width,
            scanned_height: r.scanned_height,
            received: r.received,
            needed: r.needed,
            exposure_ns: r.exposure_ns,
            iso: r.iso,
            exposure_held: r.exposure_held,
        }
    }
}

/// A reading, in the uniffi types.
fn reading(read: lumen::Reading) -> LumenReading {
    LumenReading {
        located: read.located,
        corners: read
            .corners
            .map(|c| c.iter().map(|&[x, y]| LumenPoint { x, y }).collect())
            .unwrap_or_default(),
        received: read.received,
        needed: read.needed,
        refused: read.refused,
        tip: read.tip.map(|tip| match tip {
            Tip::Cells { closer, turn } => LumenTip::Cells { closer, turn },
            Tip::Slower { fast } => LumenTip::Slower { fast },
        }),
        file: read.file.map(|f| LumenFile {
            name: f.name,
            bytes: f.bytes,
        }),
    }
}

impl LumenReceiver {
    /// What a frame that cannot be read says: no code, the progress as it stands.
    fn idle(&self) -> LumenReading {
        reading(lumen::Reading {
            located: false,
            corners: None,
            received: 0,
            needed: 0,
            refused: false,
            tip: None,
            file: None,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A code from the sender, filmed as a camera that sees only it would give
    /// it (each cell 3 pixels, Android's three planes, then an iPhone's
    /// biplanar form), reads back as its file.
    #[test]
    fn a_sent_code_reads_back_through_the_uniffi_types_both_plane_forms() {
        let bytes: Vec<u8> = (0..2400u32).map(|i| (i * 37 % 253) as u8).collect();
        let area = LumenCodeArea {
            width: 1080,
            height: 1700,
            scale: 2.625,
            mm_per_px: 25.4 / 420.0,
            refresh_hz: 60.0,
        };
        for biplanar in [false, true] {
            let sender = LumenSender::new("a.bin".into(), bytes.clone(), LumenSpeed::Slow, 42);
            let rx = LumenReceiver::new(65_536, lumen_camera_abilities_unknown());
            let mut got = None;
            for n in 0..40u64 {
                let frame = sender
                    .frame(area)
                    .unwrap_or_else(|| unreachable!("a frame"));
                let k = 3usize;
                let (w, h) = (frame.width as usize * k, frame.height as usize * k);
                let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
                let mut y = vec![0u8; w * h];
                let (mut cb, mut cr) = (vec![128u8; cw * ch], vec![128u8; cw * ch]);
                for py in 0..h {
                    for px in 0..w {
                        let at = ((py / k) * frame.width as usize + px / k) * 4;
                        let [r, g, b] = [0, 1, 2].map(|i| f64::from(frame.rgba[at + i]));
                        y[py * w + px] = (0.299 * r + 0.587 * g + 0.114 * b).round() as u8;
                        if py % 2 == 0 && px % 2 == 0 {
                            let c = py / 2 * cw + px / 2;
                            cb[c] = (128.0 - 0.168_736 * r - 0.331_264 * g + 0.5 * b)
                                .round()
                                .clamp(0.0, 255.0) as u8;
                            cr[c] = (128.0 + 0.5 * r - 0.418_688 * g - 0.081_312 * b)
                                .round()
                                .clamp(0.0, 255.0) as u8;
                        }
                    }
                }
                let (u, v) = if biplanar {
                    let inter: Vec<u8> = cb.iter().zip(&cr).flat_map(|(&b, &r)| [b, r]).collect();
                    (
                        LumenPlane {
                            data: inter,
                            row_stride: (cw * 2) as u32,
                            pixel_stride: 2,
                        },
                        LumenPlane {
                            data: Vec::new(),
                            row_stride: 0,
                            pixel_stride: 0,
                        },
                    )
                } else {
                    (
                        LumenPlane {
                            data: cb,
                            row_stride: cw as u32,
                            pixel_stride: 1,
                        },
                        LumenPlane {
                            data: cr,
                            row_stride: cw as u32,
                            pixel_stride: 1,
                        },
                    )
                };
                let reading = rx.read(LumenCameraFrame {
                    width: w as u32,
                    height: h as u32,
                    y: LumenPlane {
                        data: y,
                        row_stride: w as u32,
                        pixel_stride: 1,
                    },
                    u,
                    v,
                    rotation: 0,
                    time_ms: n * 40,
                    exposure_ns: 0,
                    iso: 0,
                });
                if let Some(file) = reading.file {
                    got = Some(file);
                    break;
                }
            }
            assert_eq!(
                got,
                Some(LumenFile {
                    name: "a.bin".into(),
                    bytes: bytes.clone()
                }),
                "biplanar {biplanar}"
            );
        }
    }

    /// The same frames read where they lie: the planes by address, a plane
    /// with no address ignored.
    #[test]
    fn frames_read_in_place_read_as_copied_ones() {
        let bytes: Vec<u8> = (0..900u32).map(|i| (i * 13 % 251) as u8).collect();
        let area = LumenCodeArea {
            width: 1080,
            height: 1700,
            scale: 2.625,
            mm_per_px: 25.4 / 420.0,
            refresh_hz: 60.0,
        };
        let sender = LumenSender::new("b.bin".into(), bytes.clone(), LumenSpeed::Slow, 5);
        let rx = LumenReceiver::new(65_536, lumen_camera_abilities_unknown());
        let mut got = None;
        for n in 0..20u64 {
            let frame = sender
                .frame(area)
                .unwrap_or_else(|| unreachable!("a frame"));
            let k = 3usize;
            let (w, h) = (frame.width as usize * k, frame.height as usize * k);
            let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
            let mut y = vec![0u8; w * h];
            let mut cbcr = vec![128u8; cw * ch * 2];
            for py in 0..h {
                for px in 0..w {
                    let at = ((py / k) * frame.width as usize + px / k) * 4;
                    let [r, g, b] = [0, 1, 2].map(|i| f64::from(frame.rgba[at + i]));
                    y[py * w + px] = (0.299 * r + 0.587 * g + 0.114 * b).round() as u8;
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
            let at = |v: &Vec<u8>, row: usize, px: u32| LumenPlaneAt {
                address: v.as_ptr() as u64,
                len: v.len() as u64,
                row_stride: row as u32,
                pixel_stride: px,
            };
            let none = LumenPlaneAt {
                address: 0,
                len: 0,
                row_stride: 0,
                pixel_stride: 0,
            };
            let planes = LumenCameraPlanes {
                width: w as u32,
                height: h as u32,
                y: at(&y, w, 1),
                u: at(&cbcr, cw * 2, 2),
                v: none,
                rotation: 0,
                time_ms: n * 83,
                exposure_ns: 0,
                iso: 0,
            };
            // no luma where it says: nothing read
            assert!(rx
                .read_planes(LumenCameraPlanes { y: none, ..planes })
                .file
                .is_none());
            if let Some(file) = rx.read_planes(planes).file {
                got = Some(file);
                break;
            }
        }
        assert_eq!(
            got,
            Some(LumenFile {
                name: "b.bin".into(),
                bytes
            })
        );
    }

    #[test]
    fn a_frame_smaller_than_it_says_is_ignored() {
        let rx = LumenReceiver::new(1024, lumen_camera_abilities_unknown());
        let empty = LumenPlane {
            data: vec![0; 10],
            row_stride: 64,
            pixel_stride: 1,
        };
        let reading = rx.read(LumenCameraFrame {
            width: 64,
            height: 64,
            y: empty.clone(),
            u: empty.clone(),
            v: empty,
            rotation: 90,
            time_ms: 1,
            exposure_ns: 0,
            iso: 0,
        });
        assert!(!reading.located && reading.file.is_none());
    }
}
