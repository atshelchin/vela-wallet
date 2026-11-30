//! The camera that films an AirKeys code (spec 110 I4): each frame handed to
//! the core's Lumen Code reader (`vela_core::airkeys::receiver`, B47), each
//! finished file kept for the screen that asked, which takes it or drops it
//! while filming goes on (B43).
//!
//! The same camera as the scanner's ([`camera::capture_frames`]): macOS
//! only, the default camera, its frames decoded to RGB by the driver. Here
//! each one is turned into the full-range Y′CbCr 4:2:0 planes the reader
//! reads (the conversion the web does in wasm, `readRgba`), read on the
//! capture thread — never the window's — and put on screen mirrored, as a
//! laptop's own camera is shown (its pictures are read as they come).
//!
//! The camera runs only while its screen is up (B28): a [`Film`] is made on
//! the person's press and dropped when the screen goes, which stops the
//! thread and lets the camera go.
//!
//! ## Where frames come from
//!
//! - [`Source::Camera`]: the machine's camera, in a signed-in person's own
//!   session ([`camera::Source::for_session`]'s rule).
//! - [`Source::Fixture`]: the gallery, a design page, a pinned flow stack:
//!   nothing is opened, nothing is read, the picture stays dark.
//! - [`Source::Feed`]: a developer build's stand-in camera
//!   (`VELA_AIRKEYS_CAMERA=<file>`, read through `dev_env`, so a release
//!   build has no such path): the file is read afresh each time the camera
//!   "opens" — a 4:2:0 video (`YUV4MPEG2 … C420jpeg`), played in a loop at
//!   its 30 frames a second straight into the reader, as Chromium's fake
//!   camera plays the web's; or one word, `denied`, `absent` or
//!   `unavailable`, for the camera that is not there.

use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use image::RgbaImage;
use vela_core::lumen::{CameraAbilities, FrameRef, PlaneRef, Reception};

use super::camera::{self, CameraFailure};

/// Where a film's frames come from. Chosen once, before anything starts.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Source {
    Camera,
    Fixture,
    /// A developer build's stand-in camera: a file.
    Feed(PathBuf),
}

/// The developer build's stand-in camera, when one is named.
#[must_use]
pub fn feed() -> Option<PathBuf> {
    crate::dev_env::var_os!("VELA_AIRKEYS_CAMERA").map(PathBuf::from)
}

impl Source {
    /// The scanner's rule (PR 3 note 7), with the developer build's feed
    /// first: it opens no camera either.
    #[must_use]
    pub fn for_session(gallery: bool, signed_in: bool, flow_pinned: bool) -> Self {
        if let Some(path) = feed() {
            return Self::Feed(path);
        }
        match camera::Source::for_session(gallery, signed_in, flow_pinned) {
            camera::Source::Camera => Self::Camera,
            camera::Source::Fixture => Self::Fixture,
        }
    }
}

/// Whether this desktop can film a phone at all: a capture backend (macOS),
/// or a developer build's feed. Elsewhere AirKeys is not offered.
#[must_use]
pub fn can_film() -> bool {
    cfg!(target_os = "macos") || feed().is_some()
}

/// What the screen reads, published by the capture thread.
#[derive(Default)]
struct Shared {
    /// The newest picture, as shown (mirrored for the machine's camera).
    frame: Option<RgbaImage>,
    /// Fountain symbols of the code being read: received, needed.
    progress: (u32, u32),
    /// Files read whole, not yet judged, oldest first.
    files: VecDeque<Vec<u8>>,
    failure: Option<CameraFailure>,
    /// A frame came: the camera is running (past any permission prompt).
    live: bool,
}

/// One time the camera is open. Dropping it stops the thread.
pub struct Film {
    shared: Arc<Mutex<Shared>>,
    stop: Arc<AtomicBool>,
    source: Source,
}

impl Drop for Film {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::SeqCst);
    }
}

/// What the screen shows of a film now.
#[derive(Clone, Debug, Default)]
pub struct Look {
    pub frame: Option<RgbaImage>,
    /// How much of the code being read is in, 0 to 1; `None` before one is
    /// seen.
    pub progress: Option<f32>,
    pub failure: Option<CameraFailure>,
    pub live: bool,
}

