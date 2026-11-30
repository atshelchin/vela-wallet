//! A camera frame where it lies, and the one pass that turns the part of it to read into the
//! small Y′CbCr image the scanner reads. AirKeys' `core/app/src/picture.rs`, ported.
//!
//! A port of the Lumen Code app's `engine/image.rs` (its 4:2:0 path): the platform's planes are
//! read through their strides, and only the region around the code is written out,
//! box-filtered down to about six pixels a cell when the code is larger than that.

/// One plane of a camera frame, borrowed: sample (x, y) is `data[y · row_stride + x · pixel_stride]`.
#[derive(Clone, Copy, Debug)]
pub struct PlaneRef<'a> {
    pub data: &'a [u8],
    pub row_stride: usize,
    pub pixel_stride: usize,
}

/// A Y′CbCr 4:2:0 camera frame (full range), borrowed from the platform for one call.
#[derive(Clone, Copy, Debug)]
pub struct FrameRef<'a> {
    pub width: usize,
    pub height: usize,
    pub y: PlaneRef<'a>,
    pub u: PlaneRef<'a>,
    pub v: PlaneRef<'a>,
}

impl FrameRef<'_> {
    /// Whether the planes hold every sample their size and strides name. Sizes come from the
    /// platform: checked without overflow, so a strange frame cannot read out of bounds.
    #[must_use]
    pub fn is_valid(&self) -> bool {
        let (w, h) = (self.width, self.height);
        if w < 16 || h < 16 || self.y.row_stride < w || self.y.pixel_stride != 1 {
            return false;
        }
        let (cw, ch) = (w.div_ceil(2), h.div_ceil(2));
        let last = |p: &PlaneRef, pw: usize, ph: usize| {
            (ph - 1)
                .checked_mul(p.row_stride)
                .zip((pw - 1).checked_mul(p.pixel_stride.max(1)))
                .and_then(|(a, b)| a.checked_add(b))
                .is_some_and(|last| last < p.data.len())
        };
        last(&self.y, w, h) && last(&self.u, cw, ch) && last(&self.v, cw, ch)
    }
}

/// The part of a frame to read, in its pixels, and the scale it is read at (pixels out per
/// pixel in, at most 1).
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Crop {
    pub x: usize,
    pub y: usize,
    pub w: usize,
    pub h: usize,
    pub k: f64,
}

impl Crop {
    pub(crate) fn full(width: usize, height: usize, k: f64) -> Crop {
        Crop {
            x: 0,
            y: 0,
            w: width,
            h: height,
            k,
        }
    }

    /// The size of the image it gives.
    pub(crate) fn out_size(&self) -> (usize, usize) {
        (
            ((self.w as f64 * self.k).round() as usize).max(32),
            ((self.h as f64 * self.k).round() as usize).max(32),
        )
    }

    /// A point of the image it gives, in the frame's pixels.
    pub(crate) fn in_frame(&self, (dw, dh): (usize, usize), [x, y]: [f64; 2]) -> [f64; 2] {
        [
            x * self.w as f64 / dw as f64 + self.x as f64,
            y * self.h as f64 / dh as f64 + self.y as f64,
        ]
    }

    /// A point of the frame in the image it gives.
    pub(crate) fn in_image(&self, (dw, dh): (usize, usize), [x, y]: [f64; 2]) -> [f64; 2] {
        [
            (x - self.x as f64) * dw as f64 / self.w as f64,
            (y - self.y as f64) * dh as f64 / self.h as f64,
        ]
    }
}

/// Source span [a, b) of each destination index along one axis.
fn spans(origin: usize, len: usize, out: usize, limit: usize) -> Vec<(usize, usize)> {
    let step = len as f64 / out as f64;
    (0..out)
        .map(|i| {
            let a = origin + (i as f64 * step).floor() as usize;
            let b = (origin + ((i + 1) as f64 * step).floor() as usize)
                .max(a + 1)
                .min(limit);
            (a.min(limit - 1), b)
        })
        .collect()
}

/// 16.16 reciprocals of box sizes, so averaging needs no division per pixel.
fn recip(n: usize) -> u32 {
    (65536 + n as u32 / 2) / n.max(1) as u32
}

