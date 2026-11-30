//
//  SignThisProbe.swift
//  VelaWallet
//
//  DEBUG ONLY. Spec 110's live proof on a simulator: `VELA_SIGNTHIS_PROBE`
//  starts one signature or ceremony through the very functions the app's
//  screens end in — the spine's `signMessage` for a site's message or typed
//  data, the SignThis signer's `ceremony` for creating a passkey or signing
//  in — so a harness can load the address the app opened
//  (`Documents/signthis-last-url.txt`) in a desktop browser with a virtual
//  authenticator and hand the answer link back with `simctl openurl`. The
//  outcome is written to `Documents/signthis-probe.txt`. `…:camera` takes a
//  ceremony by hand, as a code; an account set to the extension shows its
//  code by itself, and the harness films it (`LumenDebugFeed`). Nothing here
//  is in a release build.
//

#if DEBUG

import Foundation
import SwiftUI
import UIKit
import VelaCore

@MainActor
enum SignThisProbe {
    /// Once per launch: a full-screen cover going (the code's screen) shows
    /// the root view again, and its `.task` runs again.
    private static var ran = false

    static func runIfAsked(spine: UserOpSpine, signer: SignThisPort?, accounts: AccountStore) async {
        guard let asked = ProcessInfo.processInfo.environment["VELA_SIGNTHIS_PROBE"], !asked.isEmpty, !ran else { return }
        ran = true
        // `create:camera`: the ceremony's card answers "Use a computer
        // instead" (`SignThisSigner.probeWay`); the kind is before the colon.
        let kind = String(asked.split(separator: ":").first ?? "")
        // Spec 110 S3: the by-hand screens' presses, pasteboard and camera
        // frames, from files (`LumenDebugFeed`).
        LumenDebugFeed.signer = signer as? SignThisSigner
        LumenDebugFeed.startPolling()
        try? await Task.sleep(nanoseconds: 3_000_000_000)
        // A simulator asks "Open in …?" before it hands a `simctl openurl` to
        // the app, and nothing here can press it: the harness may instead drop
        // the answer link in `Documents/signthis-deliver.txt`, and it is handed
        // to the very door the system's delivery ends in (`openLink` →
        // `SignThisAnswers.deliver`).
        let poll = Task { @MainActor in
            guard let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
            let file = dir.appendingPathComponent("signthis-deliver.txt")
            while !Task.isCancelled {
                if let text = try? String(contentsOf: file, encoding: .utf8),
                   let url = URL(string: text.trimmingCharacters(in: .whitespacesAndNewlines)) {
                    try? FileManager.default.removeItem(at: file)
                    print("[vela-signthis-probe] delivering a link of \(text.count) chars: handled \(SignThisAnswers.shared.deliver(url))")
                }
                try? await Task.sleep(nanoseconds: 500_000_000)
            }
        }
        defer { poll.cancel() }
        let outcome: String
        switch kind {
        case "message", "typed":
            guard let account = (await accounts.loadAccounts()).first?["address"] as? String else {
                write("no account"); return
            }
            let method = kind == "message" ? "personal_sign" : "eth_signTypedData_v4"
            let params: [Any] = kind == "message"
                ? ["0x" + Data("Hello from the iOS SignThis proof".utf8).map { String(format: "%02x", $0) }.joined(), account]
                : [account, CoreJSON.string([
                    "types": [
                        "EIP712Domain": [["name": "name", "type": "string"], ["name": "version", "type": "string"],
                                         ["name": "chainId", "type": "uint256"]],
                        "Mail": [["name": "from", "type": "string"], ["name": "contents", "type": "string"]],
                    ],
                    "primaryType": "Mail",
                    "domain": ["name": "iOS proof", "version": "1", "chainId": 1],
                    "message": ["from": "the iOS SignThis proof", "contents": "Hello, typed data"],
                ])]
            let paramsJson = (try? JSONSerialization.data(withJSONObject: params)).map { String(decoding: $0, as: UTF8.self) } ?? "[]"
            guard let original = signMessageHash(method: method, paramsJson: paramsJson) else {
                write("no hash"); return
            }
            do {
                let signature = try await spine.signMessage(
                    chainId: 1, account: account, originalHash: original,
                    asked: UserOpSpine.Asked(method: method, paramsJson: paramsJson,
                                             origin: "https://proof.example", seenByBrowser: true)
                )
                outcome = "signed \(kind): \(signature.prefix(18))… (\((signature.count - 2) / 2) bytes)"
            } catch let refused as UserOpSpine.Refused {
                outcome = "refused \(kind): \(refused.failure)"
            } catch {
                outcome = "failed \(kind): \(error)"
            }
        case "create", "signin":
            guard let signer else { write("no signer"); return }
            let operation: [String: Any] = kind == "create"
                ? ["type": "register_passkey", "name": "iOS SignThis E2E", "method": "platform", "exclude_credential_ids": []]
                : ["type": "authenticate_passkey", "method": "platform"]
            switch await signer.ceremony(
                operationJson: CoreJSON.string(operation), walletName: kind == "create" ? "iOS SignThis E2E" : "",
                registry: "", deployment: nil, memberChallenge: nil, memberKey: nil
            ) {
            case .registered(let json): outcome = "registered: \(json.prefix(160))…"
            case .asserted(let json): outcome = "asserted: \(json.prefix(160))…"
            case .failed(let failureKind, let message): outcome = "failed \(kind): \(failureKind) \(message ?? "")"
            }
        case "elume":
            guard let account = (await accounts.loadAccounts()).first?["address"] as? String else {
                write("no account"); return
            }
            // Not the view's task: the probe's own screens cover the root view,
            // which cancels its `.task`.
            await Task { @MainActor in await ElumeProbe.run(account: account, spine: spine) }.value
            outcome = "elume: steps done"
        default:
            outcome = "unknown probe \(kind)"
        }
        write(outcome)
    }