impl Film {
    /// The newest picture, how much is read, and why there is no picture.
    #[must_use]
    pub fn look(&self) -> Look {
        let Ok(shared) = self.shared.lock() else {
            return Look {
                failure: Some(CameraFailure::Unavailable),
                ..Look::default()
            };
        };
        let (received, needed) = shared.progress;
        #[allow(
            clippy::cast_precision_loss,
            clippy::allow_attributes,
            reason = "symbol counts, far under 2^24"
        )]
        let progress = (needed > 0).then(|| (received as f32 / needed as f32).min(1.0));
        Look {
            frame: shared.frame.clone(),
            progress,
            failure: shared.failure,
            live: shared.live,
        }
    }

    /// The oldest file read whole and not yet judged.
    #[must_use]
    pub fn take_file(&self) -> Option<Vec<u8>> {
        self.shared.lock().ok()?.files.pop_front()
    }

    /// The machine's own camera (not a drawn frame, not a developer feed).
    #[must_use]
    pub fn is_camera(&self) -> bool {
        self.source == Source::Camera
    }

    /// Nothing is filmed: a gallery or design session.
    #[must_use]
    pub fn is_fixture(&self) -> bool {
        self.source == Source::Fixture
    }
}

/// Open the camera (or its stand-in) and read. Call on the person's press.
#[must_use]
pub fn start(source: Source) -> Film {
    let shared = Arc::new(Mutex::new(Shared::default()));
    let stop = Arc::new(AtomicBool::new(false));
    match &source {
        Source::Camera => {
            crate::diag::vlog!("camera", "opening the default camera for an AirKeys code");
            spawn_camera(&shared, &stop);
        }
        Source::Fixture => {
            crate::diag::vlog!("camera", "AirKeys fixture — no camera is opened");
        }
        Source::Feed(path) => {
            crate::diag::vlog!("camera", "AirKeys stand-in camera: {}", path.display());
            spawn_feed(path.clone(), &shared, &stop);
        }
    }
    Film {
        shared,
        stop,
        source,
    }
}

/// The reader's state for one film: the core's reception and the planes a
/// frame is converted into.
struct Reader {
    reception: Reception,
    started: Instant,
    y: Vec<u8>,
    u: Vec<u8>,
    v: Vec<u8>,
}

impl Reader {
    fn new() -> Self {
        Self {
            reception: vela_core::airkeys::receiver(CameraAbilities::default()),
            started: Instant::now(),
            y: Vec::new(),
            u: Vec::new(),
            v: Vec::new(),
        }
    }

    /// One frame's planes read; what it gave published.
    fn read(&mut self, frame: &FrameRef<'_>, time_ms: u64, shared: &Mutex<Shared>) {
        let reading = self.reception.read(frame, 0, time_ms, (0, 0));
        if let Ok(mut shared) = shared.lock() {
            shared.live = true;
            shared.progress = (reading.received, reading.needed);
            if let Some(file) = reading.file {
                shared.files.push_back(file.bytes);
            }
        }
    }

    fn elapsed_ms(&self) -> u64 {
        u64::try_from(self.started.elapsed().as_millis()).unwrap_or(u64::MAX)
    }
}

/// An RGB picture as full-range Y′CbCr 4:2:0 planes (BT.601, the reader's
/// and the phones'), the chroma of each 2 × 2 block averaged.
pub fn planes(rgb: &image::RgbImage, y: &mut Vec<u8>, u: &mut Vec<u8>, v: &mut Vec<u8>) {
    let (w, h) = (rgb.width() as usize, rgb.height() as usize);
    let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
    let raw = rgb.as_raw();
    y.resize(w * h, 0);
    u.resize(cw * ch, 0);
    v.resize(cw * ch, 0);
    // Fixed point, 16 fractional bits.
    for (out, px) in y.iter_mut().zip(raw.as_chunks::<3>().0) {
        let (r, g, b) = (i32::from(px[0]), i32::from(px[1]), i32::from(px[2]));
        let luma = (19_595 * r + 38_470 * g + 7_471 * b + 32_768) >> 16;
        *out = u8::try_from(luma.clamp(0, 255)).unwrap_or(0);
    }
    for cy in 0..ch {
        for cx in 0..cw {
            let (mut r, mut g, mut b, mut n) = (0i32, 0i32, 0i32, 0i32);
            for (dx, dy) in [(0, 0), (1, 0), (0, 1), (1, 1)] {
                let (x, yy) = (cx * 2 + dx, cy * 2 + dy);
                if x < w && yy < h {
                    let at = (yy * w + x) * 3;
                    r += i32::from(raw[at]);
                    g += i32::from(raw[at + 1]);
                    b += i32::from(raw[at + 2]);
                    n += 1;
                }
            }
            let (r, g, b) = (r / n, g / n, b / n);
            let cb = 128 + ((-11_059 * r - 21_709 * g + 32_768 * b + 32_768) >> 16);
            let cr = 128 + ((32_768 * r - 27_439 * g - 5_329 * b + 32_768) >> 16);
            u[cy * cw + cx] = u8::try_from(cb.clamp(0, 255)).unwrap_or(128);
            v[cy * cw + cx] = u8::try_from(cr.clamp(0, 255)).unwrap_or(128);
        }
    }
}

