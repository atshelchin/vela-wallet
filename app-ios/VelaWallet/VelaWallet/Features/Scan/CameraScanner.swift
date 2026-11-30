//
//  CameraScanner.swift
//  VelaWallet
//
//  The camera behind the scanner surface (spec 055 US3).
//
//  Four rules here were bought on other clients and each one is load-bearing:
//
//  1. **The session is configured and started off the main thread.**
//     `startRunning` blocks — sometimes for most of a second — and doing it on
//     the main queue freezes the sheet as it appears.
//  2. **The rotation is set on the connection**, or every frame arrives on its
//     side and a sideways code reads as no code.
//  3. **A hit is delivered ONCE.** Without the flag a code decodes thirty times
//     a second and the send screen is re-locked on every frame.
//  4. **No camera is not an error.** The simulator has none; a
//     `DiscoverySession` simply comes back empty, and the surface falls back to
//     the photo library rather than showing a failure nobody can act on.
//
//  And a fifth, bought on the desktop (PR 3 note 7, PRIVACY):
//
//  5. **A gallery, fixture, board or dev-flow session never opens the
//     camera.** A desktop gallery sweep started the real camera and captured
//     a frame of the person at the machine. Under any `VELA_PAGE` override
//     (`PageOverride.isDevSession`) this scanner is `fixtureOnly`: `start()`
//     returns before it asks AVFoundation anything — no device discovery, no
//     permission prompt, no session, no `startRunning` — and the surface
//     draws a FIXTURE frame, a drawn viewfinder with the sample code
//     (`ScanSurfaceView.fixtureFrame`). The gate is here, at the one place
//     the camera is started, so no caller can forget it.
//
//  Spec 110 S3: the same session also reads a Lumen Code (SignThis's answer
//  on a computer's screen) — `startLumen` / `stopLumen`, below, behind the
//  same gate and the same permission flow. One owner of the camera, so the
//  QR scanner and the code reader can never hold it at once.
//

import AVFoundation
import Foundation
import VelaCore

@MainActor
@Observable
final class CameraScanner: NSObject {

    /// Why the viewfinder is not showing. Four answers and they are four
    /// different sentences — a person who denied permission and a person on a
    /// device with no camera need different things said to them.
    enum Refusal: Equatable {
        case denied
        case restricted
        case noCamera
        case unavailable

        /// r14-10: the words on the one way out, where there is one. iOS asks
        /// for the camera once; refused, only this app's Settings page can
        /// grant it — so the button that opens Settings says "Open Settings"
        /// (`onboarding.create.openSettings`, as Android's), never "Grant
        /// Permission" over a press that grants nothing.
        var actionLabelKey: String? {
            self == .denied ? "onboarding.create.openSettings" : nil
        }

        /// The one way out's label, in `loc`'s words — what the scan sheet and
        /// Explore's scanner put on the button that opens Settings (`nil`:
        /// no button; Settings cannot grant a camera that is restricted,
        /// missing or in use).
        func actionLabel(_ loc: Loc) -> String? { actionLabelKey.map { loc.t($0) } }
    }

    private(set) var refusal: Refusal?
    /// `true` once frames are flowing, so the surface can swap the placeholder
    /// for the preview only when there is something to show.
    private(set) var running = false
    private(set) var torchOn = false
    /// Whether this device has a second lens worth offering.
    private(set) var canFlip = false
    private(set) var hasTorch = false

    /// What a decoded code becomes. Set by the owner; called on the main actor,
    /// exactly once per session.
    var onScan: (String) -> Void = { _ in }

    /// Rule 5: this session draws a fixture frame and never touches the
    /// camera. Decided once, when the scanner is made.
    let fixtureOnly: Bool
    /// Native parity N-I2: VisionKit's live scanner reads the codes
    /// (`DataScannerView`) instead of this session's frames. Decided when the
    /// camera is granted — VisionKit is "available" only after that — and
    /// never for a fixture session or a phone without the hardware.
    private(set) var usesDataScanner = false
    /// What the device would say about VisionKit — `nil` asks it; a test
    /// says.
    @ObservationIgnored private let dataScannerAllowed: Bool?
    /// How many times this scanner got PAST the gate, towards the capture
    /// hardware (device discovery, permission, the session). Always 0 for a
    /// `fixtureOnly` scanner — which is what its test holds.
    @ObservationIgnored private(set) var hardwareReaches = 0

