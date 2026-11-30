//
//  SignThisByHand.swift
//  VelaWallet
//
//  Spec 110, "A phone and the extension": the request given by hand, each
//  screen one point, few words.
//
//  - **The code** (`SignThisCodeScreen`): one line, the code over the rest of
//    the screen (kept on, at full brightness), "Scan the answer", then the
//    quiet ways out: the web page this time, paste.
//  - **Filming the answer** (`SignThisFilmScreen`): the camera, one line, how
//    much is read, "Show the code again". The camera runs only while this
//    screen is up (B28): it opens when the screen appears and closes when it
//    goes, when the app goes to the background, and when the wait ends.
//  - **Paste** (`SignThisPasteCard`): the desktop's card without "Open
//    SignThis"; the pasteboard touched only on the two presses (B26). iOS
//    shows its own notice when the app reads what another app copied: it is
//    read inside the press, and only there.
//
//  What a filmed or pasted text is, is the core's (`signthisReadCameraAnswer`,
//  `signthisReadPasteAnswer`, and the `signthisAccept*` rules on the answer);
//  the code is the core's too (`LumenSender`, one pixel a cell). Nothing here
//  knows the format.
//

import AVFoundation
import SwiftUI
import UIKit
import VelaCore

/// What a by-hand screen does: the signer's own actions.
struct SignThisByHandActions {
    var cancel: () -> Void = {}
    var scanAnswer: () -> Void = {}
    var showCodeAgain: () -> Void = {}
    var use: (SignThisWay) -> Void = { _ in }
    var filmed: (String, Data) -> Void = { _, _ in }
    var copied: () -> Void = {}
    var pasted: (String?) -> Void = { _ in }

    static func of(_ signer: SignThisSigner) -> SignThisByHandActions {
        SignThisByHandActions(
            cancel: { [weak signer] in signer?.cancel() },
            scanAnswer: { [weak signer] in signer?.scanAnswer() },
            showCodeAgain: { [weak signer] in signer?.showCodeAgain() },
            use: { [weak signer] way in signer?.use(way) },
            filmed: { [weak signer] name, bytes in signer?.filmed(name: name, bytes: bytes) },
            copied: { [weak signer] in signer?.copied() },
            pasted: { [weak signer] text in signer?.pasted(text) }
        )
    }
}

/// The one controller's content: the stage the card is at.
struct SignThisCardHost: View {
    let loc: Loc
    @Bindable var model: SignThisCardModel
    let checks: SignThisChecks
    let camera: CameraScanner?
    let actions: SignThisByHandActions

    var body: some View {
        switch model.stage {
        case .showCode:
            SignThisCodeScreen(loc: loc, model: model, actions: actions)
        case .film:
            SignThisFilmScreen(loc: loc, model: model, camera: camera, actions: actions)
        case .paste:
            SignThisPasteCard(loc: loc, model: model, actions: actions)
        case .ready, .waiting, .codeTooLarge:
            SignThisCard(loc: loc, model: model, checks: checks)
        }
    }
}

/// A way out offered last, as one quiet line under a card's buttons ("Use a
/// computer instead", "Use the web page this time", "Copy and paste
/// instead"). Never a button beside the one that signs.
struct SignThisQuietLine: View {
    @Environment(\.theme) private var theme
    let text: String
    let id: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(verbatim: text)
                .typeRole(Typography.rowSub)
                .foregroundStyle(theme.fgMuted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.vertical, Tokens.Space.s8)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(id)
    }
}

/// The screen of a by-hand stage: the ✕ and one line at the top (and, for
/// an AirKeys request, the address asked under it). Spec 110 I4's screens
/// are drawn in it too, under their own identifiers.
struct ByHandFrame<Content: View>: View {
    @Environment(\.theme) private var theme
    let title: String
    let closeLabel: String
    let onClose: () -> Void
    /// Small, under the title: an address in full.
    var sub: String? = nil
    /// The prefix of the ✕'s and the title's identifiers.
    var idPrefix = "signthis.hand"
    @ViewBuilder let content: Content

