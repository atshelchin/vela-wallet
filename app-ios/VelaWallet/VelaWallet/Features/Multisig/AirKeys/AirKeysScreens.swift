//
//  AirKeysScreens.swift
//  VelaWallet
//
//  Spec 110 I4's screens, one point each, over the whole screen (the web's
//  `AirKeysApprove`, `AirKeysAdd`, `AirKeysFilm`):
//
//  - **The code**: who is asked (one line, the address under it), the code
//    over the rest of the screen — kept on and at full brightness, as
//    SignThis's — the eight digits the phone will show, the three speeds,
//    "Scan the answer". The ✕ is Cancel.
//  - **The camera**: one line, the picture, how much is read or why the last
//    file was dropped (filming goes on: B43), "Show the code again".
//  - **Ended**: time's up (with "Start again"), too large, or not a request
//    the core makes; Close.
//  - **Scan AirKeys**: one line, the picture; then, for several EVM
//    accounts, the pick.
//
//  The code is SignThis's code view (`LumenCodeView`: one pixel a cell,
//  never smoothed) fed by the core's sender at the reference's low density
//  (B45); the camera is the app's one camera owner (`CameraScanner`'s
//  `startLumen` / `stopLumen`), running only while a filming screen is up
//  (B28), its frames read by the core's AirKeys reader.
//

import SwiftUI
import UIKit
import VelaCore

/// The screen up, whichever flow it is.
struct AirKeysScreenHost: View {
    let loc: Loc
    let screen: AirKeysScreen
    let camera: CameraScanner?

    var body: some View {
        switch screen {
        case .approve(let flow): AirKeysApproveScreen(loc: loc, flow: flow, camera: camera)
        case .scan(let flow): AirKeysScanScreen(loc: loc, flow: flow, camera: camera)
        }
    }
}

// MARK: - Approve with AirKeys

struct AirKeysApproveScreen: View {
    let loc: Loc
    @Bindable var flow: AirKeysApproval
    let camera: CameraScanner?

    var body: some View {
        switch flow.step {
        case .code:
            AirKeysCodeScreen(loc: loc, flow: flow)
        case .film:
            ByHandFrame(title: loc.t(AirKeysWords.filmLine), closeLabel: loc.t(AirKeysWords.cancel),
                        onClose: flow.cancel, idPrefix: "airkeys.film") {
                AirKeysFilmView(
                    loc: loc, camera: camera, deniedKey: AirKeysWords.cameraAnswer, droppedKey: flow.droppedKey,
                    onFile: { flow.filmed($0) }, onRefused: flow.refusedUnread
                )
                VelaButton(title: loc.t(AirKeysWords.showCode), kind: .secondary, action: flow.showCode)
                    .accessibilityIdentifier("airkeys.film.showCode")
            }
        case .timedOut, .tooLarge, .cannot:
            ByHandFrame(title: loc.t(AirKeysWords.approve), closeLabel: loc.t(AirKeysWords.close),
                        onClose: flow.cancel, idPrefix: "airkeys.ended") {
                Spacer(minLength: Tokens.Space.s16)
                AirKeysLine(text: loc.t(endedKey), id: "airkeys.ended.line")
                Spacer(minLength: Tokens.Space.s16)
                if flow.step == .timedOut {
                    VelaButton(title: loc.t(AirKeysWords.startAgain), kind: .primary, action: flow.begin)
                        .accessibilityIdentifier("airkeys.ended.startAgain")
                }
                VelaButton(title: loc.t(AirKeysWords.close), kind: .secondary, action: flow.cancel)
                    .accessibilityIdentifier("airkeys.ended.close")
            }
        }
    }

    private var endedKey: String {
        switch flow.step {
        case .timedOut: AirKeysWords.timedOut
        case .tooLarge: AirKeysWords.tooLarge
        default: AirKeysWords.cannot
        }
    }
}

/// The request as a code, with who is asked and the digits the phone shows.
struct AirKeysCodeScreen: View {
    @Environment(\.theme) private var theme
    @Environment(\.scenePhase) private var phase
    let loc: Loc
    @Bindable var flow: AirKeysApproval

    private var who: String {
        loc.t(AirKeysWords.account, vars: ["index": String(flow.request.account.index)])
    }

