//! Reading a Lumen Code transfer from camera frames: which part of each frame the scanner reads,
//! at which scale, which of its codewords, and what the reads add up to. AirKeys'
//! `core/app/src/reading.rs`, ported (a finished file keeps its name). A port of the Lumen
//! Code app's receiving loop (`engine/recv.rs`), so a phone reads as that app does:
//!
//! - **Region and scale.** Once the code is located, only the region around it is read (its
//!   box and a sixth more each way), scaled to about [`TARGET_CELL`] pixels a cell when its
//!   cells are larger: a whole frame of a large camera (nine megapixels) is never scanned
//!   while the code is in view. A scan that misses keeps the region a moment, widened, before
//!   the whole frame is searched again.
//! - **Searching** reads the whole frame scaled to about 1100 pixels on its short
//!   side, every third search half as large again: a finder is found at three pixels a cell.
//!   A camera of 1280 × 960 or less is searched at its own size, as before.
//! - **Tracking.** The corners of the last scan go with the next, and the finders are looked
//!   for near them first.
//! - **Frames already read.** A capture of a frame that is complete costs a header read; one
//!   of a frame read whole twice, only the codewords still missing. A screen changes frames
//!   from top to bottom over some milliseconds, so a capture can carry a new header over cells
//!   that still show the frame before: what a codeword's place gives is compared with what it
//!   gave last, and the same packet again is not booked to the new frame.
//!
//! It also keeps what the scan screen's tip and the debug report need: the cell size in the
//! picture, the share of codewords decoded, the sender's frame rate as observed.

use super::camera::Sighting;
use super::picture::{prepare, Crop, FrameRef};
use lumen::scan::{FrameKey, Hint, Scanner, SkipMap, YuvImage};
use lumen::transfer::{Finish, Limits, Receiver, State};
use std::collections::{HashMap, HashSet, VecDeque};

/// Camera pixels a cell the region is scaled down to. Also what the phone needs: at about six
/// pixels most codewords of a laptop's code decode on a Redmi K40 (its camera's colour is
/// weak: in Chrome it read half at seven pixels and next to nothing at five and a half).
pub const TARGET_CELL: f64 = 6.0;
/// Under this many pixels a cell, with codewords failing, the scan screen says what to do.
pub const TIP_CELL: f64 = 6.0;
/// The short side of a search, in pixels.
const SEARCH_SIDE: f64 = 1100.0;
/// Captures of a frame read whole before its decoded codewords are skipped.
const WHOLE_SCANS: u32 = 2;
/// A frame key names a frame this long after it was first seen (its 8-bit seq comes round).
const FRAME_KEY_MS: u64 = 1000;
/// A region outlives the last scan that located the code this long.
const ROI_HOLD_MS: u64 = 700;
/// The corners of a scan guide the next for this long.
const HINT_MS: u64 = 250;
/// What the tip and the report look back over.
const WINDOW_MS: u64 = 1500;
/// The message is arriving while it has gained a symbol this recently.
const ARRIVING_MS: u64 = 2500;

/// What the scan screen should say about a code it sees but reads badly.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Tip {
    /// The cells are too small in the picture: move closer (the code does not fill the picture),
    /// turn the phone (a wide code in a tall picture, or the reverse), or both.
    Cells { closer: bool, turn: bool },
    /// The cells are large enough but too few of the code's frames arrive whole (the camera
    /// misses them, or catches them blended): a slower speed brings more. `fast`: Fast is enough
    /// (the code plays at Ultra, 30 a second); otherwise Slow.
    Slower { fast: bool },
}

/// What one frame gave.
pub(crate) struct Read {
    /// Where the code is: corners in order around it, in the frame's pixels.
    pub corners: Option<[[f32; 2]; 4]>,
    /// The complete file: its name (from the sender: not a path) and its bytes.
    pub file: Option<(String, Vec<u8>)>,
    /// The code as the camera should know it.
    pub sighting: Option<Sighting>,
}