/// 4:2:0 planes as the RGBA picture shown (the developer feed's preview).
fn rgba_of(w: usize, h: usize, y: &[u8], u: &[u8], v: &[u8]) -> Option<RgbaImage> {
    let cw = w.div_ceil(2);
    let mut out = vec![0u8; w * h * 4];
    for row in 0..h {
        for col in 0..w {
            let l = i32::from(*y.get(row * w + col)?);
            let c = (row / 2) * cw + col / 2;
            let cb = i32::from(*u.get(c)?) - 128;
            let cr = i32::from(*v.get(c)?) - 128;
            let r = l + ((91_881 * cr) >> 16);
            let g = l - ((22_554 * cb + 46_802 * cr) >> 16);
            let b = l + ((116_130 * cb) >> 16);
            let at = (row * w + col) * 4;
            for (i, value) in [r, g, b].into_iter().enumerate() {
                out[at + i] = u8::try_from(value.clamp(0, 255)).unwrap_or(0);
            }
            out[at + 3] = 255;
        }
    }
    RgbaImage::from_raw(u32::try_from(w).ok()?, u32::try_from(h).ok()?, out)
}

fn frame_ref<'a>(w: usize, h: usize, y: &'a [u8], u: &'a [u8], v: &'a [u8]) -> FrameRef<'a> {
    let cw = w.div_ceil(2);
    let plane = |data: &'a [u8], row_stride: usize| PlaneRef {
        data,
        row_stride,
        pixel_stride: 1,
    };
    FrameRef {
        width: w,
        height: h,
        y: plane(y, w),
        u: plane(u, cw),
        v: plane(v, cw),
    }
}

#[cfg(target_os = "macos")]
fn spawn_camera(shared: &Arc<Mutex<Shared>>, stop: &Arc<AtomicBool>) {
    let shared = Arc::clone(shared);
    let stop = Arc::clone(stop);
    std::thread::spawn(move || {
        let mut reader = Reader::new();
        let failed = Arc::clone(&shared);
        camera::capture_frames(
            &stop,
            |failure| {
                if let Ok(mut shared) = failed.lock() {
                    shared.failure = Some(failure);
                }
            },
            |rgb| {
                let time = reader.elapsed_ms();
                let (w, h) = (rgb.width() as usize, rgb.height() as usize);
                let (mut y, mut u, mut v) = (
                    std::mem::take(&mut reader.y),
                    std::mem::take(&mut reader.u),
                    std::mem::take(&mut reader.v),
                );
                planes(&rgb, &mut y, &mut u, &mut v);
                reader.read(&frame_ref(w, h, &y, &u, &v), time, &shared);
                (reader.y, reader.u, reader.v) = (y, u, v);
                // Shown as a mirror, as a laptop's own camera is.
                let mut shown = image::DynamicImage::ImageRgb8(rgb).to_rgba8();
                image::imageops::flip_horizontal_in_place(&mut shown);
                if let Ok(mut shared) = shared.lock() {
                    shared.frame = Some(shown);
                }
            },
        );
    });
}

