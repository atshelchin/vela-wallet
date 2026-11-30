//! A stand-in AirKeys phone for spec 110 I4's checks: AirKeys' own phone app
//! core (`airkeys::AirkeysCore`, `core/app` of an AirKeys checkout, as a
//! library, read only) without a phone. Built by
//! `rust/scripts/airkeys-crosscheck.mjs` into `rust/target/airkeys-crosscheck`
//! (never into the AirKeys checkout); its manifest is written there and
//! names the checkout by path.
//!
//! It is AirKeys' `core/app/examples/phone.rs` with one thing added: the
//! request is FILMED, by the phone app's own camera path (`AirkeysCore::scan`,
//! the reader its Android shell drives), from a video of the wallet's screen,
//! and a typed-data request (`evm-sign`, PROTOCOL §10) is signed as the phone
//! signs it — that example signs transfers only.
//!
//! ```text
//!   AIRKEYS_PHRASE="…" airkeys-phone accounts <out.y4m>          the accounts code, filmed
//!   AIRKEYS_PHRASE="…" airkeys-phone film <in.y4m> <out.y4m>     film a request, sign it, film the reply
//! ```
//!
//! Prints the code's JSON on stdout; for `film`, what the phone's review
//! shows (title, digits, fields) as one JSON line on stderr first. Test
//! phrases only.

use airkeys::ops::{Action, RadioState};
use airkeys::runtime::{AirkeysCore, CameraFrame, CodeArea, CodeFrame, Plane};
use airkeys::view::Screen;
use std::io::Write;
use std::sync::Arc;

const W: usize = 1280;
const H: usize = 720;
/// The code's area on a 1080×2400 phone of 400 dpi at 60 Hz (phone.rs').
const AREA: CodeArea =
    CodeArea { width: 1080, height: 1800, scale: 2.75, mm_per_px: 25.4 / 400.0, refresh_hz: 60.0 };

fn fail(what: &str) -> ! {
    eprintln!("airkeys-phone: {what}");
    std::process::exit(2)
}

fn open(phrase: String) -> Arc<AirkeysCore> {
    let core = AirkeysCore::new();
    let off = RadioState::Off;
    core.dispatch(Action::Radios { wifi: off, bluetooth: off, cellular: off, network: off });
    core.dispatch(Action::Begin);
    core.dispatch(Action::PhraseInput { text: phrase });
    core.dispatch(Action::PhraseDone);
    core.dispatch(Action::PassphraseInput {
        passphrase: std::env::var("AIRKEYS_PASSPHRASE").unwrap_or_default(),
    });
    let view = core.dispatch(Action::Open).view;
    if !matches!(view.screen, Screen::Home { .. }) {
        fail(&format!("the wallet did not open: {:?}", view.screen));
    }
    core
}

