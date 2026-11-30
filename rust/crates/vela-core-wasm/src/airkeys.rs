//! Spec 110 I4: an AirKeys phone, a multisig owner with no network, asked and
//! answered by Lumen Code — `vela_core::airkeys` JSON in and out, and
//! `vela_core::lumen`'s sender and receiver as two classes, for the web
//! wallet. The format is the core's: the page draws the frames
//! [`LumenSender`] hands it and gives [`LumenReceiver`] the camera's pixels
//! (B47). Every JSON answer is `{"ok": …}` or `{"error": …}`.

use vela_core::airkeys::{self, json, Pending};
use vela_core::lumen::{
    CameraAbilities, Code, CodeArea, FrameRef, PlaneRef, Reception, Speed, Tip,
};
use wasm_bindgen::prelude::*;

/// The request's file name, the limits, the wait and the kept accounts' key.
#[wasm_bindgen(js_name = airkeysConstants)]
#[must_use]
pub fn constants() -> String {
    json::constants()
}

/// The EVM accounts of a filmed `accounts` code (AirKeys §4), read strictly.
#[wasm_bindgen(js_name = airkeysReadAccounts)]
#[must_use]
pub fn read_accounts(bytes: &[u8]) -> String {
    json::read_accounts(bytes)
}

/// The `evm-sign` request for a SafeTx (`tx_json`, camelCase), asked of
/// `from_json` (`{index, address}`), with its id made of `random` (16 bytes).
#[wasm_bindgen(js_name = airkeysAsk)]
#[must_use]
pub fn ask(random: &[u8], from_json: &str, chain_id: f64, safe: &str, tx_json: &str) -> String {
    json::ask(random, from_json, chain_id as u64, safe, tx_json)
}

/// One filmed file judged against the pending request.
#[wasm_bindgen(js_name = airkeysJudge)]
#[must_use]
pub fn judge(pending_json: &str, bytes: &[u8]) -> String {
    json::judge(pending_json, bytes)
}

/// The eight digits of a 32-byte digest, or `undefined`.
#[wasm_bindgen(js_name = airkeysDigits)]
#[must_use]
pub fn digits(digest: &str) -> Option<String> {
    airkeys::digits(digest)
}

/// The kept accounts' record with `learned_json` added.
#[wasm_bindgen(js_name = airkeysKeep)]
#[must_use]
pub fn keep(stored: Option<String>, learned_json: &str) -> String {
    json::keep(stored.as_deref(), learned_json)
}

/// The account kept for `address`, as JSON, or `null`.
#[wasm_bindgen(js_name = airkeysKeptFor)]
#[must_use]
pub fn kept_for(stored: Option<String>, address: &str) -> String {
    json::kept_for(stored.as_deref(), address)
}

/// Every kept account, as a JSON list.
#[wasm_bindgen(js_name = airkeysKept)]
#[must_use]
pub fn kept(stored: Option<String>) -> String {
    json::kept(stored.as_deref())
}

fn speed(name: &str) -> Speed {
    match name {
        "slow" => Speed::Slow,
        "ultra" => Speed::Ultra,
        _ => Speed::Fast,
    }
}

/// One code frame: one pixel a cell, RGBA. Draw it `cellPx` times as large,
/// nearest, never smoothed, and the next `1 / fps` seconds later.
#[wasm_bindgen]
pub struct LumenFrame {
    pub width: u32,
    pub height: u32,
    #[wasm_bindgen(js_name = cellPx)]
    pub cell_px: u32,
    pub fps: f32,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl LumenFrame {
    /// `width × height × 4` bytes.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn rgba(&self) -> Vec<u8> {
        self.rgba.clone()
    }
}

/// A file shown as a code (`vela_core::lumen::Code`).
#[wasm_bindgen]
pub struct LumenSender(Code);

#[wasm_bindgen]
impl LumenSender {
    /// `bytes` as the file `name` at `speed` (`slow`, `fast`, `ultra`);
    /// `reference`: always the reference sender's low density. `seed`:
    /// random, new for each code.
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new(name: &str, bytes: &[u8], speed_name: &str, seed: u32, reference: bool) -> Self {
        let s = speed(speed_name);
        Self(if reference {
            Code::reference(name, bytes, s, seed)
        } else {
            Code::new(name, bytes, s, seed)
        })
    }

    /// The next frame for an area `width × height` device pixels, `scale`
    /// device pixels a CSS pixel, `mm_per_px` millimetres a device pixel (0
    /// unknown), on a screen refreshing `refresh_hz` times a second.
    pub fn frame(
        &mut self,
        width: u32,
        height: u32,
        scale: f32,
        mm_per_px: f32,
        refresh_hz: f32,
    ) -> Option<LumenFrame> {
        let f = self.0.frame(CodeArea {
            width,
            height,
            scale,
            mm_per_px,
            refresh_hz,
        })?;
        Some(LumenFrame {
            width: f.width,
            height: f.height,
            cell_px: f.cell_px,
            fps: f.fps,
            rgba: f.rgba,
        })
    }