/// No capture backend on this desktop: born failed (AirKeys is not offered
/// here; this is only reached by a developer build's feed going away).
#[cfg(not(target_os = "macos"))]
fn spawn_camera(shared: &Arc<Mutex<Shared>>, _stop: &Arc<AtomicBool>) {
    if let Ok(mut shared) = shared.lock() {
        shared.failure = Some(CameraFailure::Absent);
    }
}

/// A 4:2:0 video's frames (`YUV4MPEG2 W… H… … C420jpeg`): its size and each
/// frame's bytes (Y, then Cb, then Cr). `None` for anything else.
#[must_use]
pub fn y4m_frames(video: &[u8]) -> Option<(usize, usize, Vec<&[u8]>)> {
    let end = video.iter().position(|&b| b == b'\n')?;
    let header = std::str::from_utf8(&video[..end]).ok()?;
    if !header.starts_with("YUV4MPEG2 ") {
        return None;
    }
    let field = |c: char| -> Option<usize> {
        header
            .split(' ')
            .find_map(|t| t.strip_prefix(c).and_then(|v| v.parse().ok()))
    };
    let (w, h) = (field('W')?, field('H')?);
    let size = w * h + 2 * w.div_ceil(2) * h.div_ceil(2);
    let mut frames = Vec::new();
    let mut at = end + 1;
    while let Some(nl) = video.get(at..)?.iter().position(|&b| b == b'\n') {
        at += nl + 1;
        let Some(frame) = video.get(at..at + size) else {
            break;
        };
        frames.push(frame);
        at += size;
    }
    (!frames.is_empty()).then_some((w, h, frames))
}

/// The developer build's stand-in camera: the file, played in a loop at 30
/// frames a second into the reader (its clock the video's own, so a slow
/// machine reads every frame as a camera would deliver it).
fn spawn_feed(path: PathBuf, shared: &Arc<Mutex<Shared>>, stop: &Arc<AtomicBool>) {
    let shared = Arc::clone(shared);
    let stop = Arc::clone(stop);
    std::thread::spawn(move || {
        let fail = |failure: CameraFailure| {
            if let Ok(mut shared) = shared.lock() {
                shared.failure = Some(failure);
            }
        };
        let Ok(video) = std::fs::read(&path) else {
            fail(CameraFailure::Absent);
            return;
        };
        match video.trim_ascii() {
            b"denied" => return fail(CameraFailure::Denied),
            b"absent" => return fail(CameraFailure::Absent),
            b"unavailable" => return fail(CameraFailure::Unavailable),
            _ => {}
        }
        let Some((w, h, frames)) = y4m_frames(&video) else {
            fail(CameraFailure::Unavailable);
            return;
        };
        let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
        let mut reader = Reader::new();
        let mut time = 0u64;
        let started = Instant::now();
        'play: loop {
            for frame in &frames {
                if stop.load(Ordering::SeqCst) {
                    break 'play;
                }
                let (y, rest) = frame.split_at(w * h);
                let (u, v) = rest.split_at(cw * ch);
                time += 33;
                reader.read(&frame_ref(w, h, y, u, v), time, &shared);
                if let Some(picture) = rgba_of(w, h, y, u, v)
                    && let Ok(mut shared) = shared.lock()
                {
                    shared.frame = Some(picture);
                }
                // No faster than a camera: a frame every 33 ms of the wall
                // clock at most.
                let due = std::time::Duration::from_millis(time);
                if let Some(wait) = due.checked_sub(started.elapsed()) {
                    std::thread::sleep(wait);
                }
            }
        }
    });
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]
mod tests {
    use super::*;

    /// Grey stays grey (Cb = Cr = 128), white is 255, black 0: the full
    /// range the reader expects, the phones' conversion.
    #[test]
    fn rgb_becomes_full_range_planes() {
        let mut rgb = image::RgbImage::new(4, 2);
        for (x, _, p) in rgb.enumerate_pixels_mut() {
            *p = match x {
                0 | 1 => image::Rgb([255, 255, 255]),
                _ => image::Rgb([0, 0, 0]),
            };
        }
        let (mut y, mut u, mut v) = (Vec::new(), Vec::new(), Vec::new());
        planes(&rgb, &mut y, &mut u, &mut v);
        assert_eq!(y, vec![255, 255, 0, 0, 255, 255, 0, 0]);
        assert_eq!(u, vec![128, 128]);
        assert_eq!(v, vec![128, 128]);
        let back = rgba_of(4, 2, &y, &u, &v).unwrap();
        assert_eq!(back.get_pixel(0, 0).0, [255, 255, 255, 255]);
        assert_eq!(back.get_pixel(3, 1).0, [0, 0, 0, 255]);
    }