/// Numbers about the last second of reading, for a debug log; nothing of what is read.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct ScanReport {
    pub frame_width: u32,
    pub frame_height: u32,
    /// Frames a second reaching the core, and frames the camera made that never reached it
    /// (gaps in its timestamps), in the last second.
    pub camera_fps: f32,
    pub dropped: u32,
    /// Scans in the last second, and how many located the code.
    pub scans: u32,
    pub located: u32,
    /// The grid the last header named (0: none read).
    pub grid_x: u32,
    pub grid_y: u32,
    /// Camera pixels a cell, the mean of the scans that located the code.
    pub cell_px: f32,
    /// The sender's frame rate, from the frame numbers seen, and the share of its frames seen.
    pub sender_fps: f32,
    pub captured: f32,
    /// Codewords decoded, of those in the frames first seen in the last second.
    pub codewords_ok: u32,
    pub codewords_total: u32,
    /// Time a scan took (preparing the image included), mean and longest, in milliseconds.
    pub scan_ms_mean: f32,
    pub scan_ms_max: f32,
    /// The image the last scan read: its size and its scale from the frame.
    pub scanned_width: u32,
    pub scanned_height: u32,
    pub scanned_scale: f32,
    pub received: u32,
    pub needed: u32,
    /// The exposure the camera reports, whether it is held by hand, and what was asked for
    /// while it is (0 otherwise).
    pub exposure_ns: u64,
    pub iso: u32,
    pub exposure_held: bool,
    pub exposure_req_ns: u64,
    pub iso_req: u32,
    /// The tip the scan screen shows, if any.
    pub tip: String,
}

struct FrameEntry {
    first: u64,
    ok: HashSet<usize>,
    seq: u32,
    total: usize,
    scans: u32,
}

/// One scan, for the statistics.
struct Rec {
    t: u64,
    located: bool,
    cell: f64,
    ms: f64,
    /// Codewords decoded, of those the scan tried (none when the frame was already complete).
    decoded: usize,
    tried: usize,
}

/// The code where a scan last located it.
struct Seen {
    corners: [[f64; 2]; 4],
    cell: f64,
    at: u64,
    size: (usize, usize),
}

#[derive(Default)]
struct TipState {
    shown: Option<Tip>,
    /// The tip the cells call for, and since when.
    wanted: Option<(Tip, u64)>,
    /// Since when none is called for.
    clear_since: Option<u64>,
}

pub(crate) struct LumenReader {
    scanner: Box<Scanner>,
    receiver: Box<Receiver>,
    progress: (u32, u32),
    /// When the receiver last gained a symbol.
    gained_at: Option<u64>,
    roi: Option<(Crop, (usize, usize))>,
    seen: Option<Seen>,
    frames: HashMap<FrameKey, FrameEntry>,
    /// Per codeword place: the packet it last gave that was news (fingerprint).
    last_news: Vec<u64>,
    searches: u32,
    recs: VecDeque<Rec>,
    grid: (u32, u32),
    times: VecDeque<u64>,
    missing: VecDeque<(u64, u32)>,
    sender_fps: f32,
    /// The share of the sender's frames seen (by their numbers), over the same seconds.
    captured: f32,
    scanned: (usize, usize, f64),
    size: (usize, usize),
    tip: TipState,
}

/// A short name for a packet's bytes (FNV-1a), to tell a repeat from news.
fn fingerprint(bytes: &[u8]) -> u64 {
    let mut h = 0xcbf2_9ce4_8422_2325u64;
    for &b in bytes {
        h = (h ^ b as u64).wrapping_mul(0x0000_0100_0000_01b3);
    }
    h
}

fn bounds(c: &[[f64; 2]; 4]) -> [f64; 4] {
    let (mut x0, mut y0, mut x1, mut y1) = (f64::MAX, f64::MAX, f64::MIN, f64::MIN);
    for &[x, y] in c {
        x0 = x0.min(x);
        y0 = y0.min(y);
        x1 = x1.max(x);
        y1 = y1.max(y);
    }
    [x0, y0, x1, y1]
}

impl LumenReader {
    pub(crate) fn new(max_size: u64) -> LumenReader {
        LumenReader {
            scanner: Box::new(Scanner::new()),
            receiver: Box::new(Receiver::with_limits(Limits {
                max_size,
                ..Limits::default()
            })),
            progress: (0, 0),
            gained_at: None,
            roi: None,
            seen: None,
            frames: HashMap::new(),
            last_news: Vec::new(),
            searches: 0,
            recs: VecDeque::new(),
            grid: (0, 0),
            times: VecDeque::new(),
            missing: VecDeque::new(),
            sender_fps: 0.0,
            captured: 0.0,
            scanned: (0, 0, 1.0),
            size: (0, 0),
            tip: TipState::default(),
        }
    }

    /// Fountain symbols received and needed for the transfer being read (0, 0 before any).
    pub(crate) fn progress(&self) -> (u32, u32) {
        self.progress
    }