    var body: some View {
        VStack(spacing: Tokens.Space.s16) {
            HStack {
                Button(action: onClose) {
                    LucideIcon(.close, size: LucideIconSize.action)
                        .foregroundStyle(theme.fgBase)
                        .frame(width: LumenGeometry.closeSize, height: LumenGeometry.closeSize)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(closeLabel)
                .accessibilityIdentifier("\(idPrefix).close")
                Spacer()
            }
            VStack(spacing: Tokens.Space.s4) {
                Text(verbatim: title)
                    .typeRole(Typography.title)
                    .foregroundStyle(theme.fgBase)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity)
                    .accessibilityIdentifier("\(idPrefix).title")
                if let sub {
                    Text(verbatim: sub)
                        .typeRole(Typography.monoSmall)
                        .foregroundStyle(theme.fgMuted)
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                        .frame(maxWidth: .infinity)
                        .accessibilityIdentifier("\(idPrefix).sub")
                }
            }
            content
        }
        .padding(.horizontal, Tokens.Layout.screenPaddingX)
        .padding(.bottom, Tokens.Space.s16)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(theme.bgBase.ignoresSafeArea())
    }
}

// MARK: - The code

struct SignThisCodeScreen: View {
    @Environment(\.scenePhase) private var phase
    let loc: Loc
    @Bindable var model: SignThisCardModel
    let actions: SignThisByHandActions