    /// A pure red reads as BT.601's full-range red.
    #[test]
    fn red_has_its_chroma() {
        let rgb = image::RgbImage::from_pixel(2, 2, image::Rgb([255, 0, 0]));
        let (mut y, mut u, mut v) = (Vec::new(), Vec::new(), Vec::new());
        planes(&rgb, &mut y, &mut u, &mut v);
        assert_eq!(y[0], 76);
        assert!((i32::from(u[0]) - 85).abs() <= 1, "Cb {}", u[0]);
        assert_eq!(v[0], 255);
    }

    #[test]
    fn a_video_is_read_frame_by_frame_and_anything_else_is_not() {
        let mut video = b"YUV4MPEG2 W4 H2 F30:1 Ip A1:1 C420jpeg\n".to_vec();
        for n in 0..3u8 {
            video.extend_from_slice(b"FRAME\n");
            video.extend(std::iter::repeat_n(n, 4 * 2 + 2 * 2));
        }
        let (w, h, frames) = y4m_frames(&video).unwrap();
        assert_eq!((w, h, frames.len()), (4, 2, 3));
        assert!(frames[2].iter().all(|&b| b == 2));
        assert!(y4m_frames(b"denied").is_none());
        assert!(y4m_frames(b"YUV4MPEG2 W4 H2\n").is_none(), "no frame");
    }

    /// The core's own code, drawn as a camera would see it and fed through
    /// these planes, reads back as the file: the conversion is the reader's.
    #[test]
    fn a_code_filmed_through_these_planes_reads_back() {
        let bytes = br#"{"airkeys":1,"type":"accounts"}"#;
        let mut code = vela_core::lumen::Code::reference(
            "airkeys-accounts.json",
            bytes,
            vela_core::lumen::Speed::Slow,
            7,
        );
        let area = vela_core::lumen::CodeArea {
            width: 1080,
            height: 1800,
            scale: 2.75,
            mm_per_px: 25.4 / 400.0,
            refresh_hz: 60.0,
        };
        let shared = Mutex::new(Shared::default());
        let mut reader = Reader::new();
        let (mut y, mut u, mut v) = (Vec::new(), Vec::new(), Vec::new());
        let mut time = 0;
        for _ in 0..240 {
            let frame = code.frame(area).unwrap();
            let picture = filmed(&frame, 1280, 720);
            planes(&picture, &mut y, &mut u, &mut v);
            time += 33;
            reader.read(&frame_ref(1280, 720, &y, &u, &v), time, &shared);
            if !shared.lock().unwrap().files.is_empty() {
                break;
            }
        }
        let file = shared.lock().unwrap().files.pop_front();
        assert_eq!(file.as_deref(), Some(&bytes[..]));
    }

    /// A code frame scaled into a `w × h` picture on a dark surround, as the
    /// web's harness films one (`airkeys.onchain.ts` `video`).
    fn filmed(frame: &vela_core::lumen::CodeFrame, w: u32, h: u32) -> image::RgbImage {
        let (fw, fh) = (f64::from(frame.width), f64::from(frame.height));
        let k = (f64::from(w) * 0.9 / fw).min(f64::from(h) * 0.85 / fh);
        let (sw, sh) = ((fw * k) as u32, (fh * k) as u32);
        let (ox, oy) = ((w - sw) / 2, (h - sh) / 2);
        image::RgbImage::from_fn(w, h, |x, y| {
            if x < ox || y < oy || x >= ox + sw || y >= oy + sh {
                return image::Rgb([20, 22, 26]);
            }
            let (cx, cy) = (
                (f64::from(x - ox) / k) as u32,
                (f64::from(y - oy) / k) as u32,
            );
            let at = ((cy * frame.width + cx) * 4) as usize;
            image::Rgb([frame.rgba[at], frame.rgba[at + 1], frame.rgba[at + 2]])
        })
    }
}