/// The crop of a valid frame as the scanner reads it: luma `dw × dh`, box-filtered when
/// scaled, and Cb, Cr interleaved at half that resolution, sampled at the centre of each 2×2
/// block. No colour conversion; the scanner converts colour only where it samples cells.
/// Returns the image's size; `y_out` and `cbcr_out` grow as needed and are written in full.
pub(crate) fn prepare(
    frame: &FrameRef,
    crop: &Crop,
    y_out: &mut Vec<u8>,
    cbcr_out: &mut Vec<u8>,
) -> (usize, usize) {
    let crop = Crop {
        x: crop.x.min(frame.width - 1),
        y: crop.y.min(frame.height - 1),
        w: crop.w.min(frame.width - crop.x.min(frame.width - 1)).max(1),
        h: crop
            .h
            .min(frame.height - crop.y.min(frame.height - 1))
            .max(1),
        k: crop.k.clamp(0.05, 1.0),
    };
    let (dw, dh) = crop.out_size();
    let (cw, ch) = (dw.div_ceil(2), dh.div_ceil(2));
    y_out.resize(dw * dh, 0);
    cbcr_out.resize(cw * ch * 2, 0);
    let xs = spans(crop.x, crop.w, dw, frame.width);
    let ys = spans(crop.y, crop.h, dh, frame.height);
    let p0 = frame.y;
    let x0 = xs[0].0;
    if dw == crop.w && dh == crop.h {
        // at its own resolution: a row copy
        for (oy, &(y, _)) in ys.iter().enumerate() {
            y_out[oy * dw..(oy + 1) * dw].copy_from_slice(&p0.data[y * p0.row_stride + x0..][..dw]);
        }
    } else {
        let wsrc = xs[dw - 1].1 - x0;
        let xoff: Vec<(usize, usize)> = xs.iter().map(|&(a, b)| (a - x0, b - a)).collect();
        let mut inv = [0u32; 65];
        for (n, v) in inv.iter_mut().enumerate() {
            *v = recip(n);
        }
        // the source rows of an output row summed (contiguous, vectorised), then each output
        // pixel adds its span of the sums
        let mut acc = vec![0u32; wsrc];
        for (oy, &(y0, y1)) in ys.iter().enumerate() {
            acc.iter_mut().for_each(|a| *a = 0);
            for y in y0..y1 {
                for (a, &l) in acc
                    .iter_mut()
                    .zip(&p0.data[y * p0.row_stride + x0..][..wsrc])
                {
                    *a += l as u32;
                }
            }
            let rows = y1 - y0;
            for (o, &(off, n)) in y_out[oy * dw..(oy + 1) * dw].iter_mut().zip(&xoff) {
                let sum: u32 = acc[off..off + n].iter().sum();
                let k = if n * rows < inv.len() {
                    inv[n * rows]
                } else {
                    recip(n * rows)
                };
                *o = ((sum * k) >> 16) as u8;
            }
        }
    }
    let (pu, pv) = (frame.u, frame.v);
    let (psu, psv) = (pu.pixel_stride.max(1), pv.pixel_stride.max(1));
    let centre = |sp: &[(usize, usize)], i: usize| {
        let (a, _) = sp[2 * i];
        let (_, b) = sp[(2 * i + 1).min(sp.len() - 1)];
        ((a + b - 1) / 2) >> 1
    };
    let cxs: Vec<usize> = (0..cw).map(|i| centre(&xs, i)).collect();
    for j in 0..ch {
        let cy = centre(&ys, j);
        let urow = &pu.data[cy * pu.row_stride..];
        let vrow = &pv.data[cy * pv.row_stride..];
        for (o, &cx) in cbcr_out[j * cw * 2..(j + 1) * cw * 2]
            .chunks_exact_mut(2)
            .zip(&cxs)
        {
            o[0] = urow[cx * psu];
            o[1] = vrow[cx * psv];
        }
    }
    (dw, dh)
}