    var body: some View {
        ByHandFrame(title: loc.t(SignThisSigner.codeTitleKey), closeLabel: loc.t("common.cancel"),
                    onClose: actions.cancel) {
            ZStack {
                LumenGeometry.ink.color
                if let code = model.code {
                    LumenCodeView(sender: code)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipShape(RoundedRectangle(cornerRadius: Tokens.Radius.r16))
            .accessibilityElement()
            .accessibilityLabel(loc.t(SignThisSigner.codeTitleKey))
            .accessibilityIdentifier("signthis.hand.code")
            // Spec 110 I2: what Elume says of this request, one line (its
            // room kept from the first frame); the whole block a press away.
            if model.forSignature {
                ElumeCodeLine(loc: loc)
            }
            VelaButton(title: loc.t(Keys.scanAnswer), kind: .primary, action: actions.scanAnswer)
                .accessibilityIdentifier("signthis.hand.scanAnswer")
            VStack(spacing: Tokens.Space.s0) {
                SignThisQuietLine(text: loc.t(Keys.useWebOnce), id: "signthis.hand.useWeb") { actions.use(.web) }
                SignThisQuietLine(text: loc.t(Keys.pasteInstead), id: "signthis.hand.paste") { actions.use(.paste) }
            }
        }
        // The code is filmed from across a desk: the screen stays on and as
        // bright as it goes while it is up.
        .onAppear { KeepBright.hold() }
        .onDisappear { KeepBright.release() }
        .onChange(of: phase) { _, now in
            if now == .active { KeepBright.hold() } else if now == .background { KeepBright.release() }
        }
    }
}

/// The code's screen: kept on and at full brightness while it is up, and
/// given back as it was when it goes (or the app goes to the background).
@MainActor
enum KeepBright {
    private static var held = false
    private static var before: CGFloat?

    private static var screen: UIScreen? {
        SignThisScreen.topmost?.view.window?.windowScene?.screen
    }

    static func hold() {
        guard !held else { return }
        held = true
        UIApplication.shared.isIdleTimerDisabled = true
        if let screen {
            before = screen.brightness
            screen.brightness = 1
        }
    }

    static func release() {
        guard held else { return }
        held = false
        UIApplication.shared.isIdleTimerDisabled = false
        if let before, let screen { screen.brightness = before }
        before = nil
    }
}

// MARK: - Filming the answer

/// One time the filming screen is up: its reader (a file it drops does not
/// end it), what it has read so far, and — in a debug build — a harness's
/// picture in place of a camera a simulator does not have.
@MainActor
@Observable
final class SignThisFilm {
    /// What the line under the picture says, from the last reading.
    struct Progress: Equatable {
        var received: UInt32 = 0
        var needed: UInt32 = 0
        var refused = false
        var tip: LumenTip?
    }

    /// The core's reader: SignThis's answer, or (spec 110 I4) an AirKeys
    /// code (`airkeysReceiver`).
    @ObservationIgnored let receiver: LumenReceiver
    private(set) var progress = Progress()
    /// A debug build's frames from a file stand in for the camera's.
    var picture: CGImage?
    var fed = false
    @ObservationIgnored var onFile: (String, Data) -> Void = { _, _ in }

    init(progress: Progress = Progress(),
         receiver: LumenReceiver = signthisCameraReceiver(abilities: lumenCameraAbilitiesUnknown())) {
        self.progress = progress
        self.receiver = receiver
    }

    func took(_ reading: LumenReading) {
        let now = Progress(received: reading.received, needed: reading.needed, refused: reading.refused, tip: reading.tip)
        if now != progress { progress = now }
        if let file = reading.file { onFile(file.name, file.bytes) }
    }
}

/// A gallery board's: what the filming screen shows without a camera.
struct SignThisFilmBoard {
    var progress = SignThisFilm.Progress()
    var refused: CameraScanner.Refusal?
}

struct SignThisFilmScreen: View {
    @Environment(\.theme) private var theme
    @Environment(\.scenePhase) private var phase
    let loc: Loc
    @Bindable var model: SignThisCardModel
    let camera: CameraScanner?
    let actions: SignThisByHandActions
    var board: SignThisFilmBoard?
    @State private var film = SignThisFilm()
    @State private var up = false

    private var refusal: CameraScanner.Refusal? {
        if let board { return board.refused }
        if film.fed { return nil }
        guard let camera else { return .unavailable }
        return camera.lumenRefusal
    }

    var body: some View {
        ByHandFrame(title: loc.t(Keys.filmTitle), closeLabel: loc.t("common.cancel"), onClose: actions.cancel) {
            // The picture is laid in the box, never sizes it: a camera's
            // frame is wider than the screen.
            theme.bgSunken
                .overlay { picture }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .clipShape(RoundedRectangle(cornerRadius: Tokens.Radius.r16))
                .accessibilityIdentifier("signthis.hand.camera")
            SignThisFilmStatus(loc: loc, said: model.said, progress: board?.progress ?? film.progress)
            VelaButton(title: loc.t(Keys.showCodeAgain), kind: .secondary, action: actions.showCodeAgain)
                .accessibilityIdentifier("signthis.hand.showCode")
            if refusal != nil {
                SignThisQuietLine(text: loc.t(Keys.pasteInstead), id: "signthis.hand.paste") { actions.use(.paste) }
            }
        }
        .task { await open() }
        .onDisappear { close() }
        .onChange(of: phase) { _, now in
            // B28: the camera closes when the person leaves the app, and
            // opens again on return (Settings may have granted it meanwhile).
            if now == .background {
                camera?.stopLumen()
            } else if now == .active, up {
                Task { await openCamera() }
            }
        }
    }

    @ViewBuilder
    private var picture: some View {
        if board != nil, board?.refused == nil {
            // A board's: the code as a camera across a desk would see it.
            SignThisBoardPicture(code: model.code)
        } else if let picture = film.picture {
            Image(decorative: picture, scale: 1)
                .resizable()
                .scaledToFill()
        } else if let refusal {
            refused(refusal)
        } else if let camera, camera.lumenRunning {
            CameraPreviewView(session: camera.session)
        }
    }

    /// The camera cannot be used: why, and the one way to it there is.
    private func refused(_ refusal: CameraScanner.Refusal) -> some View {
        VStack(spacing: Tokens.Space.s16) {
            Text(verbatim: refusal == .denied || refusal == .restricted
                 ? loc.t(Keys.cameraNeeded) : loc.t("componentsUi.scanner.cameraUnavailable"))
                .typeRole(Typography.body)
                .foregroundStyle(theme.fgBase)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("signthis.hand.cameraNeeded")
            // iOS asks once; refused, only this app's Settings page can grant
            // it (the scanner's rule).
            if let label = refusal.actionLabel(loc) {
                VelaButton(title: label, kind: .primary) {
                    guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
                    UIApplication.shared.open(url)
                }
                .fixedSize()
                .accessibilityIdentifier("signthis.hand.grant")
            }
        }
        .padding(Tokens.Space.s24)
    }

    private func open() async {
        up = true
        film.onFile = actions.filmed
        #if DEBUG
        LumenDebugFeed.target = film
        #endif
        guard board == nil else { return }
        await openCamera()
    }

    private func openCamera() async {
        guard let camera, !film.fed else { return }
        let film = film
        await camera.startLumen(receiver: film.receiver) { reading in film.took(reading) }
    }

    private func close() {
        up = false
        camera?.stopLumen()
        #if DEBUG
        if LumenDebugFeed.target === film { LumenDebugFeed.target = nil }
        #endif
    }
}

/// Under the picture, one line: what was dropped, how much is read, or what
/// would help. Its room is always there, so nothing below it moves.
struct SignThisFilmStatus: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    let said: String?
    let progress: SignThisFilm.Progress
    /// Spec 110 I4: the AirKeys screens' own words — a transfer refused
    /// unread, and how much is read (`{{percent}}`). `nil`: SignThis's.
    var refusedKey: String? = nil
    var readingKey: String? = nil
    /// "On the computer, choose a slower speed" names a computer: not said
    /// where the code is another phone's.
    var slowerTip = true

    private var share: Double? {
        progress.needed > 0 ? min(1, max(0, Double(progress.received) / Double(progress.needed))) : nil
    }

    private var line: String? {
        if let said, share == nil || share == 0 { return loc.t(said) }
        if progress.refused { return loc.t(refusedKey ?? SignThisSigner.notTheAnswerKey) }
        if let share {
            guard let readingKey else { return loc.t(Keys.reading) }
            return loc.t(readingKey, vars: ["percent": String(Int((share * 100).rounded(.down)))])
        }
        switch progress.tip {
        case .cells(let closer, let turn)?: return loc.t(closer || !turn ? Keys.tipCloser : Keys.tipTurn)
        case .slower?: return slowerTip ? loc.t(Keys.tipSlower) : nil
        case nil: return nil
        }
    }

    var body: some View {
        VStack(spacing: Tokens.Space.s8) {
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: LumenGeometry.progressRadius)
                        .fill(share != nil ? theme.bgSunken : theme.bgBase)
                    if let share {
                        RoundedRectangle(cornerRadius: LumenGeometry.progressRadius)
                            .fill(theme.fgBase)
                            .frame(width: geo.size.width * share)
                            .accessibilityIdentifier("signthis.hand.progress")
                    }
                }
            }
            .frame(height: LumenGeometry.progressHeight)
            Text(verbatim: line ?? " ")
                .typeRole(Typography.rowSub)
                .foregroundStyle(said != nil && line == loc.t(said ?? "") ? theme.fgBase : theme.fgMuted)
                .multilineTextAlignment(.center)
                .lineLimit(2)
                .frame(maxWidth: .infinity)
                .accessibilityIdentifier("signthis.hand.status")
        }
        .frame(height: LumenGeometry.statusHeight, alignment: .top)
    }
}