    var body: some View {
        ByHandFrame(title: loc.t(AirKeysWords.askLine, vars: ["account": who]),
                    closeLabel: loc.t(AirKeysWords.cancel), onClose: flow.cancel,
                    sub: flow.request.account.address, idPrefix: "airkeys.code") {
            ZStack {
                LumenGeometry.ink.color
                if let sender = flow.sender {
                    // A new request is a new code view.
                    LumenCodeView(sender: sender)
                        .id(flow.pending?.id)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipShape(RoundedRectangle(cornerRadius: Tokens.Radius.r16))
            .accessibilityElement()
            .accessibilityLabel(loc.t(AirKeysWords.codeLabel))
            .accessibilityIdentifier("airkeys.code.code")
            if let digits = flow.pending?.digits {
                HStack(alignment: .firstTextBaseline, spacing: Tokens.Space.s8) {
                    Text(verbatim: loc.t(AirKeysWords.digitsLabel))
                        .typeRole(Typography.rowSub)
                        .foregroundStyle(theme.fgMuted)
                    Text(verbatim: digits)
                        .typeRole(LumenGeometry.digits)
                        .foregroundStyle(theme.fgBase)
                        .accessibilityIdentifier("airkeys.code.digits")
                }
                .accessibilityElement(children: .combine)
            }
            Picker(loc.t(AirKeysWords.speed), selection: Binding(get: { flow.speed }, set: { flow.setSpeed($0) })) {
                ForEach(AirKeysSpeedChoice.all, id: \.self) { speed in
                    Text(verbatim: loc.t(AirKeysWords.speedName(speed))).tag(speed)
                }
            }
            .pickerStyle(.segmented)
            .accessibilityIdentifier("airkeys.code.speed")
            VelaButton(title: loc.t(AirKeysWords.scanAnswer), kind: .primary, action: flow.scanAnswer)
                .accessibilityIdentifier("airkeys.code.scanAnswer")
        }
        // The phone films the code from close by: the screen stays on and as
        // bright as it goes while it is up (SignThis's rule).
        .onAppear { KeepBright.hold() }
        .onDisappear { KeepBright.release() }
        .onChange(of: phase) { _, now in
            if now == .active { KeepBright.hold() } else if now == .background { KeepBright.release() }
        }
    }
}

// MARK: - Scan AirKeys

struct AirKeysScanScreen: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    @Bindable var flow: AirKeysScan
    let camera: CameraScanner?

    var body: some View {
        if let found = flow.found {
            ByHandFrame(title: loc.t(AirKeysWords.pickTitle), closeLabel: loc.t(AirKeysWords.cancel),
                        onClose: flow.close, idPrefix: "airkeys.pick") {
                ScrollView {
                    VStack(spacing: Tokens.Space.s8) {
                        ForEach(found, id: \.self) { account in
                            Button { flow.pick(account) } label: { row(account) }
                                .buttonStyle(.plain)
                                .accessibilityIdentifier("airkeys.pick.\(account.index)")
                        }
                    }
                }
            }
        } else {
            ByHandFrame(title: loc.t(AirKeysWords.scanTitle), closeLabel: loc.t(AirKeysWords.cancel),
                        onClose: flow.close, sub: nil, idPrefix: "airkeys.scan") {
                AirKeysLine(text: loc.t(AirKeysWords.scanLine), id: "airkeys.scan.line", muted: true)
                AirKeysFilmView(
                    loc: loc, camera: camera, deniedKey: AirKeysWords.cameraCode, droppedKey: flow.droppedKey,
                    onFile: { flow.filmed($0) }, onRefused: flow.refusedUnread
                )
            }
        }
    }

    private func row(_ account: AirKeysAccount) -> some View {
        HStack(spacing: Tokens.Space.s12) {
            Text(verbatim: loc.t(AirKeysWords.account, vars: ["index": String(account.index)]))
                .typeRole(Typography.rowTitle)
                .foregroundStyle(theme.fgBase)
            Spacer(minLength: Tokens.Space.s8)
            Text(verbatim: MsWords.short(account.address))
                .typeRole(Typography.monoSmall)
                .foregroundStyle(theme.fgMuted)
        }
        .padding(.horizontal, Tokens.Space.s16)
        .frame(maxWidth: .infinity, minHeight: Tokens.Space.s48)
        .background(RoundedRectangle(cornerRadius: Tokens.Radius.r12).fill(theme.bgSunken))
        .contentShape(Rectangle())
    }
}

/// One centred line.
private struct AirKeysLine: View {
    @Environment(\.theme) private var theme
    let text: String
    let id: String
    var muted = false