    /// The transfer being read is complete: what it gave was handed on already.
    pub(crate) fn complete(&self) -> bool {
        self.receiver.progress().is_some_and(|p| p.done)
    }

    /// The transfer being read was refused from its descriptor: over the size limit.
    pub(crate) fn refused(&self) -> bool {
        self.receiver
            .progress()
            .is_some_and(|p| p.state == State::Refused)
    }

    /// The sender's frame rate as observed (0 until known).
    pub(crate) fn sender_fps(&self) -> f32 {
        self.sender_fps
    }

    /// The part of a `fw` × `fh` frame to read at `now`, and its scale.
    fn crop(&mut self, fw: usize, fh: usize, now: u64) -> Crop {
        if let Some((crop, size)) = self.roi {
            let fresh = self
                .seen
                .as_ref()
                .is_some_and(|s| now.saturating_sub(s.at) < ROI_HOLD_MS);
            if size == (fw, fh) && fresh {
                return crop;
            }
            self.roi = None;
        }
        let k = (SEARCH_SIDE / fw.min(fh) as f64).min(1.0);
        self.searches += 1;
        Crop::full(
            fw,
            fh,
            if self.searches % 3 == 0 {
                (k * 1.5).min(1.0)
            } else {
                k
            },
        )
    }

    /// The region around a located code, at about [`TARGET_CELL`] pixels a cell.
    fn region(corners: &[[f64; 2]; 4], cell: f64, (fw, fh): (usize, usize)) -> Option<Crop> {
        let [x0, y0, x1, y1] = bounds(corners);
        let (mx, my) = ((x1 - x0) * 0.18 + 24.0, (y1 - y0) * 0.18 + 24.0);
        let cx0 = (x0 - mx).floor().max(0.0) as usize;
        let cy0 = (y0 - my).floor().max(0.0) as usize;
        let cx1 = ((x1 + mx).ceil().max(0.0) as usize).min(fw);
        let cy1 = ((y1 + my).ceil().max(0.0) as usize).min(fh);
        if cx1 <= cx0 + 64 || cy1 <= cy0 + 64 {
            return None;
        }
        let k = (TARGET_CELL / cell.max(0.1)).clamp(0.35, 1.0);
        // close to 1: no resampling (a row copy, and a sharper image)
        let k = if k > 0.9 { 1.0 } else { k };
        Some(Crop {
            x: cx0,
            y: cy0,
            w: cx1 - cx0,
            h: cy1 - cy0,
            k,
        })
    }

    /// Codewords not to read again: those of frames that are complete, and of frames already
    /// read whole [`WHOLE_SCANS`] times.
    fn skip_map(&mut self, now: u64) -> SkipMap {
        self.frames
            .retain(|_, e| now.saturating_sub(e.first) <= 4000);
        self.frames
            .iter()
            .filter(|(_, e)| {
                now.saturating_sub(e.first) <= FRAME_KEY_MS
                    && (e.scans >= WHOLE_SCANS || (e.total > 0 && e.ok.len() >= e.total))
            })
            .map(|(k, e)| (*k, e.ok.iter().copied().collect()))
            .collect()
    }

    /// Counts a frame reaching the core, and the frames missing before it.
    fn count(&mut self, now: u64, fps: u32) {
        if let Some(&last) = self.times.back() {
            let period = 1000.0 / fps.max(1) as f64;
            let gap = now.saturating_sub(last) as f64;
            if gap > 1.5 * period {
                self.missing
                    .push_back((now, ((gap / period).round() as u32).saturating_sub(1)));
            }
        }
        self.times.push_back(now);
        while self
            .times
            .front()
            .is_some_and(|&t| now.saturating_sub(t) > 2000)
        {
            self.times.pop_front();
        }
        while self
            .missing
            .front()
            .is_some_and(|&(t, _)| now.saturating_sub(t) > 1000)
        {
            self.missing.pop_front();
        }
    }