/// A gallery board's picture: the code on screen, turned a little, as a
/// camera across a desk would see it. Nothing is filmed.
private struct SignThisBoardPicture: View {
    let code: LumenSender?

    var body: some View {
        GeometryReader { geo in
            ZStack {
                LumenGeometry.ink.color
                if let code {
                    LumenCodeView(sender: code)
                        .frame(width: geo.size.width * LumenGeometry.boardCodeShare,
                               height: geo.size.height * LumenGeometry.boardCodeShare)
                        .rotationEffect(.degrees(LumenGeometry.boardTurnDegrees))
                }
            }
        }
    }
}

// MARK: - Paste

struct SignThisPasteCard: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    @Bindable var model: SignThisCardModel
    let actions: SignThisByHandActions

    var body: some View {
        VStack(alignment: .leading, spacing: Tokens.Space.s16) {
            Text(verbatim: "SignThis")
                .typeRole(Typography.label)
                .foregroundStyle(theme.fgMuted)
            Text(verbatim: loc.t(SignThisSigner.pasteTitleKey))
                .typeRole(Typography.title)
                .foregroundStyle(theme.fgBase)
                .accessibilityIdentifier("signthis.paste.title")
            Text(verbatim: loc.t(Keys.pasteBody))
                .typeRole(Typography.body)
                .foregroundStyle(theme.fgMuted)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: Tokens.Space.s8)
            VelaButton(title: loc.t(model.copied ? Keys.pasteCopied : Keys.pasteCopy), kind: .secondary) {
                Self.copy(model, actions)
            }
            .accessibilityIdentifier("signthis.paste.copy")
            VelaButton(title: loc.t(Keys.pasteAnswer), kind: .primary) { Self.paste(actions) }
                .accessibilityIdentifier("signthis.paste.answer")
            Text(verbatim: model.said.map { loc.t($0) } ?? " ")
                .typeRole(Typography.rowSub)
                .foregroundStyle(theme.fgBase)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .accessibilityIdentifier("signthis.paste.said")
            VelaButton(title: loc.t("common.cancel"), kind: .secondary, action: actions.cancel)
                .accessibilityIdentifier("signthis.paste.cancel")
        }
        .padding(Tokens.Space.s24)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(theme.bgBase.ignoresSafeArea())
    }

    /// B26: the pasteboard is written on this press, and at no other time.
    static func copy(_ model: SignThisCardModel, _ actions: SignThisByHandActions) {
        guard let text = model.text else { return }
        UIPasteboard.general.string = text
        actions.copied()
    }

    /// B26: the pasteboard is read on this press, and at no other time — iOS
    /// says so itself when another app put the text there.
    static func paste(_ actions: SignThisByHandActions) {
        actions.pasted(UIPasteboard.general.string)
    }
}