/// The frames of a 4:2:0 planar video (`C420jpeg`), as camera frames.
fn frames(path: &str) -> Vec<CameraFrame> {
    let video = std::fs::read(path).unwrap_or_else(|_| fail("no video"));
    let end = video.iter().position(|&b| b == b'\n').unwrap_or_else(|| fail("not y4m"));
    let header = String::from_utf8_lossy(&video[..end]).to_string();
    let field = |c: char| -> usize {
        header
            .split(' ')
            .find_map(|t| t.strip_prefix(c).and_then(|v| v.parse().ok()))
            .unwrap_or_else(|| fail("y4m header"))
    };
    let (w, h) = (field('W'), field('H'));
    let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
    let size = w * h + 2 * cw * ch;
    let mut out = Vec::new();
    let mut pos = end + 1;
    while let Some(nl) = video[pos.min(video.len())..].iter().position(|&b| b == b'\n') {
        pos += nl + 1;
        if pos + size > video.len() {
            break;
        }
        let f = &video[pos..pos + size];
        pos += size;
        let plane = |data: &[u8], stride: usize| Plane {
            data: data.to_vec(),
            row_stride: stride as u32,
            pixel_stride: 1,
        };
        out.push(CameraFrame {
            width: w as u32,
            height: h as u32,
            y: plane(&f[..w * h], w),
            u: plane(&f[w * h..w * h + cw * ch], cw),
            v: plane(&f[w * h + cw * ch..], cw),
            rotation: 0,
            time_ms: 0,
        });
    }
    out
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let Ok(phrase) = std::env::var("AIRKEYS_PHRASE") else {
        fail("AIRKEYS_PHRASE: a test phrase")
    };
    let core = open(phrase);
    let screen = match args.first().map(String::as_str) {
        Some("accounts") => {
            core.dispatch(Action::Connect);
            core.dispatch(Action::ShowAccounts).view.screen
        }
        Some("film") => {
            core.dispatch(Action::Scan);
            let shots = frames(&args[1]);
            let mut t = 0u64;
            'film: for _pass in 0..4 {
                for mut f in shots.iter().cloned() {
                    t += 33;
                    f.time_ms = t;
                    core.scan(f);
                    if !matches!(core.view().screen, Screen::Scan { .. }) {
                        break 'film;
                    }
                }
            }
            match core.view().screen {
                Screen::EvmSign { sign } => {
                    let fields: Vec<_> = sign
                        .fields
                        .iter()
                        .map(|f| serde_json::json!({ "label": f.label, "value": f.value, "danger": f.danger }))
                        .collect();
                    eprintln!(
                        "{}",
                        serde_json::json!({
                            "title": sign.title,
                            "digits": sign.digits,
                            "account": sign.account,
                            "from": sign.from_address,
                            "fields": fields,
                            "warnings": sign.warnings,
                        })
                    );
                    core.dispatch(Action::Sign).view.screen
                }
                Screen::Scan { .. } => fail("the phone read no request from the video"),
                other => fail(&format!("the phone shows no request to sign: {other:?}")),
            }
        }
        _ => fail("accounts <out.y4m> | film <in.y4m> <out.y4m>"),
    };
    let Screen::Code { json, .. } = screen else {
        fail(&format!("the phone shows no code: {screen:?}"))
    };
    println!("{json}");
    let out = args.last().unwrap_or_else(|| fail("out"));
    // the phone's screen filmed at 30 fps for 3 s while its code plays (phone.rs')
    let mut file = std::fs::File::create(out).unwrap_or_else(|_| fail("out"));
    writeln!(file, "YUV4MPEG2 W{W} H{H} F30:1 Ip A1:1 C420jpeg").unwrap_or_else(|_| fail("write"));
    let mut frame = core.code_frame(AREA).unwrap_or_else(|| fail("no code"));
    let (mut yuv, mut shown) = (film(&frame), 0);
    for capture in 0..90 {
        let due = (capture as f32 / 30.0 * frame.fps) as usize;
        while shown < due {
            frame = core.code_frame(AREA).unwrap_or_else(|| fail("no code"));
            yuv = film(&frame);
            shown += 1;
        }
        file.write_all(b"FRAME\n").unwrap_or_else(|_| fail("write"));
        file.write_all(&yuv).unwrap_or_else(|_| fail("write"));
    }
}

/// The code scaled up to fill most of a 1280×720 frame, on a dark surround, as Y′CbCr 4:2:0
/// (phone.rs').
fn film(c: &CodeFrame) -> Vec<u8> {
    let (cw, ch) = (c.width as usize, c.height as usize);
    let s = (H * 85 / 100) / ch.max(cw);
    let (ox, oy) = ((W - cw * s) / 2, (H - ch * s) / 2);
    let rgb = |x: usize, y: usize| -> [f32; 3] {
        if x >= ox && y >= oy && (x - ox) / s < cw && (y - oy) / s < ch {
            let i = ((y - oy) / s * cw + (x - ox) / s) * 4;
            [c.rgba[i] as f32, c.rgba[i + 1] as f32, c.rgba[i + 2] as f32]
        } else {
            [20.0, 22.0, 26.0]
        }
    };
    let mut out = vec![0u8; W * H * 3 / 2];
    for y in 0..H {
        for x in 0..W {
            let [r, g, b] = rgb(x, y);
            out[y * W + x] = (0.299 * r + 0.587 * g + 0.114 * b) as u8;
        }
    }
    let (u0, v0) = (W * H, W * H + W * H / 4);
    for y in 0..H / 2 {
        for x in 0..W / 2 {
            let [r, g, b] = rgb(x * 2, y * 2);
            out[u0 + y * W / 2 + x] = (128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b).clamp(0.0, 255.0) as u8;
            out[v0 + y * W / 2 + x] = (128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b).clamp(0.0, 255.0) as u8;
        }
    }
    out
}