    /// Reads one valid frame at `now` (the camera's clock, ms), turned `rotation` degrees from
    /// upright, from a camera running at `fps`. `y` and `cbcr` hold the image scanned.
    pub(crate) fn read(
        &mut self,
        f: &FrameRef,
        rotation: u32,
        now: u64,
        fps: u32,
        y: &mut Vec<u8>,
        cbcr: &mut Vec<u8>,
    ) -> Read {
        self.count(now, fps);
        let (fw, fh) = (f.width, f.height);
        self.size = (fw, fh);
        let took = stopwatch();
        let crop = self.crop(fw, fh, now);
        let size = prepare(f, &crop, y, cbcr);
        let (dw, dh) = size;
        let k = (dw as f64 / crop.w as f64 + dh as f64 / crop.h as f64) / 2.0;
        let hint = self
            .seen
            .as_ref()
            .filter(|s| now.saturating_sub(s.at) < HINT_MS && s.size == (fw, fh))
            .map(|s| Hint {
                corners: s.corners.map(|p| crop.in_image(size, p)),
                module: s.cell * k,
            });
        let skip = self.skip_map(now);
        let res = self.scanner.scan_yuv(
            &YuvImage {
                width: dw,
                height: dh,
                y,
                cbcr,
            },
            Some(&skip),
            hint,
        );
        let ms = took();
        self.scanned = (dw, dh, k);

        // what decoded, and of that what is news
        let mut news = Vec::new();
        let mut decoded = 0usize;
        if res.ok {
            for c in &res.codewords {
                if let (true, Some(b)) = (c.ok, &c.bytes) {
                    decoded += 1;
                    let print = fingerprint(b);
                    if self.last_news.get(c.index) != Some(&print) {
                        if self.last_news.len() <= c.index {
                            self.last_news.resize(c.index + 1, 0);
                        }
                        self.last_news[c.index] = print;
                        news.push(c.index);
                        self.receiver.push(b);
                    }
                }
            }
        }
        let located = res.stats.as_ref().filter(|_| res.ok).map(|st| {
            (
                st.corners.map(|p| crop.in_frame(size, p)),
                st.cell_px / k,
                st.cw_count,
            )
        });
        let mut rate = if res.skipped { 1.0 } else { 0.0 };
        if let Some(key) = res.frame_key {
            let total = located.as_ref().map_or(0, |l| l.2);
            if self
                .frames
                .get(&key)
                .is_some_and(|e| now.saturating_sub(e.first) > FRAME_KEY_MS)
            {
                self.frames.remove(&key); // the seq came round: a new frame
            }
            let e = self.frames.entry(key).or_insert_with(|| FrameEntry {
                first: now,
                ok: HashSet::new(),
                seq: key.seq,
                total,
                scans: 0,
            });
            e.scans += 1;
            e.ok.extend(&news);
            if e.total > 0 {
                rate = e.ok.len() as f64 / e.total as f64;
            }
        } else if let Some(l) = located.as_ref().filter(|l| l.2 > 0 && !res.skipped) {
            rate = decoded as f64 / l.2 as f64;
        }
        if let Some(h) = res.header {
            self.grid = (h.x, h.y);
        }
        match &located {
            Some((corners, cell, _)) => {
                self.seen = Some(Seen {
                    corners: *corners,
                    cell: *cell,
                    at: now,
                    size: (fw, fh),
                });
                self.roi = Self::region(corners, *cell, (fw, fh)).map(|c| (c, (fw, fh)));
            }
            None => {
                // missed: the same region a little wider, until it is stale
                if let Some((c, size)) = self.roi {
                    let (gx, gy) = (c.w / 10, c.h / 10);
                    let (x, y) = (c.x.saturating_sub(gx), c.y.saturating_sub(gy));
                    let w = (c.w + 2 * gx).min(size.0 - x);
                    let h = (c.h + 2 * gy).min(size.1 - y);
                    self.roi = Some((Crop { x, y, w, h, k: c.k }, size));
                }
            }
        }
        let tried = if res.ok && !res.skipped {
            res.stats.as_ref().map_or(0, |st| st.cw_total)
        } else {
            0
        };
        self.recs.push_back(Rec {
            t: now,
            located: located.is_some(),
            cell: located.as_ref().map_or(0.0, |l| l.1),
            ms,
            decoded,
            tried,
        });
        while self
            .recs
            .front()
            .is_some_and(|r| now.saturating_sub(r.t) > WINDOW_MS)
        {
            self.recs.pop_front();
        }
        if let Some((fps, captured)) = self.observed(now) {
            self.sender_fps = fps;
            self.captured = captured;
        }

        // what the reads add up to, kept for `progress`; the tip, for `tip`
        let _ = self.receiver.progress().and_then(|p| {
            let at = (p.received, p.needed.unwrap_or(0));
            (at != self.progress).then(|| {
                if at.0 > self.progress.0 {
                    self.gained_at = Some(now);
                }
                self.progress = at;
                at
            })
        });
        // A code reads well while its message arrives, whatever share of each capture decodes
        // (as the Lumen Code app judges it): a sender as fast as the camera has each of its
        // frames in one torn capture, a part of which is lost to the frame change. Only a code
        // that gives little and nothing new calls for the focus to run again.
        let arriving = self
            .gained_at
            .is_some_and(|t| now.saturating_sub(t) < ARRIVING_MS);
        let corners = located
            .as_ref()
            .map(|l| l.0.map(|[x, y]| [x as f32, y as f32]));
        let sighting = located.as_ref().map(|l| Sighting {
            bounds: bounds(&l.0),
            good: arriving || rate >= 0.5,
        });
        let _ = self.steer_tip(now, rotation);
        if let Some(Finish::File { name, bytes }) = self.receiver.try_finish() {
            return Read {
                corners,
                file: Some((name, bytes)),
                sighting,
            };
        }
        Read {
            corners,
            file: None,
            sighting,
        }
    }

