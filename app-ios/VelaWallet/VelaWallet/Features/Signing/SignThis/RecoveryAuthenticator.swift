//
//  RecoveryAuthenticator.swift
//  VelaWallet
//
//  Spec 110 D14, D15, B14: in Recovery mode a signature is made in the app,
//  for the recovery rpId, by the core's own authenticator — a phone by hybrid
//  (the caBLE QR, `HybridCeremony`) or a security key over USB-C
//  (`SmartCardCtapCeremony`) — never by the system's passkey API, never by
//  "This device". A key that lives on this device is asked from the phone the
//  same passkey is on (hybrid).
//
//  The onboarding flows have their own prompts (`OnboardingModel`); this is
//  the same ceremony for a signature made from the wallet (a send, a site's
//  request, a multisig approval): its QR, PIN, touch and insert prompts are
//  put on screen over whatever is up, the signing sheet included.
//

import SwiftUI
import UIKit
import VelaCore

@MainActor
final class RecoveryAuthenticator {
    private let loc: Loc
    private let passkey = PasskeyExecutor()
    private let model = RecoveryPromptModel()
    private var host: UIViewController?

    init(loc: Loc) {
        self.loc = loc
        let bridge = RecoveryPromptBridge(model: model)
        passkey.words = { [loc] key in loc.t(key) }
        passkey.smartCard = SmartCardCtapCeremony(prompts: bridge)
        passkey.hybrid = HybridCeremony(prompts: bridge) { [weak self] payload, _ in
            self?.model.qr = payload
            self?.refresh()
        }
        model.onChange = { [weak self] in self?.refresh() }
        model.cancelCable = { [weak self] in self?.passkey.hybrid?.cancel() }
    }

    /// One assertion over `challenge` for `rpId`, by the key `credentialIdHex`
    /// that lives where `method` says.
    func assert(challenge: Data, credentialIdHex: String?, method: KeyMethod, rpId: String) async throws -> Assertion {
        defer {
            model.clear()
            refresh()
        }
        return try await passkey.assert(
            challenge: challenge, credentialIdHex: credentialIdHex, method: method, rpId: rpId
        )
    }

    /// The prompt sheet is up exactly while there is something to say.
    private func refresh() {
        if model.showing {
            guard host == nil, let presenter = Self.presenter else { return }
            let scheme: ColorScheme = presenter.traitCollection.userInterfaceStyle == .dark ? .dark : .light
            let sheet = UIHostingController(rootView: RecoveryPromptSheet(loc: loc, model: model).themed(scheme))
            sheet.modalPresentationStyle = .pageSheet
            sheet.isModalInPresentation = true
            host = sheet
            presenter.present(sheet, animated: true)
        } else if let host {
            self.host = nil
            host.presentingViewController?.dismiss(animated: true)
        }
    }

    private static var presenter: UIViewController? {
        SignThisScreen.topmost
    }
}

@MainActor
@Observable
final class RecoveryPromptModel {
    var pin: OnboardingModel.PendingPin?
    var pick: OnboardingModel.PendingWalletPick?
    var touch: OnboardingModel.UsbTouch?
    var insert: OnboardingModel.PendingInsertKey?
    var qr: String?
    @ObservationIgnored var onChange: () -> Void = {}
    @ObservationIgnored var cancelCable: () -> Void = {}

    var showing: Bool { pin != nil || pick != nil || touch != nil || insert != nil || qr != nil }

    func clear() {
        pin = nil
        pick = nil
        touch = nil
        insert = nil
        qr = nil
    }

    func changed() { onChange() }
}

/// The CTAP host's callbacks (on the ceremony's thread) to the prompts on the
/// main actor and back, as `OnboardingModel`'s bridge does.
private final class RecoveryPromptBridge: SmartCardCtapCeremony.Prompts, @unchecked Sendable {
    private weak var model: RecoveryPromptModel?

    init(model: RecoveryPromptModel) { self.model = model }

    private final class Box<T>: @unchecked Sendable {
        var value: T
        init(_ value: T) { self.value = value }
        nonisolated deinit {}
    }

    func askPin(product: String, retries: Int, isRetry: Bool) -> String? {
        let semaphore = DispatchSemaphore(value: 0)
        let box = Box<String?>(nil)
        Task { @MainActor [weak model] in
            guard let model else { semaphore.signal(); return }
            model.pin = OnboardingModel.PendingPin(product: product, retries: retries, isRetry: isRetry) { pin in
                model.pin = nil
                model.changed()
                box.value = pin
                semaphore.signal()
            }
            model.changed()
        }
        semaphore.wait()
        return box.value
    }

    func askWhichWallet(_ choices: [CtapCredentialChoice]) -> Int? {
        let semaphore = DispatchSemaphore(value: 0)
        let box = Box<Int?>(nil)
        Task { @MainActor [weak model] in
            guard let model else { semaphore.signal(); return }
            model.pick = OnboardingModel.PendingWalletPick(choices: choices) { index in
                model.pick = nil
                model.changed()
                box.value = index
                semaphore.signal()
            }
            model.changed()
        }
        semaphore.wait()
        return box.value
    }

    func touchWaiting(kind: String?, product: String) {
        Task { @MainActor [weak model] in
            model?.touch = kind.map { OnboardingModel.UsbTouch(kind: $0, product: product) }
            model?.changed()
        }
    }

    func awaitKeyInsertion(
        probe: @escaping @MainActor () async -> Bool
    ) async -> SmartCardCtapCeremony.KeyInsertion {
        await withCheckedContinuation { continuation in
            Task { @MainActor [weak model] in
                guard let model else { continuation.resume(returning: .cancelled); return }
                let prompt = OnboardingModel.PendingInsertKey { outcome in continuation.resume(returning: outcome) }
                model.insert = prompt
                model.changed()
                while model.insert?.id == prompt.id {
                    if await probe() {
                        if model.insert?.id == prompt.id {
                            model.insert = nil
                            model.changed()
                            prompt.answer(.inserted)
                        }
                        return
                    }
                    try? await Task.sleep(nanoseconds: 800_000_000)
                }
            }
        }
    }
}

struct RecoveryPromptSheet: View {
    let loc: Loc
    @Bindable var model: RecoveryPromptModel

    var body: some View {
        if let pin = model.pin {
            UsbPinSheet(loc: loc, pending: pin, onSubmit: pin.answer)
        } else if let pick = model.pick {
            UsbWalletPickerSheet(loc: loc, pending: pick, onPick: pick.answer)
        } else if let touch = model.touch {
            UsbTouchSheet(loc: loc, touch: touch, onCancel: {
                model.touch = nil
                model.cancelCable()
                model.changed()
            })
        } else if let insert = model.insert {
            UsbInsertKeySheet(loc: loc, onCancel: {
                model.insert = nil
                model.changed()
                insert.answer(.cancelled)
            })
        } else if let qr = model.qr {
            CableQrSheet(loc: loc, payload: qr, chooser: .signIn, onCancel: {
                model.qr = nil
                model.cancelCable()
                model.changed()
            })
        }
    }
}