    /// Made on first use, so a `fixtureOnly` scanner never makes one at all.
    @ObservationIgnored private(set) lazy var session: AVCaptureSession = {
        sessionMade = true
        return AVCaptureSession()
    }()
    /// Whether `session` was ever made — never, for a fixture scanner.
    @ObservationIgnored private(set) var sessionMade = false
    private let queue = DispatchQueue(label: "vela.scan")
    private var input: AVCaptureDeviceInput?
    private var output: AVCaptureVideoDataOutput?
    private var front = false
    /// Rule 3.
    private var reported = false

    /// Spec 110 S3: the Lumen Code reader is filming (`startLumen`).
    private(set) var lumenRunning = false
    /// Why the Lumen Code reader is not filming; `nil` while it is, or before
    /// it was asked.
    private(set) var lumenRefusal: Refusal?
    /// The reader's own output: Y′CbCr 4:2:0 full range, in the sensor's
    /// orientation, read in place by the core.
    @ObservationIgnored private var lumenOutput: AVCaptureVideoDataOutput?
    /// What the capture queue reads a Lumen frame into; touched only there.
    @ObservationIgnored nonisolated let lumenTap = LumenTap()
    /// Each `startLumen` is a turn; a stop ends it, so a start whose
    /// permission prompt is still up when the screen goes never opens.
    @ObservationIgnored private var lumenTurn = 0

    /// `fixtureOnly` defaults to the session's own signal: any `VELA_PAGE`
    /// override is a gallery, a board or a dev flow.
    init(fixtureOnly: Bool = PageOverride.isDevSession(), dataScannerAllowed: Bool? = nil) {
        self.fixtureOnly = fixtureOnly
        self.dataScannerAllowed = dataScannerAllowed
        super.init()
    }

    /// Ask for the camera and start, or record why not.
    ///
    /// Idempotent: the surface's `.task` runs again on every rebuild, and
    /// re-configuring a running session drops frames for a beat.
    func start() async {
        // Rule 5, before anything else: a gallery / board / dev session has
        // no camera to ask for. Not a refusal — the surface draws its
        // fixture frame — and nothing below this line runs.
        guard !fixtureOnly else { return }
        guard !running, refusal == nil else { return }
        hardwareReaches += 1
        // **Is there a camera at all, before asking to use one.** Asking
        // permission for hardware that does not exist is absurd on its face,
        // and on a simulator `requestAccess` simply never answers — a
        // viewfinder that waits forever with nothing on screen and no
        // explanation is the worst of the four refusals.
        guard !Self.cameras().isEmpty else {
            refusal = .noCamera
            return
        }
        if let refused = await Self.authorize() {
            refusal = refused
            return
        }
        // The camera is granted: VisionKit's scanner when the phone has it.
        // It runs its own camera, so this session is never made.
        if DataScannerSupport.usesDataScanner(
            fixtureOnly: fixtureOnly,
            deviceAllows: dataScannerAllowed ?? DataScannerSupport.deviceAllows
        ) {
            usesDataScanner = true
            canFlip = false
            hasTorch = Self.backCamera()?.hasTorch ?? false
            reported = false
            running = true
            return
        }
        await configure()
    }

    /// A code read — by this session's frames or by VisionKit. Rule 3: once
    /// per session, then the camera stops and the owner hears it.
    func deliver(_ payload: String) {
        guard !reported else { return }
        reported = true
        stop()
        onScan(payload)
    }

    func stop() {
        running = false
        // Nothing was ever started in a fixture session, and nothing is made
        // now just to be stopped.
        guard !fixtureOnly, sessionMade else { return }
        let session = session
        queue.async { if session.isRunning { session.stopRunning() } }
    }