// MARK: - The code on screen

/// A Lumen Code on screen (spec 110 S3), as AirKeys draws one: the core
/// shapes the code to the area this view is given and sizes its cells from
/// the screen's millimetres; each frame comes as one pixel a cell and is drawn
/// the core's whole number of pixels a cell with nearest-neighbour filtering,
/// so every cell edge stays sharp. Frames flip on the display's own refresh,
/// on the one nearest each frame's time at the core's rate, and the next is
/// built on another thread meanwhile.
struct LumenCodeView: UIViewRepresentable {
    let sender: LumenSender

    func makeUIView(context: Context) -> LumenCodeUIView {
        LumenCodeUIView(sender: sender)
    }

    func updateUIView(_ view: LumenCodeUIView, context: Context) {}

    static func dismantleUIView(_ view: LumenCodeUIView, coordinator: ()) {
        view.stop()
    }
}

/// One code frame, ready to draw.
nonisolated struct LumenBuiltFrame: @unchecked Sendable {
    let image: CGImage
    let width: Int
    let height: Int
    let cellPx: Int
    let fps: Float

    /// A frame's RGBA (R, G, B, A bytes: the core's order) as an image.
    static func of(_ frame: LumenCodeFrame) -> LumenBuiltFrame? {
        let width = Int(frame.width), height = Int(frame.height)
        guard width > 0, height > 0, frame.rgba.count >= width * height * 4,
              let provider = CGDataProvider(data: frame.rgba as CFData),
              let image = CGImage(
                width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(),
                bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue),
                provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent
              )
        else { return nil }
        return LumenBuiltFrame(image: image, width: width, height: height,
                               cellPx: Int(max(1, frame.cellPx)), fps: frame.fps)
    }
}

/// The next frame, built on another thread while the one on screen shows.
nonisolated final class LumenFrameSlot: @unchecked Sendable {
    private let lock = NSLock()
    private var ready: LumenBuiltFrame?
    private var building = false

    /// The frame built ahead, taken once.
    func take() -> LumenBuiltFrame? {
        lock.lock()
        defer { lock.unlock() }
        let next = ready
        ready = nil
        return next
    }

    /// `true`: nothing is built or being built, and the caller builds now.
    func begin() -> Bool {
        lock.lock()
        defer { lock.unlock() }
        guard ready == nil, !building else { return false }
        building = true
        return true
    }

    func finish(_ built: LumenBuiltFrame?) {
        lock.lock()
        building = false
        if let built { ready = built }
        lock.unlock()
    }
}

final class LumenCodeUIView: UIView {
    private let sender: LumenSender
    private let codeLayer = CALayer()
    private var link: CADisplayLink?
    private let builder = DispatchQueue(label: "vela.lumen.code", qos: .userInteractive)
    private let slot = LumenFrameSlot()
    private var shown: LumenBuiltFrame?
    private var due: CFTimeInterval = 0
    private var fps: Float = 12

