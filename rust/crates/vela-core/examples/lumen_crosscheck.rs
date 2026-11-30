//! The core's side of `rust/scripts/lumen-crosscheck.mjs` (spec 110 S3): make
//! a code as a phone shows it, and read camera frames as a phone films them —
//! through `vela_core::lumen`, the code the phones' library runs.
//!
//! ```text
//! lumen_crosscheck make <file> <name> <width> <height> <scale> <mm_per_px> <refresh_hz> <seed> <frames> <out>
//!     <out>          one JSON line, then each frame's RGBA (one pixel a cell)
//!     <out>.payload  what the code carries (the file, or its DEFLATE stream)
//! lumen_crosscheck read <frames> <max_bytes>
//!     <frames>: per frame, little-endian u32 width, height, rotation, u64 time_ms,
//!     then the Y, Cb and Cr planes (I420); prints one JSON line
//! ```

use std::fs;
use std::io::Write as _;
use std::time::Instant;

use vela_core::lumen::{CameraAbilities, Code, CodeArea, FrameRef, PlaneRef, Reception, Speed};

fn arg<T: std::str::FromStr>(args: &[String], i: usize) -> T {
    args.get(i)
        .and_then(|a| a.parse().ok())
        .unwrap_or_else(|| fail(&format!("argument {i}")))
}

fn fail(what: &str) -> ! {
    eprintln!("lumen_crosscheck: bad {what}");
    std::process::exit(2)
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn make(args: &[String]) {
    let file = fs::read(&args[2]).unwrap_or_else(|_| fail("file"));
    let area = CodeArea {
        width: arg(args, 4),
        height: arg(args, 5),
        scale: arg(args, 6),
        mm_per_px: arg(args, 7),
        refresh_hz: arg(args, 8),
    };
    let seed: u32 = arg(args, 9);
    let frames: usize = arg(args, 10);
    let out = &args[11];
    let mut code = Code::new(&args[3], &file, Speed::Slow, seed);
    let mut body = Vec::new();
    let mut first = None;
    for _ in 0..frames {
        let frame = code.frame(area).unwrap_or_else(|| fail("area: no code"));
        first.get_or_insert((frame.width, frame.height, frame.cell_px, frame.fps));
        body.extend_from_slice(&frame.rgba);
    }
    let (width, height, cell_px, fps) = first.unwrap_or_else(|| fail("frames"));
    let (tid, seq, x, y) = code.transfer().unwrap_or_else(|| fail("transfer"));
    let (payload, deflated) = code.payload();
    fs::write(format!("{out}.payload"), payload).unwrap_or_else(|_| fail("out"));
    let head = format!(
        "{{\"width\":{width},\"height\":{height},\"cellPx\":{cell_px},\"fps\":{fps},\"frames\":{frames},\"tid\":{tid},\"firstSeq\":{seq},\"x\":{x},\"y\":{y},\"deflated\":{deflated},\"payloadLength\":{}}}\n",
        payload.len()
    );
    let mut f = fs::File::create(out).unwrap_or_else(|_| fail("out"));
    f.write_all(head.as_bytes())
        .and_then(|()| f.write_all(&body))
        .unwrap_or_else(|_| fail("write"));
}

fn read(args: &[String]) {
    let data = fs::read(&args[2]).unwrap_or_else(|_| fail("frames"));
    let max: u64 = arg(args, 3);
    let mut rx = Reception::new(max, CameraAbilities::default());
    let mut at = 0usize;
    let mut n = 0usize;
    let mut times = Vec::new();
    let mut located = 0usize;
    let mut refused = false;
    let mut found: Option<(String, Vec<u8>, usize)> = None;
    let u32at = |p: usize| u32::from_le_bytes([data[p], data[p + 1], data[p + 2], data[p + 3]]);
    while at + 20 <= data.len() {
        let (w, h, rotation) = (u32at(at) as usize, u32at(at + 4) as usize, u32at(at + 8));
        let time = u64::from(u32at(at + 12)) | (u64::from(u32at(at + 16)) << 32);
        at += 20;
        let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
        let (ys, cs) = (w * h, cw * ch);
        if at + ys + 2 * cs > data.len() {
            fail("frame size");
        }
        let f = FrameRef {
            width: w,
            height: h,
            y: PlaneRef {
                data: &data[at..at + ys],
                row_stride: w,
                pixel_stride: 1,
            },
            u: PlaneRef {
                data: &data[at + ys..at + ys + cs],
                row_stride: cw,
                pixel_stride: 1,
            },
            v: PlaneRef {
                data: &data[at + ys + cs..at + ys + 2 * cs],
                row_stride: cw,
                pixel_stride: 1,
            },
        };
        at += ys + 2 * cs;
        n += 1;
        let t0 = Instant::now();
        let reading = rx.read(&f, rotation, time, (0, 0));
        times.push(t0.elapsed().as_secs_f64() * 1000.0);
        located += usize::from(reading.located);
        refused |= reading.refused;
        if let Some(file) = reading.file {
            found = Some((file.name, file.bytes, n));
            break;
        }
    }
    let mean = times.iter().sum::<f64>() / times.len().max(1) as f64;
    let max_ms = times.iter().copied().fold(0.0, f64::max);
    match found {
        Some((name, bytes, frame)) => println!(
            "{{\"name\":\"{name}\",\"bytes\":\"{}\",\"frame\":{frame},\"frames\":{n},\"located\":{located},\"msMean\":{mean:.2},\"msMax\":{max_ms:.2},\"refused\":{refused}}}",
            hex(&bytes)
        ),
        None => println!(
            "{{\"name\":null,\"frames\":{n},\"located\":{located},\"msMean\":{mean:.2},\"msMax\":{max_ms:.2},\"refused\":{refused}}}"
        ),
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("make") if args.len() == 12 => make(&args),
        Some("read") if args.len() == 4 => read(&args),
        _ => fail("command (make | read)"),
    }
}