    /// The torch, which only a back camera has.
    func toggleTorch() {
        // VisionKit's camera is the back one; its torch is that device's.
        guard !fixtureOnly, let device = usesDataScanner ? Self.backCamera() : input?.device,
              device.hasTorch
        else { return }
        do {
            try device.lockForConfiguration()
            device.torchMode = device.torchMode == .on ? .off : .on
            torchOn = device.torchMode == .on
            device.unlockForConfiguration()
        } catch {
            print("[vela-wallet] scan: torch \(error)")
        }
    }

    /// The other lens. The torch goes out with it — a front camera has none,
    /// and leaving the flag on would draw a control that does nothing.
    func flip() {
        guard !fixtureOnly, canFlip else { return }
        front.toggle()
        torchOn = false
        Task { await configure() }
    }

    /// The camera's permission, asked once by the system: `nil` when it is
    /// granted (now or before), else why not. The one place either reader
    /// asks.
    private static func authorize() async -> Refusal? {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: return nil
        case .notDetermined: return await AVCaptureDevice.requestAccess(for: .video) ? nil : .denied
        case .denied: return .denied
        case .restricted: return .restricted
        @unknown default: return .denied
        }
    }

    /// The system will still ask for the camera (it has not been answered):
    /// the refusal screen's button asks rather than opening Settings.
    static var permissionUnasked: Bool {
        AVCaptureDevice.authorizationStatus(for: .video) == .notDetermined
    }

    // MARK: - Lumen Code (spec 110 S3)

    /// Film a Lumen Code with the back camera, as AirKeys films one: Y′CbCr
    /// 4:2:0 full range at 1080p and 30 frames a second, no stabilisation,
    /// focus restricted to near, each frame's two planes read in place by
    /// `receiver` (their addresses, the buffer locked until the call
    /// returns), each reading handed to `onReading` on the main actor, and
    /// after each frame the exposure, focus and frame rate the core asks for
    /// (`LumenReceiver.cameraControl`). Rule 5 first: a fixture session films
    /// nothing. The QR reader, if it runs, gives the camera up. Why it did
    /// not start is `lumenRefusal`. The camera runs until `stopLumen` (B28:
    /// only while the filming screen is up).
    func startLumen(receiver: LumenReceiver, onReading: @escaping @MainActor (LumenReading) -> Void) async {
        // Rule 5, before anything else.
        guard !fixtureOnly else { return }
        guard !lumenRunning else { return }
        lumenTurn += 1
        let turn = lumenTurn
        hardwareReaches += 1
        lumenRefusal = nil
        // Rule 4: is there a camera at all, before asking to use one.
        guard let device = Self.backCamera() else {
            lumenRefusal = .noCamera
            return
        }
        if let refused = await Self.authorize() {
            lumenRefusal = refused
            return
        }
        // The screen went while the system asked: open nothing.
        guard turn == lumenTurn else { return }
        let deviceInput: AVCaptureDeviceInput
        if let input, input.device == device {
            deviceInput = input
        } else if let made = try? AVCaptureDeviceInput(device: device) {
            deviceInput = made
        } else {
            lumenRefusal = .unavailable
            return
        }
        if running { stop() }
        let session = self.session
        let previous = input
        let qr = output
        let out = lumenOutput ?? AVCaptureVideoDataOutput()
        out.alwaysDiscardsLateVideoFrames = true
        out.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
        out.setSampleBufferDelegate(self, queue: queue)
        lumenOutput = out
        input = deviceInput
        let tap = lumenTap
        await withCheckedContinuation { continuation in
            // Rule 1: everything below blocks.
            queue.async {
                session.beginConfiguration()
                if let qr, session.outputs.contains(qr) { session.removeOutput(qr) }
                if let previous, previous !== deviceInput { session.removeInput(previous) }
                if !session.inputs.contains(deviceInput), session.canAddInput(deviceInput) {
                    session.addInput(deviceInput)
                }
                if !session.outputs.contains(out), session.canAddOutput(out) { session.addOutput(out) }
                // 1080p: what the sender's cells are sized for; more pixels
                // only cost heat.
                session.sessionPreset = session.canSetSessionPreset(.hd1920x1080) ? .hd1920x1080 : .high
                if let connection = out.connection(with: .video) {
                    // The sensor's own orientation: the core turns the frame
                    // (cheaper than the connection rotating every buffer).
                    if connection.isVideoRotationAngleSupported(0) { connection.videoRotationAngle = 0 }
                    // Stabilisation crops and delays: worse for decoding.
                    if connection.isVideoStabilizationSupported { connection.preferredVideoStabilizationMode = .off }
                }
                session.commitConfiguration()
                LumenTap.prepare(device)
                if !session.isRunning { session.startRunning() }
                tap.begin(output: out, device: device, receiver: receiver, onReading: onReading)
                continuation.resume()
            }
        }
        lumenRunning = true
        // Stopped while it was being set up: its stop is queued behind it.
        if turn != lumenTurn { lumenRunning = false }
    }

    /// The camera closes (B28): the reader is detached, the session stops,
    /// its output is removed and the camera's own exposure and focus are
    /// given back, so the QR reader next opens it as it always did.
    func stopLumen() {
        lumenTurn += 1
        lumenRunning = false
        guard !fixtureOnly, sessionMade, let out = lumenOutput else { return }
        let session = session
        let tap = lumenTap
        let device = input?.device
        queue.async {
            tap.end()
            if session.isRunning { session.stopRunning() }
            session.beginConfiguration()
            if session.outputs.contains(out) { session.removeOutput(out) }
            session.commitConfiguration()
            if let device { LumenTap.giveBack(device) }
        }
    }

    // MARK: - The session

    /// Every wide-angle lens this device has. Empty on a simulator, and on a
    /// Mac whose camera is disabled by policy.
    private static func backCamera() -> AVCaptureDevice? {
        AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back)
    }

    private static func cameras() -> [AVCaptureDevice] {
        AVCaptureDevice.DiscoverySession(
            deviceTypes: [.builtInWideAngleCamera], mediaType: .video, position: .unspecified
        ).devices
    }

    private func configure() async {
        // Rule 5 again, at the one place a session is configured and
        // started: whatever called this, a fixture session stops here.
        guard !fixtureOnly else { return }
        hardwareReaches += 1
        let position: AVCaptureDevice.Position = front ? .front : .back
        let devices = Self.cameras()
        guard !devices.isEmpty else {
            // Rule 4. The simulator lands here, and so does a Mac with the
            // camera covered by policy.
            refusal = .noCamera
            return
        }
        canFlip = Set(devices.map(\.position)).count > 1
        guard let device = devices.first(where: { $0.position == position }) ?? devices.first,
              let deviceInput = try? AVCaptureDeviceInput(device: device)
        else {
            refusal = .unavailable
            return
        }
        hasTorch = device.hasTorch
        reported = false

        let session = self.session
        let previous = input
        let videoOutput = output ?? AVCaptureVideoDataOutput()
        videoOutput.alwaysDiscardsLateVideoFrames = true
        videoOutput.setSampleBufferDelegate(self, queue: queue)
        input = deviceInput
        output = videoOutput

        await withCheckedContinuation { continuation in
            // Rule 1: everything below blocks.
            queue.async {
                session.beginConfiguration()
                if let previous { session.removeInput(previous) }
                if session.canAddInput(deviceInput) { session.addInput(deviceInput) }
                if !session.outputs.contains(videoOutput), session.canAddOutput(videoOutput) {
                    session.addOutput(videoOutput)
                }
                session.sessionPreset = .high
                // Rule 2.
                if let connection = videoOutput.connection(with: .video) {
                    if connection.isVideoRotationAngleSupported(90) {
                        connection.videoRotationAngle = 90
                    }
                    connection.isVideoMirrored = deviceInput.device.position == .front
                        && connection.isVideoMirroringSupported
                }
                session.commitConfiguration()
                if !session.isRunning { session.startRunning() }
                continuation.resume()
            }
        }
        running = true
    }
}