    init(sender: LumenSender) {
        self.sender = sender
        super.init(frame: .zero)
        backgroundColor = LumenGeometry.ink.uiColor
        isOpaque = true
        codeLayer.magnificationFilter = .nearest
        codeLayer.minificationFilter = .nearest
        codeLayer.contentsGravity = .resize
        layer.addSublayer(codeLayer)
        isAccessibilityElement = false
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil {
            stop()
        } else if link == nil {
            let link = CADisplayLink(target: self, selector: #selector(tick(_:)))
            link.add(to: .main, forMode: .common)
            self.link = link
        }
    }

    func stop() {
        link?.invalidate()
        link = nil
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        if let shown { place(shown) }
    }

    private var screenScale: CGFloat { window?.screen.scale ?? traitCollection.displayScale }

    /// The area the code may fill, in the screen's pixels, and what the core
    /// needs to size its cells in millimetres.
    private var area: LumenCodeArea? {
        let scale = screenScale
        let width = Int((bounds.width * scale).rounded(.down))
        let height = Int((bounds.height * scale).rounded(.down))
        guard width > 0, height > 0 else { return nil }
        // An iPhone's pixel density: 460 ppi at 3×, 326 at 2× (the system
        // does not say it).
        let ppi: Float = scale >= 3 ? 460 : 326
        let hz = Float(window?.screen.maximumFramesPerSecond ?? 60)
        return LumenCodeArea(width: UInt32(width), height: UInt32(height), scale: Float(scale),
                             mmPerPx: 25.4 / ppi, refreshHz: hz)
    }

    @objc private func tick(_ link: CADisplayLink) {
        guard let area else { return }
        let now = link.timestamp
        let period = 1 / Double(max(fps, 1))
        if due == 0 || now - due > 2 * period { due = now }
        let hz = Double(window?.screen.maximumFramesPerSecond ?? 60)
        if now + 0.5 / hz >= due, let next = slot.take() {
            shown = next
            fps = next.fps
            place(next)
            due = max(due + period, now + period / 2)
        }
        guard slot.begin() else { return }
        let sender = sender
        let slot = slot
        builder.async {
            slot.finish(sender.frame(area: area).flatMap(LumenBuiltFrame.of))
        }
    }

    /// The frame drawn a whole number of pixels a cell, centred, on whole
    /// pixels.
    private func place(_ built: LumenBuiltFrame) {
        let scale = screenScale
        let room = (w: bounds.width * scale, h: bounds.height * scale)
        let fit = Int(min(room.w / CGFloat(built.width), room.h / CGFloat(built.height)).rounded(.down))
        let k = max(1, min(built.cellPx, fit))
        let w = CGFloat(built.width * k), h = CGFloat(built.height * k)
        let x = ((room.w - w) / 2).rounded(.down), y = ((room.h - h) / 2).rounded(.down)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        codeLayer.contents = built.image
        codeLayer.contentsScale = scale
        codeLayer.frame = CGRect(x: x / scale, y: y / scale, width: w / scale, height: h / scale)
        CATransaction.commit()
    }
}

// MARK: - The words

/// The corpus keys of these screens (the core's catalogs, spec 110 step 6).
private enum Keys {
    static let scanAnswer = "componentsUi.signing.signthis.scanAnswer"
    static let showCodeAgain = "componentsUi.signing.signthis.showCodeAgain"
    static let filmTitle = "componentsUi.signing.signthis.filmTitle"
    static let cameraNeeded = "componentsUi.signing.signthis.cameraNeeded"
    static let reading = "componentsUi.signing.signthis.filmReading"
    static let tipCloser = "componentsUi.signing.signthis.tipCloser"
    static let tipTurn = "componentsUi.signing.signthis.tipTurn"
    static let tipSlower = "componentsUi.signing.signthis.tipSlower"
    static let useWebOnce = "componentsUi.signing.signthis.useWebOnce"
    static let pasteInstead = "componentsUi.signing.signthis.pasteInstead"
    static let pasteBody = "componentsUi.signing.signthis.pasteBody"
    static let pasteCopy = "componentsUi.signing.signthis.pasteCopy"
    static let pasteCopied = "componentsUi.signing.signthis.pasteCopied"
    static let pasteAnswer = "componentsUi.signing.signthis.pasteAnswer"
}
