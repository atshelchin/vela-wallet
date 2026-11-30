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
        default:
            outcome = "unknown probe \(kind)"
        }
        write(outcome)
    }

    private static func write(_ line: String) {
        print("[vela-signthis-probe] \(line)")
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            try? Data((line + "\n").utf8).write(to: dir.appendingPathComponent("signthis-probe.txt"))
        }
    }
}

#endif
