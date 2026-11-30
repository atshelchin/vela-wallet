//! Spec 110 S3: the core's Lumen Code held against SignThis's
//! (`tests/vectors/lumen/frames.json`, written and checked against SignThis's
//! own `src/lumen` by `rust/scripts/lumen-crosscheck.mjs`):
//!
//! - **SignThis's answers**: the frames SignThis's `Sender` makes for two
//!   answers (a stored one and one deflated by zlib), at the grid the page
//!   plans on a laptop, are made again here, cell for cell (by the SHA-256 of
//!   their cells), and read back by the core's `Reception` from a camera's
//!   picture of them as I420 planes;
//! - **the core's request**: the frames `lumen::Code` makes for a request on
//!   a phone are the ones the cross-check found identical to SignThis's.
//!
//! And the camera channel end to end through the core: a request's file shown
//! by the code, filmed, judged by `signthis::camera::read_answer_file` as not
//! the answer.

#![cfg(feature = "lumen")]
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use lumen::frame::{Descriptor, FLAG_DEFLATE};
use lumen::transfer::{Prepared, Sender};
use lumen::Renderer;
use serde_json::Value;
use sha2::{Digest, Sha256};
use vela_core::lumen::plan::{ECC, MODE, QUIET};
use vela_core::lumen::{CameraAbilities, Code, CodeArea, FrameRef, PlaneRef, Reception, Speed};
use vela_core::primitives::from_hex;
use vela_core::signthis::camera::{self, Discard, Filmed};

const VECTORS: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/tests/vectors/lumen/frames.json"
);

fn vectors() -> Value {
    serde_json::from_str(&std::fs::read_to_string(VECTORS).unwrap()).unwrap()
}