    static func write(_ line: String) {
        print("[vela-signthis-probe] \(line)")
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            try? Data((line + "\n").utf8).write(to: dir.appendingPathComponent("signthis-probe.txt"))
        }
    }
}

/// Spec 110 step 7's live proof on a simulator (`VELA_SIGNTHIS_PROBE=elume`,
/// `VELA_ELUME_SITE` a local Elume): each step runs when the harness names it
/// in `Documents/elume-go.txt`, through the functions the app's presses end
/// in — `ElumeLink.signInInPress` ("Explain with Elume"), the sheet's arm and
/// the spine's `signMessage` (the press that hands a request to SignThis),
/// `ElumeLink.disconnect` (Settings' Disconnect) — and its result is written
/// to `Documents/elume-done.txt`. Production views are put on screen over
/// the live state for the harness's screenshots.
@MainActor
enum ElumeProbe {
    private static var shown: UIViewController?

    static func run(account: String, spine: UserOpSpine) async {
        guard let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        let go = dir.appendingPathComponent("elume-go.txt")
        let loc = Loc(overrideTag: ProcessInfo.processInfo.environment["VELA_LANG"], preferredLanguages: [])
        while true {
            var step = ""
            for _ in 0..<3600 {
                // A file still being written reads empty: read it again.
                if let text = try? String(contentsOf: go, encoding: .utf8),
                   !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    try? FileManager.default.removeItem(at: go)
                    step = text.trimmingCharacters(in: .whitespacesAndNewlines)
                    break
                }
                try? await Task.sleep(nanoseconds: 250_000_000)
            }
            if step.isEmpty || step == "end" { return }
            let result = await perform(step, account: account, spine: spine, loc: loc, dir: dir)
            SignThisDebug.log("elume probe: \(step) → \(result)")
            try? Data("\(step): \(result)\n".utf8).write(to: dir.appendingPathComponent("elume-done.txt"))
        }
    }

    private static func perform(_ step: String, account: String, spine: UserOpSpine, loc: Loc, dir: URL) async -> String {
        let link = ElumeLink.shared
        let explain = ElumeExplain.shared
        await hide()
        SignThisDebug.log("elume probe: \(step) …")
        let parts = step.split(separator: ":").map(String.init)
        switch parts.first ?? "" {
        case "state":
            return "site \(link.site); label \(ElumeLink.label); keychain \(KeychainTokenVault.available); "
                + "signed in \(link.signedIn(account))"
        case "offer":
            // The short sheet before the press, as the account stands now.
            explain.reset("probe-offer")
            await show(SigningSheet(model: sheet(loc), elume: ElumeBlockModel.live(
                surface: .form, account: account, requestId: "probe-offer", loc: loc)), loc: loc)
            return "offer shown (signed in \(link.signedIn(account)))"
        case "signin":
            let outcome: ElumeSignInOutcome = await withCheckedContinuation { done in
                guard link.signInInPress(account, done: { done.resume(returning: $0) }) else {
                    return done.resume(returning: .failed("not started"))
                }
            }
            if let credential = link.credential(account) {
                // The harness checks the token at Elume after Disconnect.
                try? Data(credential.utf8).write(to: dir.appendingPathComponent("elume-credential.json"))
            }
            await show(SigningSheet(model: sheet(loc), elume: ElumeBlockModel.live(
                surface: .form, account: account, requestId: "probe-offer", loc: loc)), loc: loc)
            return "\(outcome)"
        case "message":
            let id = parts.count > 1 ? parts[1] : "m"
            explain.reset("probe-\(id)")
            explain.arm(account: account, requestId: "probe-\(id)")
            let method = "personal_sign"
            let params = ["0x" + Data("Explain this, Elume (iOS proof \(id))".utf8).map { String(format: "%02x", $0) }.joined(), account]
            let paramsJson = (try? JSONSerialization.data(withJSONObject: params)).map { String(decoding: $0, as: UTF8.self) } ?? "[]"
            guard let original = signMessageHash(method: method, paramsJson: paramsJson) else { return "no hash" }
            let signed: String
            do {
                let signature = try await spine.signMessage(
                    chainId: 1, account: account, originalHash: original,
                    asked: UserOpSpine.Asked(method: method, paramsJson: paramsJson,
                                             origin: "https://proof.example", seenByBrowser: true)
                )
                signed = "signed (\((signature.count - 2) / 2) bytes)"
            } catch {
                signed = "not signed: \(error)"
            }
            for _ in 0..<600 where explain.waiting { try? await Task.sleep(nanoseconds: 250_000_000) }
            await show(SigningSheet(model: sheet(loc), elume: ElumeBlockModel.live(
                surface: .form, account: account, requestId: "probe-\(id)", loc: loc)), loc: loc)
            var words = ""
            if case .shown(let plain, let lines, let warnings, _)? = explain.outcome {
                words = " | plain [\(plain?.grade.rawValue ?? "-")] \(plain?.text ?? "-") | "
                    + lines.map { "[\($0.grade.rawValue)] \($0.text)" }.joined(separator: " | ") + " | watch \(warnings)"
            }
            return "\(signed); elume \(explain.outcome.map(ElumeExplain.describe) ?? "nothing")\(words)"
        case "settings":
            await show(VStack(alignment: .leading) {
                ElumeSettingsRow(address: account, loc: loc)
                Spacer()
            }.padding(Tokens.Layout.screenPaddingX), loc: loc)
            try? await Task.sleep(nanoseconds: 3_000_000_000)
            let view = await link.account(account)
            return "plan \(view?.plan ?? "none"), points \(view?.pointsLeft.map(String.init) ?? "-")"
        case "disconnect":
            let told = await link.disconnect(account)
            return "removed at Elume \(told); kept here \(link.credential(account) != nil)"
        default:
            return "unknown step"
        }
    }

    /// The short sheet a site's message gets (the gallery's fixture).
    private static func sheet(_ loc: Loc) -> SigningModel {
        var model = SigningFixtures.build(.cs19, loc: loc)
        model.signthis = true
        model.confirmAsButton = true
        model.confirmButtonLabel = loc.t("componentsUi.signing.signthis.open")
        model.closeLabel = loc.t("onboarding.common.close")
        return model
    }

    private static func show(_ view: some View, loc: Loc) async {
        await hide()
        guard let presenter = SignThisScreen.topmost else { return }
        let host = UIHostingController(rootView: view.themed(.light))
        host.modalPresentationStyle = .fullScreen
        shown = host
        presenter.present(host, animated: false)
        try? await Task.sleep(nanoseconds: 1_000_000_000)
    }

    private static func hide() async {
        guard let host = shown else { return }
        shown = nil
        (host.presentingViewController ?? host).dismiss(animated: false)
        try? await Task.sleep(nanoseconds: 500_000_000)
    }
}

#endif