extension CameraScanner: AVCaptureVideoDataOutputSampleBufferDelegate {
    nonisolated func captureOutput(
        _ output: AVCaptureOutput,
        didOutput sampleBuffer: CMSampleBuffer,
        from connection: AVCaptureConnection
    ) {
        // Spec 110 S3: the Lumen Code reader's own output.
        if lumenTap.owns(output) {
            lumenTap.read(sampleBuffer, connection: connection)
            return
        }
        // The frame is already rotated by the connection, so it is upright.
        guard let payload = QrDecoder.decode(sampleBuffer: sampleBuffer, orientation: 1)
        else { return }
        Task { @MainActor [weak self] in
            self?.deliver(payload)
        }
    }
}

extension CameraScanner.Refusal {
    /// The sentence for this refusal. One mapping for every scanner surface —
    /// 发送's and 探索's say the same thing about the same camera.
    @MainActor
    func text(_ loc: Loc) -> String {
        switch self {
        case .denied, .restricted: loc.t("componentsUi.scanner.permissionText")
        case .noCamera: loc.t("componentsUi.scanner.noCamera")
        case .unavailable: loc.t("componentsUi.scanner.cameraUnavailable")
        }
    }
}

// MARK: - The Lumen Code reader's frames (spec 110 S3)

/// What the capture queue does with a Lumen Code frame: hand its planes to
/// the core where they lie, pass the reading on, and set the camera as the
/// core asks after each one. Touched only on the scanner's queue (and its
/// lock guards the rest). Nothing here knows the format.
nonisolated final class LumenTap: @unchecked Sendable {
    private let lock = NSLock()
    private var output: AVCaptureVideoDataOutput?
    private var device: AVCaptureDevice?
    private var receiver: LumenReceiver?
    private var onReading: (@MainActor (LumenReading) -> Void)?
    private var abilities: LumenCameraAbilities?
    private var applied: (exposure: LumenExposure, fps: UInt32)?
    private var focusTurn: UInt32 = 0
    #if DEBUG
    private var frames = 0
    #endif

    /// One step of exposure compensation as the core counts it (iOS sets a
    /// bias in EV, not steps).
    static let evStep: Float = 1.0 / 6.0

    func owns(_ candidate: AVCaptureOutput) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        return output != nil && output === candidate
    }

    func begin(
        output: AVCaptureVideoDataOutput, device: AVCaptureDevice, receiver: LumenReceiver,
        onReading: @escaping @MainActor (LumenReading) -> Void
    ) {
        let found = Self.abilities(of: device)
        lock.lock()
        self.output = output
        self.device = device
        self.receiver = receiver
        self.onReading = onReading
        self.abilities = found
        applied = nil
        focusTurn = 0
        lock.unlock()
        receiver.cameraOpened(abilities: found)
        #if DEBUG
        let d = CMVideoFormatDescriptionGetDimensions(device.activeFormat.formatDescription)
        SignThisDebug.log("lumen camera: \(d.width)x\(d.height), manual \(found.manual), iso \(found.isoMin)-\(found.isoMax)")
        #endif
    }

    func end() {
        lock.lock()
        output = nil
        device = nil
        receiver = nil
        onReading = nil
        lock.unlock()
    }

    /// One frame: its two planes (biplanar 4:2:0: Cb and Cr interleaved in the
    /// second, so the core is given no third) read in place while the buffer
    /// is locked, then the camera set as the core now wants it.
    func read(_ sampleBuffer: CMSampleBuffer, connection: AVCaptureConnection) {
        lock.lock()
        let receiver = self.receiver
        let device = self.device
        let deliver = onReading
        lock.unlock()
        guard let receiver, let deliver,
              let buffer = CMSampleBufferGetImageBuffer(sampleBuffer), CVPixelBufferGetPlaneCount(buffer) >= 2
        else { return }
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        let reading: LumenReading? = {
            defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
            guard let y = CVPixelBufferGetBaseAddressOfPlane(buffer, 0),
                  let uv = CVPixelBufferGetBaseAddressOfPlane(buffer, 1)
            else { return nil }
            let yStride = CVPixelBufferGetBytesPerRowOfPlane(buffer, 0)
            let yRows = CVPixelBufferGetHeightOfPlane(buffer, 0)
            let uvStride = CVPixelBufferGetBytesPerRowOfPlane(buffer, 1)
            let uvRows = CVPixelBufferGetHeightOfPlane(buffer, 1)
            // The turn that shows the frame upright on the portrait preview:
            // the buffers are the sensor's (landscape) unless the connection
            // turns them.
            let rotation = UInt32(((90 - Int(connection.videoRotationAngle.rounded())) % 360 + 360) % 360)
            let seconds = CMSampleBufferGetPresentationTimeStamp(sampleBuffer).seconds
            let exposure = device.map { $0.exposureDuration.seconds } ?? 0
            let planes = LumenCameraPlanes(
                width: UInt32(CVPixelBufferGetWidth(buffer)), height: UInt32(CVPixelBufferGetHeight(buffer)),
                y: LumenPlaneAt(address: UInt64(UInt(bitPattern: y)), len: UInt64(yStride * yRows),
                                rowStride: UInt32(yStride), pixelStride: 1),
                u: LumenPlaneAt(address: UInt64(UInt(bitPattern: uv)), len: UInt64(uvStride * uvRows),
                                rowStride: UInt32(uvStride), pixelStride: 2),
                // Address 0: the chroma is interleaved in `u`, Cr one byte
                // after each Cb.
                v: LumenPlaneAt(address: 0, len: 0, rowStride: 0, pixelStride: 0),
                rotation: rotation,
                timeMs: seconds.isFinite && seconds > 0 ? UInt64(seconds * 1000) : 0,
                exposureNs: exposure.isFinite && exposure > 0 ? UInt64(exposure * 1e9) : 0,
                iso: UInt32(max(0, device?.iso ?? 0))
            )
            return receiver.readPlanes(frame: planes)
        }()
        guard let reading else { return }
        Task { @MainActor in deliver(reading) }
        if let device { steer(device, receiver) }
        #if DEBUG
        frames += 1
        if frames % 60 == 0 {
            let r = receiver.report()
            SignThisDebug.log(String(format: "lumen: located %u/%u, cell %.1f px, scan %.1f ms, %u/%u",
                                     r.located, r.scans, r.cellPx, r.scanMsMean, r.received, r.needed))
            receiver.cameraEvents().forEach { SignThisDebug.log("lumen camera: \($0)") }
        }
        #endif
    }

    /// What the core wants of the camera now, applied where it changed.
    private func steer(_ device: AVCaptureDevice, _ receiver: LumenReceiver) {
        let control = receiver.cameraControl()
        let changed = applied.map { $0.exposure != control.exposure || $0.fps != control.fps } ?? true
        let refocus = control.focusTurn != focusTurn
        guard changed || refocus, (try? device.lockForConfiguration()) != nil else { return }
        defer { device.unlockForConfiguration() }
        if changed {
            applied = (control.exposure, control.fps)
            let format = device.activeFormat
            switch control.exposure {
            case .manual(let exposureNs, let iso, _):
                if device.isExposureModeSupported(.custom) {
                    let low = format.minExposureDuration, high = format.maxExposureDuration
                    var duration = CMTime(value: CMTimeValue(exposureNs), timescale: 1_000_000_000)
                    if CMTimeCompare(duration, low) < 0 { duration = low }
                    if CMTimeCompare(duration, high) > 0 { duration = high }
                    let gain = min(max(Float(iso), format.minISO), format.maxISO)
                    device.setExposureModeCustom(duration: duration, iso: gain, completionHandler: nil)
                }
            case .auto(let compensation):
                if device.isExposureModeSupported(.continuousAutoExposure) {
                    device.exposureMode = .continuousAutoExposure
                }
                let bias = min(max(Float(compensation) * Self.evStep, device.minExposureTargetBias),
                               device.maxExposureTargetBias)
                device.setExposureTargetBias(bias, completionHandler: nil)
            }
            let fps = Double(max(control.fps, 1))
            if format.videoSupportedFrameRateRanges.contains(where: { $0.minFrameRate <= fps && $0.maxFrameRate >= fps }) {
                let frame = CMTime(value: 1, timescale: CMTimeScale(fps))
                device.activeVideoMinFrameDuration = frame
                device.activeVideoMaxFrameDuration = frame
            }
        }
        if refocus {
            focusTurn = control.focusTurn
            if let at = control.focus, device.isFocusPointOfInterestSupported, device.isFocusModeSupported(.autoFocus) {
                // A screen is flat and stays where it is: focus on the code
                // once and hold there. The point is in the frame as the
                // camera delivers it, as the device's is.
                device.focusPointOfInterest = CGPoint(x: Double(at.x), y: Double(at.y))
                device.focusMode = .autoFocus
            } else if device.isFocusModeSupported(.continuousAutoFocus) {
                device.focusMode = .continuousAutoFocus
            }
        }
    }

    /// What the camera can do, as the core asks it once it is open.
    static func abilities(of device: AVCaptureDevice) -> LumenCameraAbilities {
        let format = device.activeFormat
        let nanos = { (t: CMTime) -> UInt64 in
            let s = t.seconds
            return s.isFinite && s > 0 ? UInt64(s * 1e9) : 0
        }
        let fast = format.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 60 }
        return LumenCameraAbilities(
            manual: device.isExposureModeSupported(.custom),
            isoMin: UInt32(max(1, format.minISO)),
            isoMax: UInt32(max(format.minISO, format.maxISO)),
            exposureMinNs: nanos(format.minExposureDuration),
            exposureMaxNs: nanos(format.maxExposureDuration),
            fps: 30,
            fastFps: fast ? 60 : 0,
            evStep: evStep,
            evMin: Int32((device.minExposureTargetBias / evStep).rounded(.up)),
            evMax: Int32((device.maxExposureTargetBias / evStep).rounded(.down))
        )
    }

    /// A screen is close and bright: focus near and continuous, the camera's
    /// own exposure to start with, no low-light boost, 30 frames a second.
    static func prepare(_ device: AVCaptureDevice) {
        guard (try? device.lockForConfiguration()) != nil else { return }
        defer { device.unlockForConfiguration() }
        if device.isFocusModeSupported(.continuousAutoFocus) { device.focusMode = .continuousAutoFocus }
        if device.isFocusPointOfInterestSupported { device.focusPointOfInterest = CGPoint(x: 0.5, y: 0.5) }
        if device.isAutoFocusRangeRestrictionSupported { device.autoFocusRangeRestriction = .near }
        if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
        if device.isLowLightBoostSupported { device.automaticallyEnablesLowLightBoostWhenAvailable = false }
        let thirty = CMTime(value: 1, timescale: 30)
        if device.activeFormat.videoSupportedFrameRateRanges.contains(where: { $0.minFrameRate <= 30 && $0.maxFrameRate >= 30 }) {
            device.activeVideoMinFrameDuration = thirty
            device.activeVideoMaxFrameDuration = thirty
        }
        device.videoZoomFactor = device.minAvailableVideoZoomFactor
    }

    /// The camera as the QR reader and every other app expect it: its own
    /// exposure and focus, no restriction, its own frame rate.
    static func giveBack(_ device: AVCaptureDevice) {
        guard (try? device.lockForConfiguration()) != nil else { return }
        defer { device.unlockForConfiguration() }
        if device.isExposureModeSupported(.continuousAutoExposure) { device.exposureMode = .continuousAutoExposure }
        device.setExposureTargetBias(0, completionHandler: nil)
        if device.isFocusModeSupported(.continuousAutoFocus) { device.focusMode = .continuousAutoFocus }
        if device.isAutoFocusRangeRestrictionSupported { device.autoFocusRangeRestriction = .none }
        device.activeVideoMinFrameDuration = .invalid
        device.activeVideoMaxFrameDuration = .invalid
    }
}