fn sha(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn hex_field(case: &Value, key: &str) -> Vec<u8> {
    from_hex(case[key].as_str().unwrap()).unwrap()
}

/// A camera's I420 picture of `pixels` (`w` × `h`, RGBA), each pixel `k`
/// camera pixels, with a black level and a little contrast lost.
fn filmed(
    pixels: &[u32],
    w: usize,
    h: usize,
    k: usize,
) -> (usize, usize, Vec<u8>, Vec<u8>, Vec<u8>) {
    let (fw, fh) = (w * k, h * k);
    let (cw, ch) = (fw.div_ceil(2), fh.div_ceil(2));
    let (mut y, mut u, mut v) = (
        vec![0u8; fw * fh],
        vec![128u8; cw * ch],
        vec![128u8; cw * ch],
    );
    for py in 0..fh {
        for px in 0..fw {
            let p = pixels[(py / k) * w + px / k].to_le_bytes();
            let [r, g, b] = [0, 1, 2].map(|i| 16.0 + 0.88 * f64::from(p[i]));
            y[py * fw + px] = (0.299 * r + 0.587 * g + 0.114 * b).round() as u8;
            if py % 2 == 0 && px % 2 == 0 {
                let c = py / 2 * cw + px / 2;
                u[c] = (128.0 - 0.168_736 * r - 0.331_264 * g + 0.5 * b)
                    .round()
                    .clamp(0.0, 255.0) as u8;
                v[c] = (128.0 + 0.5 * r - 0.418_688 * g - 0.081_312 * b)
                    .round()
                    .clamp(0.0, 255.0) as u8;
            }
        }
    }
    (fw, fh, y, u, v)
}

fn read(
    rx: &mut Reception,
    pixels: &[u32],
    w: usize,
    h: usize,
    k: usize,
    t: u64,
) -> Option<(String, Vec<u8>)> {
    let (fw, fh, y, u, v) = filmed(pixels, w, h, k);
    let cw = fw.div_ceil(2);
    let f = FrameRef {
        width: fw,
        height: fh,
        y: PlaneRef {
            data: &y,
            row_stride: fw,
            pixel_stride: 1,
        },
        u: PlaneRef {
            data: &u,
            row_stride: cw,
            pixel_stride: 1,
        },
        v: PlaneRef {
            data: &v,
            row_stride: cw,
            pixel_stride: 1,
        },
    };
    rx.read(&f, 90, t, (0, 0))
        .file
        .map(|file| (file.name, file.bytes))
}

#[test]
fn signthis_answers_are_made_again_cell_for_cell_and_read_back() {
    let all = vectors();
    let cases = all["signthisAnswers"].as_array().unwrap();
    assert_eq!(cases.len(), 2);
    for case in cases {
        let label = case["label"].as_str().unwrap();
        let name = case["name"].as_str().unwrap();
        let file = hex_field(case, "fileHex");
        let deflated = case["deflatedHex"].as_str().map(|h| from_hex(h).unwrap());
        let payload = deflated.clone().unwrap_or_else(|| file.clone());
        let prepared = Prepared {
            payload: payload.clone(),
            descriptor: Descriptor {
                flags: if deflated.is_some() { FLAG_DEFLATE } else { 0 },
                payload_length: payload.len() as u32,
                file_size: file.len() as u32,
                crc: lumen::util::crc32(&file),
                name: name.to_owned(),
                records: Vec::new(),
            },
        };
        let (x, y) = (
            case["x"].as_u64().unwrap() as usize,
            case["y"].as_u64().unwrap() as usize,
        );
        let mut sender = Sender::new(
            &prepared,
            MODE,
            ECC,
            x,
            y,
            case["tid"].as_u64().unwrap() as u16,
            case["firstSeq"].as_u64().unwrap() as u32,
        )
        .unwrap();
        let renderer = Renderer::new(&sender.layout, MODE, 1, QUIET);
        let mut rx = Reception::new(camera::MAX_FILE_BYTES as u64, CameraAbilities::default());
        let mut got = None;
        for (i, want) in case["cellsSha256"].as_array().unwrap().iter().enumerate() {
            let frame = sender.next_frame();
            assert_eq!(
                sha(&frame.cells),
                want.as_str().unwrap(),
                "{label}: frame {i}"
            );
            let mut pixels = vec![renderer.ink; renderer.width * renderer.height];
            renderer.cell_pixels(&frame.cells, &mut pixels);
            if got.is_none() {
                got = read(
                    &mut rx,
                    &pixels,
                    renderer.width,
                    renderer.height,
                    4,
                    i as u64 * 50,
                );
            }
        }
        assert_eq!(got, Some((name.to_owned(), file.clone())), "{label}");
        // and the camera channel's rule takes it as an answer
        match camera::read_answer_file(name, &file) {
            Filmed::Answer(_) | Filmed::Dropped(Discard::Unreadable) => {}
            other => panic!("{label}: {other:?}"),
        }
    }
}

#[test]
fn the_cores_request_code_is_the_one_signthis_makes() {
    let all = vectors();
    let case = &all["coreRequest"];
    let area = &case["area"];
    let mut code = Code::new(
        case["name"].as_str().unwrap(),
        &hex_field(case, "fileHex"),
        Speed::Slow,
        case["seed"].as_u64().unwrap() as u32,
    );
    let area = CodeArea {
        width: area["width"].as_u64().unwrap() as u32,
        height: area["height"].as_u64().unwrap() as u32,
        scale: area["scale"].as_f64().unwrap() as f32,
        mm_per_px: area["mmPerPx"].as_f64().unwrap() as f32,
        refresh_hz: area["refreshHz"].as_f64().unwrap() as f32,
    };
    for (i, want) in case["rgbaSha256"].as_array().unwrap().iter().enumerate() {
        let frame = code.frame(area).unwrap();
        assert_eq!(sha(&frame.rgba), want.as_str().unwrap(), "frame {i}");
        assert_eq!(frame.cell_px as u64, case["cellPx"].as_u64().unwrap());
        assert!((f64::from(frame.fps) - case["fps"].as_f64().unwrap()).abs() < 1e-3);
    }
    let (tid, seq, x, y) = code.transfer().unwrap();
    assert_eq!(
        (u64::from(tid), u64::from(seq), x as u64, y as u64),
        (
            case["tid"].as_u64().unwrap(),
            case["firstSeq"].as_u64().unwrap(),
            case["x"].as_u64().unwrap(),
            case["y"].as_u64().unwrap()
        )
    );
    assert_eq!(code.payload().1, case["deflated"].as_bool().unwrap());
}

/// The phone's own request, filmed back (as a phone that films its own
/// screen in a mirror would): it is a file, but not the answer — dropped, and
/// the reception goes on.
#[test]
fn a_filmed_request_is_not_an_answer() {
    let request = br#"{"v":1,"id":"0x81818181818181818181818181818181","method":"get"}"#;
    let mut code = Code::new(camera::REQUEST_FILE, request, Speed::Slow, 3);
    let area = CodeArea {
        width: 1080,
        height: 1700,
        scale: 2.625,
        mm_per_px: 25.4 / 420.0,
        refresh_hz: 60.0,
    };
    let mut rx = Reception::new(camera::MAX_FILE_BYTES as u64, CameraAbilities::default());
    let mut got = None;
    for n in 0..12u64 {
        let frame = code.frame(area).unwrap();
        let pixels: Vec<u32> = frame
            .rgba
            .chunks_exact(4)
            .map(|p| u32::from_le_bytes([p[0], p[1], p[2], p[3]]))
            .collect();
        got = read(
            &mut rx,
            &pixels,
            frame.width as usize,
            frame.height as usize,
            3,
            n * 83,
        );
        if got.is_some() {
            break;
        }
    }
    let (name, bytes) = got.unwrap();
    assert_eq!(name, camera::REQUEST_FILE);
    assert_eq!(
        camera::read_answer_file(&name, &bytes),
        Filmed::Dropped(Discard::NotTheAnswer)
    );
}