    var body: some View {
        Text(verbatim: text)
            .typeRole(muted ? Typography.rowSub : Typography.body)
            .foregroundStyle(muted ? theme.fgMuted : theme.fgBase)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity)
            .accessibilityIdentifier(id)
    }
}

// MARK: - The camera

/// The picture and the line under it, for either flow. The camera opens
/// when this appears — always on the person's press, which put its screen
/// up — and closes when it goes, when the app goes to the background, and
/// when the file is taken (its screen goes). SignThis's filming screen's
/// rules, on the same camera owner and the same reader type
/// (`SignThisFilm`), with the AirKeys reader (`airkeysReceiver`).
struct AirKeysFilmView: View {
    @Environment(\.theme) private var theme
    @Environment(\.scenePhase) private var phase
    let loc: Loc
    let camera: CameraScanner?
    /// What a refused camera is needed for: the answer, or the code.
    let deniedKey: String
    /// Why the last file was dropped, or `nil`.
    let droppedKey: String?
    /// A file read whole: `true` when it was taken.
    let onFile: (Data) -> Bool
    /// A transfer over the limit, refused unread.
    let onRefused: () -> Void
    /// A gallery board's: the camera refused, without a camera.
    var boardRefusal: CameraScanner.Refusal?
    @State private var film = SignThisFilm(receiver: airkeysReceiver(abilities: lumenCameraAbilitiesUnknown()))
    @State private var up = false

    private var refusal: CameraScanner.Refusal? {
        if let boardRefusal { return boardRefusal }
        #if DEBUG
        // The live proof's screenshot of a refused camera (a simulator has none to refuse).
        if let forced = AirKeysProbe.refusal { return forced }
        #endif
        if film.fed { return nil }
        guard let camera else { return .unavailable }
        return camera.lumenRefusal
    }

    var body: some View {
        // The picture is laid in the box, never sizes it.
        theme.bgSunken
            .overlay { picture }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .clipShape(RoundedRectangle(cornerRadius: Tokens.Radius.r16))
            .accessibilityIdentifier("airkeys.film.camera")
        SignThisFilmStatus(loc: loc, said: droppedKey, progress: film.progress,
                           refusedKey: AirKeysWords.notAnswer, readingKey: AirKeysWords.reading, slowerTip: false)
            .task { await open() }
            .onDisappear { close() }
            .onChange(of: phase) { _, now in
                // B28: the camera closes when the person leaves the app, and
                // opens again on return (Settings may have granted it).
                if now == .background {
                    camera?.stopLumen()
                } else if now == .active, up {
                    Task { await openCamera() }
                }
            }
            .onChange(of: film.progress.refused) { _, refused in
                if refused { onRefused() }
            }
    }

    @ViewBuilder private var picture: some View {
        if let picture = film.picture {
            Image(decorative: picture, scale: 1)
                .resizable()
                .scaledToFill()
        } else if let refusal {
            refused(refusal)
        } else if let camera, camera.lumenRunning {
            CameraPreviewView(session: camera.session)
        }
    }

    /// The camera cannot be used: why, and the one way to it there is
    /// (iOS asks once; refused, only this app's Settings page can grant it).
    private func refused(_ refusal: CameraScanner.Refusal) -> some View {
        VStack(spacing: Tokens.Space.s16) {
            Text(verbatim: loc.t(Self.sentence(refusal, deniedKey: deniedKey)))
                .typeRole(Typography.body)
                .foregroundStyle(theme.fgBase)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("airkeys.film.refused")
            if let label = refusal.actionLabel(loc) {
                VelaButton(title: label, kind: .primary) {
                    guard let url = URL(string: UIApplication.openSettingsURLString) else { return }
                    UIApplication.shared.open(url)
                }
                .fixedSize()
                .accessibilityIdentifier("airkeys.film.openSettings")
            }
        }
        .padding(Tokens.Space.s24)
    }

    static func sentence(_ refusal: CameraScanner.Refusal, deniedKey: String) -> String {
        switch refusal {
        case .denied, .restricted: deniedKey
        case .noCamera: AirKeysWords.noCamera
        case .unavailable: AirKeysWords.cameraFailed
        }
    }

    private func open() async {
        up = true
        film.onFile = { _, bytes in
            // Taken: the flow moves on and this screen goes (the camera with it).
            _ = onFile(bytes)
        }
        #if DEBUG
        LumenDebugFeed.target = film
        #endif
        guard boardRefusal == nil else { return }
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
