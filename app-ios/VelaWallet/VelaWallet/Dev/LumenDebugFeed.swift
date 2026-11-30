//
//  LumenDebugFeed.swift
//  VelaWallet
//
//  DEBUG ONLY. A simulator has no camera to point at a computer's screen and
//  no hands to press with, so spec 110's live proof drives the by-hand
//  screens from files a harness drops in the app's Documents (polled while
//  `VELA_SIGNTHIS_PROBE` is set, `SignThisProbe`):
//
//  - `harness-feed.txt` — `<file> [fps]`: plays `Documents/<file>` (per frame:
//    little-endian u32 width, height, rotation, u64 time; then the Y, Cb and
//    Cr planes, I420 — what Android's `LUMEN_FEED` and
//    `rust/scripts/lumen-crosscheck.mjs` read) into the filming screen on
//    screen, through the same `LumenReceiver` and the same judgement of each
//    file as the camera's frames (`LumenReceiver.read`, the copied form). It
//    moves a code on screen on to its filming screen first, as "Scan the
//    answer" does.
//  - `harness-press.txt` — one of `scanAnswer`, `showCodeAgain`, `useWeb`,
//    `usePaste`, `useComputer`, `cancel`, `copy`, `paste`, `settings`: the
//    very action that button runs (`copy` and `paste` write and read the pasteboard as
//    their presses do); or one of `AirKeysProbe`'s (spec 110 I4).
//  - `harness-clip.txt` — its text put on the pasteboard by the app itself
//    (so reading it raises no paste notice nobody here can answer);
//    `harness-dump.txt` — the pasteboard written to `clip-dump.txt`.
//
//  What happened is in `Documents/signthis-log.txt` (`SignThisDebug.log`).
//  A release build has none of this.
//

#if DEBUG

import CoreGraphics
import Foundation
import UIKit
import VelaCore

@MainActor
enum LumenDebugFeed {
    /// The filming screen on screen, set while it is up.
    static weak var target: SignThisFilm?
    /// The signer whose screens a press acts on. Set by the app.
    static weak var signer: SignThisSigner?
    /// The Settings tab, opened. Set by the app.
    static var openSettings: (() -> Void)?

    private static var polling: Task<Void, Never>?

    static func startPolling() {
        guard polling == nil,
              let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
        else { return }
        polling = Task { @MainActor in
            while !Task.isCancelled {
                for name in ["harness-clip.txt", "harness-dump.txt", "harness-press.txt", "harness-feed.txt"] {
                    let file = dir.appendingPathComponent(name)
                    guard let text = try? String(contentsOf: file, encoding: .utf8) else { continue }
                    try? FileManager.default.removeItem(at: file)
                    run(name, text, dir: dir)
                }
                try? await Task.sleep(nanoseconds: 250_000_000)
            }
        }
    }

    private static func run(_ name: String, _ text: String, dir: URL) {
        let word = text.trimmingCharacters(in: .whitespacesAndNewlines)
        switch name {
        case "harness-clip.txt":
            UIPasteboard.general.string = text
            SignThisDebug.log("harness: the pasteboard set (\(text.count) chars)")
        case "harness-dump.txt":
            let held = UIPasteboard.general.string ?? ""
            try? Data(held.utf8).write(to: dir.appendingPathComponent("clip-dump.txt"))
            SignThisDebug.log("harness: the pasteboard written out (\(held.count) chars)")
        case "harness-press.txt":
            press(word)
        default:
            let parts = word.split(separator: " ")
            guard let file = parts.first else { return }
            let fps = parts.count > 1 ? Int(parts[1]) ?? 15 : 15
            play(dir.appendingPathComponent(String(file)), fps: max(1, min(120, fps)))
        }
    }

    /// The action the button of that name runs, and nothing else.
    private static func press(_ word: String) {
        // Spec 110 I4: the AirKeys screens and the multisig steps around them.
        if AirKeysProbe.press(word) { return }
        if word == "settings" {
            SignThisDebug.log("harness: pressed settings")
            return openSettings?() ?? ()
        }
        guard let signer else { return SignThisDebug.log("harness: no signer for \(word)") }
        let actions = SignThisByHandActions.of(signer)
        SignThisDebug.log("harness: pressed \(word)")
        switch word {
        case "scanAnswer": actions.scanAnswer()
        case "showCodeAgain": actions.showCodeAgain()
        case "useWeb": actions.use(.web)
        case "usePaste": actions.use(.paste)
        case "useComputer": actions.use(.camera)
        case "cancel": actions.cancel()
        case "copy": if let model = signer.cardModel { SignThisPasteCard.copy(model, actions) }
        case "paste": SignThisPasteCard.paste(actions)
        default: SignThisDebug.log("harness: no button \(word)")
        }
    }