/// The brightness the brightest of the code reaches: the 99th percentile of the luma in a
/// box of the frame (x0, y0, x1, y1), sampled on a grid of about 100 × 100 points.
pub(crate) fn bright(frame: &FrameRef, [x0, y0, x1, y1]: [usize; 4]) -> Option<u8> {
    let (x1, y1) = (x1.min(frame.width), y1.min(frame.height));
    if x1 < x0 + 16 || y1 < y0 + 16 {
        return None;
    }
    let mut hist = [0u32; 256];
    let step = ((x1 - x0).min(y1 - y0) / 96).max(4);
    let mut n = 0;
    for y in (y0..y1).step_by(step) {
        let row = &frame.y.data[y * frame.y.row_stride..];
        for x in (x0..x1).step_by(step) {
            hist[row[x] as usize] += 1;
            n += 1;
        }
    }
    let mut acc = 0;
    (0..=255u8).rev().find(|&v| {
        acc += hist[v as usize];
        acc * 100 >= n
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_crop_at_its_own_size_is_a_copy_and_scaled_is_a_box_average() {
        let (w, h) = (128usize, 96usize);
        let y: Vec<u8> = (0..w * h).map(|i| (i * 7 % 251) as u8).collect();
        let uv: Vec<u8> = (0..w * h / 2).map(|i| (i * 13 % 241) as u8).collect();
        let f = FrameRef {
            width: w,
            height: h,
            y: PlaneRef {
                data: &y,
                row_stride: w,
                pixel_stride: 1,
            },
            u: PlaneRef {
                data: &uv,
                row_stride: w,
                pixel_stride: 2,
            },
            v: PlaneRef {
                data: &uv[1..],
                row_stride: w,
                pixel_stride: 2,
            },
        };
        assert!(f.is_valid());
        let (mut a, mut c) = (Vec::new(), Vec::new());
        let crop = Crop {
            x: 2,
            y: 4,
            w: 40,
            h: 34,
            k: 1.0,
        };
        assert_eq!(prepare(&f, &crop, &mut a, &mut c), (40, 34));
        assert_eq!(a[0], y[4 * w + 2]);
        assert_eq!(a[33 * 40 + 39], y[37 * w + 41]);
        // chroma of the output's block (0, 0): source pixels (2..4, 4..6), their chroma (1, 2)
        assert_eq!((c[0], c[1]), (uv[2 * w + 2], uv[2 * w + 3]));
        // halved: each output pixel the mean of four
        let crop = Crop::full(w, h, 0.5);
        assert_eq!(prepare(&f, &crop, &mut a, &mut c), (64, 48));
        let mean = (y[0] as u32 + y[1] as u32 + y[w] as u32 + y[w + 1] as u32) as f64 / 4.0;
        assert!((a[0] as f64 - mean).abs() <= 1.0, "{} {mean}", a[0]);
        // the crop's points map back to the frame's
        let crop = Crop {
            x: 10,
            y: 6,
            w: 40,
            h: 30,
            k: 0.5,
        };
        let size = crop.out_size();
        let p = crop.in_frame(size, [16.0, 16.0]);
        assert_eq!(p, [10.0 + 16.0 * 40.0 / 32.0, 6.0 + 16.0 * 30.0 / 32.0]);
        assert_eq!(crop.in_image(size, p), [16.0, 16.0]);
    }

    #[test]
    fn a_frame_smaller_than_it_says_is_refused() {
        let y = vec![0u8; 100 * 100];
        let c = vec![0u8; 50 * 50];
        let ok = |y: &[u8], c: &[u8], ys: usize| {
            FrameRef {
                width: 100,
                height: 100,
                y: PlaneRef {
                    data: y,
                    row_stride: ys,
                    pixel_stride: 1,
                },
                u: PlaneRef {
                    data: c,
                    row_stride: 50,
                    pixel_stride: 1,
                },
                v: PlaneRef {
                    data: c,
                    row_stride: 50,
                    pixel_stride: 1,
                },
            }
            .is_valid()
        };
        assert!(ok(&y, &c, 100));
        assert!(!ok(&y[..9999], &c, 100));
        assert!(!ok(&y, &c[..2499], 100));
        assert!(!ok(&y, &c, 99), "a stride under the width");
        assert!(!ok(&y, &c, usize::MAX / 2), "a stride that overflows");
    }

    #[test]
    fn the_brightest_of_a_box() {
        let (w, h) = (400usize, 300usize);
        let mut y = vec![50u8; w * h];
        // a bright quarter in the box's top-left
        for yy in 0..75 {
            for xx in 0..100 {
                y[yy * w + xx] = 200;
            }
        }
        let c = vec![128u8; w * h / 2];
        let f = FrameRef {
            width: w,
            height: h,
            y: PlaneRef {
                data: &y,
                row_stride: w,
                pixel_stride: 1,
            },
            u: PlaneRef {
                data: &c,
                row_stride: w,
                pixel_stride: 2,
            },
            v: PlaneRef {
                data: &c[1..],
                row_stride: w,
                pixel_stride: 2,
            },
        };
        assert_eq!(bright(&f, [0, 0, 200, 150]), Some(200));
        assert_eq!(bright(&f, [200, 150, 400, 300]), Some(50));
        assert_eq!(bright(&f, [0, 0, 10, 10]), None, "too small to say");
    }
}
