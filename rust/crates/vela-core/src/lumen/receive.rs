//! Reading a file from camera frames, as a shell drives it: one [`Reception`]
//! per time the camera is open, each frame handed to [`Reception::read`] as it
//! comes, the camera set after each as [`Reception::control`] says.
//!
//! A reception reads one file after another: a file is handed out once, when
//! it completes, and the reception goes on filming — the next transfer (a new
//! transfer id) is read as the first was. So a channel that drops a file it
//! does not want (SignThis: anything but its answer) just keeps going; the same
//! code shown on and on is not handed out twice.
//!
//! AirKeys' runtime `Reception` without its QR reader and its outline, the
//! camera's steering ([`super::camera`]) and the reader ([`super::reading`])
//! unchanged.

use super::camera::{CameraAbilities, CameraControl, Steer};
use super::picture::FrameRef;
use super::reading::{LumenReader, ScanReport, Tip};

/// A file read whole.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Received {
    /// The name the sender gave it (not a path).
    pub name: String,
    pub bytes: Vec<u8>,
}

/// What one frame gave, for the screen that films.
#[derive(Clone, Debug, PartialEq)]
pub struct Reading {
    /// This frame located a code.
    pub located: bool,
    /// Where: its four corners in the frame's pixels, in order around it.
    pub corners: Option<[[f32; 2]; 4]>,
    /// Fountain symbols of the transfer being read, received and needed (0
    /// and 0 before a transfer's descriptor, and once it is complete).
    pub received: u32,
    pub needed: u32,
    /// The transfer being read is over the size limit: it is not read (the
    /// receiver refuses it from its descriptor, before it is complete).
    pub refused: bool,
    /// What the screen should tell the person when a code is seen but reads
    /// badly.
    pub tip: Option<Tip>,
    /// A file this frame completed, handed out once.
    pub file: Option<Received>,
}

/// One time the camera is open: the reader, the camera's steering and what
/// the last frame said.
pub struct Reception {
    reader: Box<LumenReader>,
    steer: Steer,
    abilities: CameraAbilities,
    y: Vec<u8>,
    cbcr: Vec<u8>,
    /// The last frame's size and the exposure the camera reported for it.
    last: (u32, u32, u64, u32),
    last_time: u64,
}

impl Reception {
    /// A reception that refuses any file over `max_bytes` (payload or file)
    /// from its descriptor, for a camera that can do `abilities`.
    #[must_use]
    pub fn new(max_bytes: u64, abilities: CameraAbilities) -> Self {
        Self {
            reader: Box::new(LumenReader::new(max_bytes)),
            steer: Steer::new(&abilities),
            abilities,
            y: Vec::new(),
            cbcr: Vec::new(),
            last: (0, 0, 0, 0),
            last_time: 0,
        }
    }

    /// What the camera can do, once it is open (and again when that changes:
    /// a held exposure refused).
    pub fn set_abilities(&mut self, abilities: CameraAbilities) {
        self.abilities = abilities;
    }

    /// One camera frame: `rotation` degrees clockwise turn it upright as the
    /// preview shows it, `time_ms` is when it was captured (a clock that only
    /// goes forward), `exposure` the exposure (ns) and sensitivity the camera
    /// reports for it (0, 0 when it does not say). A frame whose planes do
    /// not hold what its size and strides name is ignored.
    pub fn read(
        &mut self,
        frame: &FrameRef<'_>,
        rotation: u32,
        time_ms: u64,
        exposure: (u64, u32),
    ) -> Reading {
        if !frame.is_valid() {
            return self.idle();
        }
        self.last = (
            frame.width as u32,
            frame.height as u32,
            exposure.0,
            exposure.1,
        );
        self.last_time = time_ms;
        let read = self.reader.read(
            frame,
            rotation,
            time_ms,
            self.abilities.fps,
            &mut self.y,
            &mut self.cbcr,
        );
        self.steer.frame(
            &self.abilities,
            frame,
            exposure,
            time_ms,
            read.sighting,
            self.reader.sender_fps(),
        );
        let mut reading = self.idle();
        reading.located = read.corners.is_some();
        reading.corners = read.corners;
        reading.file = read.file.map(|(name, bytes)| Received { name, bytes });
        reading
    }

    /// What is known without a new frame.
    fn idle(&self) -> Reading {
        let (received, needed) = if self.reader.complete() {
            (0, 0)
        } else {
            self.reader.progress()
        };
        Reading {
            located: false,
            corners: None,
            received,
            needed,
            refused: self.reader.refused(),
            tip: self.reader.tip(),
            file: None,
        }
    }

    /// What the camera should do now: exposure, frame rate, focus. Ask after
    /// each frame; apply what changed.
    #[must_use]
    pub fn control(&self) -> CameraControl {
        self.steer
            .control(&self.abilities, self.last.0, self.last.1)
    }

    /// What happened to the exposure and the focus since last asked, one line
    /// each, for a debug log.
    pub fn take_events(&mut self) -> Vec<String> {
        self.steer.take_events()
    }

    /// Numbers about the last second of reading, for a debug log (nothing of
    /// what is read).
    #[must_use]
    pub fn report(&self) -> ScanReport {
        let mut report = self.reader.report(self.last_time);
        report.exposure_ns = self.last.2;
        report.iso = self.last.3;
        report.exposure_held = self.steer.holding();
        if let Some((exposure, iso)) = self.steer.requested() {
            report.exposure_req_ns = exposure;
            report.iso_req = iso;
        }
        report
    }
}