    /// The sender's frame rate from the frame numbers first seen in the last three seconds
    /// (frames missed in between count by their numbers), and the share of its frames seen;
    /// `None` until they span half a second.
    fn observed(&self, now: u64) -> Option<(f32, f32)> {
        let mut recent: Vec<(u64, u32)> = self
            .frames
            .values()
            .filter(|e| now.saturating_sub(e.first) < 3000)
            .map(|e| (e.first, e.seq))
            .collect();
        recent.sort_unstable();
        let mut span = 0u32;
        for w in recent.windows(2) {
            let d = (w[1].1 + 256 - w[0].1) & 255;
            if d > 0 && d < 64 {
                span += d;
            }
        }
        let dt = match (recent.first(), recent.last()) {
            (Some(a), Some(b)) => (b.0 - a.0) as f64 / 1000.0,
            _ => 0.0,
        };
        (dt > 0.5 && span > 0).then(|| {
            (
                (span as f64 / dt) as f32,
                ((recent.len() - 1) as f32 / span as f32).min(1.0),
            )
        })
    }

    /// Codewords decoded of those in the frames first seen between `from` and `to` ms ago.
    fn coverage(&self, now: u64, from: u64, to: u64) -> (u32, u32) {
        self.frames
            .values()
            .filter(|e| (to..from).contains(&now.saturating_sub(e.first)) && e.total > 0)
            .fold((0, 0), |(ok, all), e| {
                (ok + e.ok.len() as u32, all + e.total as u32)
            })
    }

    /// Mean cell size of the scans that located the code since `since` ms ago, and how many.
    fn cell(&self, now: u64, since: u64) -> (f64, usize) {
        let (sum, n) = self
            .recs
            .iter()
            .filter(|r| r.located && now.saturating_sub(r.t) <= since)
            .fold((0.0, 0), |(s, n), r| (s + r.cell, n + 1));
        (if n > 0 { sum / n as f64 } else { 0.0 }, n)
    }

    /// The tip called for now, shown after a second of it and gone after a second and a half
    /// without it, so it does not flicker with single captures.
    fn steer_tip(&mut self, now: u64, rotation: u32) -> Option<Option<Tip>> {
        let want = self.wanted_tip(now, rotation);
        let st = &mut self.tip;
        let next = match want {
            Some(t) => {
                st.clear_since = None;
                let since = match st.wanted {
                    Some((w, at)) if w == t => at,
                    _ => {
                        st.wanted = Some((t, now));
                        now
                    }
                };
                if st.shown.is_some() || now.saturating_sub(since) >= 1000 {
                    Some(t)
                } else {
                    st.shown
                }
            }
            None => {
                st.wanted = None;
                let since = *st.clear_since.get_or_insert(now);
                if now.saturating_sub(since) >= 1500 {
                    None
                } else {
                    st.shown
                }
            }
        };
        (next != st.shown).then(|| {
            st.shown = next;
            next
        })
    }