    // MARK: A feed

    private static func play(_ file: URL, fps: Int) {
        guard let data = try? Data(contentsOf: file, options: .alwaysMapped) else {
            return SignThisDebug.log("feed: no \(file.lastPathComponent)")
        }
        SignThisDebug.log("feed: \(file.lastPathComponent) at \(fps) a second")
        signer?.scanAnswer()
        AirKeysProbe.beforeFeed()
        Task { @MainActor in
            let until = Date().addingTimeInterval(10)
            while target == nil, Date() < until { try? await Task.sleep(nanoseconds: 100_000_000) }
            guard let film = target else { return SignThisDebug.log("feed: no filming screen on screen") }
            film.fed = true
            let receiver = film.receiver
            let start = Date()
            var n = 0
            for frame in frames(data) {
                guard target === film else { break }
                var timed = frame
                timed.timeMs = UInt64(start.timeIntervalSince1970 * 1000) + UInt64(n * 1000 / fps)
                let fed = timed
                let reading = await Task.detached(priority: .userInitiated) { receiver.read(frame: fed) }.value
                if n % 3 == 0 { film.picture = picture(frame) }
                film.took(reading)
                n += 1
                let due = start.addingTimeInterval(Double(n) / Double(fps))
                let left = due.timeIntervalSinceNow
                if left > 0 { try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000)) }
            }
            let report = receiver.report()
            SignThisDebug.log("feed: done, \(n) frames; located \(report.located)/\(report.scans), "
                              + String(format: "cell %.1f px, scan %.1f ms", report.cellPx, report.scanMsMean))
        }
    }

    /// The frames of a feed file, in order.
    private static func frames(_ data: Data) -> [LumenCameraFrame] {
        var out: [LumenCameraFrame] = []
        var at = 0
        func u32(_ i: Int) -> Int {
            Int(data[i]) | Int(data[i + 1]) << 8 | Int(data[i + 2]) << 16 | Int(data[i + 3]) << 24
        }
        while at + 20 <= data.count {
            let base = data.startIndex + at
            let w = u32(base), h = u32(base + 4), rotation = u32(base + 8)
            let cw = (w + 1) / 2, ch = (h + 1) / 2
            let ySize = w * h, cSize = cw * ch
            let start = base + 20
            guard w > 0, h > 0, start + ySize + 2 * cSize <= data.endIndex else { break }
            let y = data.subdata(in: start..<(start + ySize))
            let u = data.subdata(in: (start + ySize)..<(start + ySize + cSize))
            let v = data.subdata(in: (start + ySize + cSize)..<(start + ySize + 2 * cSize))
            out.append(LumenCameraFrame(
                width: UInt32(w), height: UInt32(h),
                y: LumenPlane(data: y, rowStride: UInt32(w), pixelStride: 1),
                u: LumenPlane(data: u, rowStride: UInt32(cw), pixelStride: 1),
                v: LumenPlane(data: v, rowStride: UInt32(cw), pixelStride: 1),
                rotation: UInt32(rotation), timeMs: 0, exposureNs: 0, iso: 0
            ))
            at += 20 + ySize + 2 * cSize
        }
        return out
    }

    /// What the filming screen shows of a fed frame: the frame at a quarter of
    /// its size, in colour (BT.601 full range).
    private static func picture(_ frame: LumenCameraFrame) -> CGImage? {
        let w = Int(frame.width) / 4, h = Int(frame.height) / 4
        guard w > 0, h > 0 else { return nil }
        let y = [UInt8](frame.y.data), u = [UInt8](frame.u.data), v = [UInt8](frame.v.data)
        let yStride = Int(frame.y.rowStride), cStride = Int(frame.u.rowStride)
        var rgba = [UInt8](repeating: 255, count: w * h * 4)
        for row in 0..<h {
            for col in 0..<w {
                let yy = Double(y[(row * 4) * yStride + col * 4])
                let ci = (row * 2) * cStride + col * 2
                let cb = Double(u[ci]) - 128, cr = Double(v[ci]) - 128
                let o = (row * w + col) * 4
                rgba[o] = UInt8(max(0, min(255, yy + 1.402 * cr)))
                rgba[o + 1] = UInt8(max(0, min(255, yy - 0.344 * cb - 0.714 * cr)))
                rgba[o + 2] = UInt8(max(0, min(255, yy + 1.772 * cb)))
            }
        }
        guard let provider = CGDataProvider(data: Data(rgba) as CFData) else { return nil }
        return CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: w * 4,
                       space: CGColorSpaceCreateDeviceRGB(),
                       bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
                       provider: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    }
}

#endif