    /// A new speed: the frame rate changes, the transfer goes on.
    #[wasm_bindgen(js_name = setSpeed)]
    pub fn set_speed(&mut self, speed_name: &str) {
        self.0.set_speed(speed(speed_name));
    }
}

/// The request of a pending AirKeys ask as its code (`airkeys::code`), or an
/// error for a pending record that does not read.
#[wasm_bindgen(js_name = airkeysSender)]
pub fn sender(pending_json: &str, speed_name: &str, seed: u32) -> Result<LumenSender, JsError> {
    let pending: Pending =
        serde_json::from_str(pending_json).map_err(|_| JsError::new("not a pending request"))?;
    Ok(LumenSender(airkeys::code(
        &pending,
        speed(speed_name),
        seed,
    )))
}

/// One time the camera is open, reading files from its pictures.
#[wasm_bindgen]
pub struct LumenReceiver {
    reception: Reception,
    y: Vec<u8>,
    cbcr: Vec<u8>,
    file: Option<(String, Vec<u8>)>,
}

#[wasm_bindgen]
impl LumenReceiver {
    /// A reader that refuses a file over `max_bytes` from its descriptor.
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new(max_bytes: f64) -> Self {
        Self {
            reception: Reception::new(max_bytes as u64, CameraAbilities::default()),
            y: Vec::new(),
            cbcr: Vec::new(),
            file: None,
        }
    }

    /// One picture, `width × height` RGBA pixels (a canvas's `ImageData`),
    /// taken at `time_ms` (a clock that only goes forward). Answers JSON:
    /// `{located, corners, received, needed, refused, tip, file}` — `file`
    /// the name of a file this picture completed ([`Self::take_file`] gives
    /// its bytes), or `null`.
    #[wasm_bindgen(js_name = readRgba)]
    pub fn read_rgba(&mut self, rgba: &[u8], width: u32, height: u32, time_ms: f64) -> String {
        let (w, h) = (width as usize, height as usize);
        if w < 16 || h < 16 || rgba.len() < w * h * 4 {
            return r#"{"located":false,"corners":null,"received":0,"needed":0,"refused":false,"tip":null,"file":null}"#.to_owned();
        }
        let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
        self.y.resize(w * h, 0);
        self.cbcr.resize(cw * ch * 2, 128);
        // Full-range BT.601, as a camera hands it over: Y′ for every pixel,
        // Cb and Cr for each 2 × 2 block (its top-left pixel).
        for (i, px) in rgba[..w * h * 4].chunks_exact(4).enumerate() {
            let (r, g, b) = (i32::from(px[0]), i32::from(px[1]), i32::from(px[2]));
            self.y[i] = ((77 * r + 150 * g + 29 * b + 128) >> 8) as u8;
            let (x, y) = (i % w, i / w);
            if x % 2 == 0 && y % 2 == 0 {
                let c = (y / 2 * cw + x / 2) * 2;
                self.cbcr[c] =
                    (128 + ((-43 * r - 85 * g + 128 * b + 128) >> 8)).clamp(0, 255) as u8;
                self.cbcr[c + 1] =
                    (128 + ((128 * r - 107 * g - 21 * b + 128) >> 8)).clamp(0, 255) as u8;
            }
        }
        let frame = FrameRef {
            width: w,
            height: h,
            y: PlaneRef {
                data: &self.y,
                row_stride: w,
                pixel_stride: 1,
            },
            u: PlaneRef {
                data: &self.cbcr,
                row_stride: cw * 2,
                pixel_stride: 2,
            },
            v: PlaneRef {
                data: self.cbcr.get(1..).unwrap_or_default(),
                row_stride: cw * 2,
                pixel_stride: 2,
            },
        };
        let reading = self
            .reception
            .read(&frame, 0, time_ms.max(0.0) as u64, (0, 0));
        let file = reading.file.map(|f| {
            let name = f.name.clone();
            self.file = Some((f.name, f.bytes));
            name
        });
        serde_json::json!({
            "located": reading.located,
            "corners": reading.corners,
            "received": reading.received,
            "needed": reading.needed,
            "refused": reading.refused,
            "tip": reading.tip.map(|t| match t {
                Tip::Cells { closer, turn } => serde_json::json!({ "kind": "cells", "closer": closer, "turn": turn }),
                Tip::Slower { fast } => serde_json::json!({ "kind": "slower", "fast": fast }),
            }),
            "file": file,
        })
        .to_string()
    }

    /// The bytes of the file the last picture completed, once.
    #[wasm_bindgen(js_name = takeFile)]
    pub fn take_file(&mut self) -> Option<Vec<u8>> {
        self.file.take().map(|(_, bytes)| bytes)
    }
}

/// The camera's reader for an AirKeys code: refuses a transfer over
/// `airkeys::MAX_FILMED`.
#[wasm_bindgen(js_name = airkeysReceiver)]
#[must_use]
pub fn receiver() -> LumenReceiver {
    LumenReceiver::new(airkeys::MAX_FILMED as f64)
}