    /// What a located code that reads badly calls for. Cells under [`TIP_CELL`] with most
    /// codewords failing: closer, or the phone turned (every speed has the same cells, so a
    /// slower one would not help). Cells large enough: a slower speed, when what arrives is less
    /// than it would bring. As the Lumen Code receiver advises a slower rate: the frames that
    /// arrive whole (the share seen × the share of their codewords decoded × the sender's rate)
    /// against nine tenths of the slower rate, all of whose frames a 30-frame camera catches.
    fn wanted_tip(&self, now: u64, rotation: u32) -> Option<Tip> {
        let scans = self.recs.len();
        let (cell, located) = self.cell(now, WINDOW_MS);
        if located < 3 || located * 2 < scans {
            return None;
        }
        // frames that have had their captures (not the one on screen now); when no header has
        // named its frame (blended captures), the scans' own counts
        let (ok, all) = self.coverage(now, WINDOW_MS, 150);
        let (decoded, tried) = self
            .recs
            .iter()
            .fold((0, 0), |(d, t), r| (d + r.decoded, t + r.tried));
        let share = if all > 0 {
            ok as f64 / all as f64
        } else if tried > 0 {
            decoded as f64 / tried as f64
        } else {
            0.0
        };
        if cell < TIP_CELL {
            if share >= 0.6 {
                return None;
            }
            let seen = self.seen.as_ref()?;
            let [x0, y0, x1, y1] = bounds(&seen.corners);
            let (fw, fh) = (seen.size.0 as f64, seen.size.1 as f64);
            // the code's shape and the picture's, upright
            let turned = rotation % 180 == 90;
            let (cw, ch) = if turned {
                (y1 - y0, x1 - x0)
            } else {
                (x1 - x0, y1 - y0)
            };
            let (pw, ph) = if turned { (fh, fw) } else { (fw, fh) };
            let closer = (cw / pw).max(ch / ph) <= 0.85;
            let turn = (cw > 1.2 * ch && ph > pw) || (ch > 1.2 * cw && pw > ph);
            return (closer || turn).then_some(Tip::Cells { closer, turn });
        }
        let sender = self.sender_fps as f64;
        if sender == 0.0 {
            // no frame number read: frames blended; nothing decoding says a slower speed
            return (tried > 0 && share < 0.1).then_some(Tip::Slower { fast: false });
        }
        if sender <= 14.0 || all == 0 {
            return None; // already Slow (12 a second at most)
        }
        // Ultra plays 30 (28.8 on a 144 Hz screen), Fast 20 (18), Slow 12
        let fast = sender > 24.0;
        let slower = if fast { 20.0 } else { 12.0 };
        let arriving = self.captured as f64 * share * sender;
        (arriving < 0.9 * slower).then_some(Tip::Slower { fast })
    }

    /// The tip shown now.
    pub(crate) fn tip(&self) -> Option<Tip> {
        self.tip.shown
    }

    pub(crate) fn report(&self, now: u64) -> ScanReport {
        let last = |t: u64| now.saturating_sub(t) <= 1000;
        let recent: Vec<&Rec> = self.recs.iter().filter(|r| last(r.t)).collect();
        let (cell, _) = self.cell(now, 1000);
        let (ok, all) = self.coverage(now, 1150, 150);
        let fps = match (self.times.iter().find(|&&t| last(t)), self.times.back()) {
            (Some(&a), Some(&b)) if b > a => {
                (self.times.iter().filter(|&&t| last(t)).count() - 1) as f32 * 1000.0
                    / (b - a) as f32
            }
            _ => 0.0,
        };
        let ms: Vec<f64> = recent.iter().map(|r| r.ms).collect();
        ScanReport {
            frame_width: self.size.0 as u32,
            frame_height: self.size.1 as u32,
            camera_fps: fps,
            dropped: self.missing.iter().map(|m| m.1).sum(),
            scans: recent.len() as u32,
            located: recent.iter().filter(|r| r.located).count() as u32,
            grid_x: self.grid.0,
            grid_y: self.grid.1,
            cell_px: cell as f32,
            sender_fps: self.sender_fps,
            captured: self.captured,
            codewords_ok: ok,
            codewords_total: all,
            scan_ms_mean: if ms.is_empty() {
                0.0
            } else {
                (ms.iter().sum::<f64>() / ms.len() as f64) as f32
            },
            scan_ms_max: ms.iter().fold(0.0f64, |a, &b| a.max(b)) as f32,
            scanned_width: self.scanned.0 as u32,
            scanned_height: self.scanned.1 as u32,
            scanned_scale: self.scanned.2 as f32,
            received: self.progress.0,
            needed: self.progress.1,
            ..ScanReport::default()
        }
    }
}

/// How long a scan took, in milliseconds, for the debug report only: the
/// platform's clock where std has one; on the web (wasm32, where
/// `std::time::Instant` panics) none, and the report says 0.
#[cfg(not(target_family = "wasm"))]
fn stopwatch() -> impl FnOnce() -> f64 {
    let t0 = std::time::Instant::now();
    move || t0.elapsed().as_secs_f64() * 1000.0
}

#[cfg(target_family = "wasm")]
fn stopwatch() -> impl FnOnce() -> f64 {
    || 0.0
}
