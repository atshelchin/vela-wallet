//! The core's side of `rust/scripts/airkeys-crosscheck.mjs` (spec 110 I4):
//! the request a wallet shows an AirKeys phone, the judging of what it films,
//! and the code — through `vela_core::airkeys` and `vela_core::lumen`, the
//! code every shell runs.
//!
//! ```text
//! airkeys_crosscheck ask <random hex> <account json> <chain id> <safe> <safe tx json>
//!     prints `json::ask`'s answer
//! airkeys_crosscheck judge <pending json file> <file>
//!     prints `json::judge`'s answer for the file's bytes
//! airkeys_crosscheck accounts <file>
//!     prints `json::read_accounts`'s answer
//! airkeys_crosscheck code <pending json file> <width> <height> <scale> <mm_per_px> <frames> <out>
//!     <out>: one JSON line, then each frame's RGBA (one pixel a cell)
//! airkeys_crosscheck code-file <file> <name> <width> <height> <scale> <mm_per_px> <frames> <out>
//!     the same for any file, at the reference density (a stand-in phone's code)
//! airkeys_crosscheck read-y4m <video.y4m>
//!     reads the video (4:2:0, planar) with the wallet's reader; prints the
//!     first file as `{"name", "hex", "frames"}`, or `null`
//! ```

use std::fs;
use std::io::Write as _;

use vela_core::airkeys::{self, json, Pending};
use vela_core::lumen::{CameraAbilities, Code, CodeArea, FrameRef, PlaneRef, Speed};

fn fail(what: &str) -> ! {
    eprintln!("airkeys_crosscheck: bad {what}");
    std::process::exit(2)
}

fn arg<T: std::str::FromStr>(args: &[String], i: usize) -> T {
    args.get(i)
        .and_then(|a| a.parse().ok())
        .unwrap_or_else(|| fail(&format!("argument {i}")))
}

fn read(path: &str) -> Vec<u8> {
    fs::read(path).unwrap_or_else(|_| fail(path))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn unhex(s: &str) -> Vec<u8> {
    (0..s.len() / 2)
        .map(|i| u8::from_str_radix(&s[2 * i..2 * i + 2], 16).unwrap_or_else(|_| fail("hex")))
        .collect()
}

fn frames(mut code: Code, args: &[String], at: usize) {
    let area = CodeArea {
        width: arg(args, at),
        height: arg(args, at + 1),
        scale: arg(args, at + 2),
        mm_per_px: arg(args, at + 3),
        refresh_hz: 60.0,
    };
    let count: usize = arg(args, at + 4);
    let out = &args[at + 5];
    let mut file = fs::File::create(out).unwrap_or_else(|_| fail("out"));
    let first = code.frame(area).unwrap_or_else(|| fail("area"));
    let (_, _, x, y) = code.transfer().unwrap_or_else(|| fail("transfer"));
    let head = serde_json::json!({
        "width": first.width, "height": first.height, "cellPx": first.cell_px,
        "fps": first.fps, "gridX": x, "gridY": y, "frames": count,
    });
    writeln!(file, "{head}").unwrap_or_else(|_| fail("write"));
    file.write_all(&first.rgba)
        .unwrap_or_else(|_| fail("write"));
    for _ in 1..count {
        let f = code.frame(area).unwrap_or_else(|| fail("frame"));
        file.write_all(&f.rgba).unwrap_or_else(|_| fail("write"));
    }
}

fn read_y4m(path: &str) {
    let video = read(path);
    let line_end = video
        .iter()
        .position(|&b| b == b'\n')
        .unwrap_or_else(|| fail("y4m"));
    let header = String::from_utf8_lossy(&video[..line_end]).to_string();
    let field = |c: char| -> usize {
        header
            .split(' ')
            .find_map(|t| t.strip_prefix(c).and_then(|v| v.parse().ok()))
            .unwrap_or_else(|| fail("y4m header"))
    };
    let (w, h) = (field('W'), field('H'));
    let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
    let size = w * h + 2 * cw * ch;
    let mut rx = airkeys::receiver(CameraAbilities::default());
    let mut n = 0u64;
    // the video once, then again: a camera keeps filming a code that loops
    for _pass in 0..3 {
        let mut pos = line_end + 1;
        while pos < video.len() {
            let Some(nl) = video[pos..].iter().position(|&b| b == b'\n') else {
                break;
            };
            pos += nl + 1;
            if pos + size > video.len() {
                break;
            }
            let frame = &video[pos..pos + size];
            pos += size;
            let f = FrameRef {
                width: w,
                height: h,
                y: PlaneRef {
                    data: &frame[..w * h],
                    row_stride: w,
                    pixel_stride: 1,
                },
                u: PlaneRef {
                    data: &frame[w * h..w * h + cw * ch],
                    row_stride: cw,
                    pixel_stride: 1,
                },
                v: PlaneRef {
                    data: &frame[w * h + cw * ch..],
                    row_stride: cw,
                    pixel_stride: 1,
                },
            };
            n += 1;
            if let Some(file) = rx.read(&f, 0, n * 33, (0, 0)).file {
                println!(
                    "{}",
                    serde_json::json!({ "name": file.name, "hex": hex(&file.bytes), "frames": n })
                );
                return;
            }
        }
    }
    println!("null");
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("ask") => println!(
            "{}",
            json::ask(
                &unhex(&args[2]),
                &args[3],
                arg(&args, 4),
                &args[5],
                &args[6]
            )
        ),
        Some("judge") => println!(
            "{}",
            json::judge(&String::from_utf8_lossy(&read(&args[2])), &read(&args[3]))
        ),
        Some("accounts") => println!("{}", json::read_accounts(&read(&args[2]))),
        Some("code") => {
            let pending: Pending =
                serde_json::from_slice(&read(&args[2])).unwrap_or_else(|_| fail("pending"));
            frames(airkeys::code(&pending, Speed::Fast, 0x5eed), &args, 3);
        }
        Some("code-file") => {
            let bytes = read(&args[2]);
            frames(
                Code::reference(&args[3], &bytes, Speed::Fast, 0x0b0e),
                &args,
                4,
            );
        }
        Some("read-y4m") => read_y4m(&args[2]),
        _ => fail("mode (ask | judge | accounts | code | code-file | read-y4m)"),
    }
}
