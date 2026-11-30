//
//  AirKeysProbe.swift
//  VelaWallet
//
//  DEBUG ONLY. Spec 110 I4's live proof on a simulator: no camera, no hands.
//  `VELA_AIRKEYS_PROBE=1` starts the harness's file polling
//  (`LumenDebugFeed`: `harness-press.txt`, `harness-feed.txt`) and answers
//  these presses — each the very action a button runs, or the event its
//  screen sends:
//
//  - `airkeys.scanAnswer` `airkeys.showCode` `airkeys.cancel`
//    `airkeys.startAgain` `airkeys.speed.<slow|fast|ultra>` `airkeys.pick.<n>`
//    — the AirKeys screens' buttons;
//  - any control marked `harnessPress` (`airkeys.approve`,
//    `airkeys.scanAccounts`, `members.propose`, `review.propose`,
//    `proposal.execute`, …) — its own action;
//  - `ms.create <creator> <other>` (a multisig of a Vela account here and
//    another, one of two, on Gnosis: the create sheet's event), `ms.members` (Settings → Members →
//    Add member of the multisig in front), `ms.more` / `ms.fewer` (the
//    approvals stepper), `ms.send <wei>` (a transfer of the native coin to
//    0x…bEEF, drafted as the send flow drafts one), `ms.proposal` (the
//    newest proposal still open, its sheet), `ms.close`;
//  - `airkeys.refuse.<denied|none|off>` — the filming screens drawn with a
//    refused camera (a simulator has none to refuse);
//  - `airkeys.ask <safe> [large]` — the machine's request for an outside approval as
//    `outside_sign` brings it, for the first account kept, with a fixed
//    SafeTx (no fork needed): the same claim and screens; the outcome is
//    logged instead of reaching a machine that never asked.
//
//  What happened is in `Documents/signthis-log.txt` (`SignThisDebug.log`).
//  A release build has none of this.
//

#if DEBUG

import Foundation
import Observation
import VelaCore

@MainActor
enum AirKeysProbe {
    static weak var hub: MultisigHub?
    private static var ran = false
    /// `airkeys.refuse.<denied|none>`: the filming screens draw this refusal
    /// (a simulator has no camera to refuse), until `airkeys.refuse.off`.
    static var refusal: CameraScanner.Refusal? {
        get { Forced.shared.refusal }
        set { Forced.shared.refusal = newValue }
    }

    /// Observed, so a screen already up redraws.
    @Observable
    final class Forced {
        static let shared = Forced()
        var refusal: CameraScanner.Refusal?
    }

    static func runIfAsked(hub: MultisigHub) {
        guard let asked = ProcessInfo.processInfo.environment["VELA_AIRKEYS_PROBE"], !asked.isEmpty, !ran else { return }
        ran = true
        self.hub = hub
        LumenDebugFeed.startPolling()
        SignThisDebug.log("airkeys probe: ready; kept \(hub.airkeys.kept.all.map { "#\($0.index) \($0.address)" })")
    }

    /// A feed is about to play: the code on screen goes to its camera first,
    /// as "Scan the answer" does.
    static func beforeFeed() {
        if case .approve(let flow)? = hub?.airkeys.screen { flow.scanAnswer() }
    }

    /// `false`: not a word of this probe.
    static func press(_ line: String) -> Bool {
        let parts = line.split(separator: " ").map(String.init)
        guard let word = parts.first, let hub else { return false }
        if HarnessPresses.press(word) {
            SignThisDebug.log("harness: pressed \(word)")
            return true
        }
        let flow: AirKeysApproval? = if case .approve(let f)? = hub.airkeys.screen { f } else { nil }
        let scan: AirKeysScan? = if case .scan(let s)? = hub.airkeys.screen { s } else { nil }
        switch word {
        case "airkeys.scanAnswer": flow?.scanAnswer()
        case "airkeys.showCode": flow?.showCode()
        case "airkeys.cancel": flow?.cancel(); scan?.close()
        case "airkeys.startAgain": flow?.begin()
        case "airkeys.speed.slow": flow?.setSpeed(.slow)
        case "airkeys.speed.fast": flow?.setSpeed(.fast)
        case "airkeys.speed.ultra": flow?.setSpeed(.ultra)
        case "airkeys.timeout": flow?.timedOut()
        case "airkeys.openScan": hub.airkeys.openScan()
        case "airkeys.ask": ask(hub, safe: parts.count > 1 ? parts[1] : "0x4F2083f5fBede34C2714aFfb3105539775f7FE64",
                                large: parts.contains("large"))
        case "airkeys.refuse.denied": refusal = .denied
        case "airkeys.refuse.none": refusal = .noCamera
        case "airkeys.refuse.off": refusal = nil
        case "airkeys.dump": dump(hub)
        case "ms.create" where parts.count == 3: create(hub, creator: parts[1], other: parts[2])
        case "ms.members": members(hub)
        case "ms.more": hub.sendMembers(["type": "step", "by": 1])
        case "ms.fewer": hub.sendMembers(["type": "step", "by": -1])
        case "ms.send": send(hub, wei: parts.count > 1 ? parts[1] : "100000000000000000")
        case "ms.proposal": openProposal(hub)
        case "ms.close": hub.sheet = nil
        default:
            if word.hasPrefix("airkeys.pick."), let n = UInt32(word.dropFirst("airkeys.pick.".count)),
               let account = scan?.found?.first(where: { $0.index == n }) {
                scan?.pick(account)
            } else if word.hasPrefix("airkeys.") || word.hasPrefix("ms.") || word.contains(".") {
                SignThisDebug.log("harness: no control \(word) on screen")
                return true
            } else {
                return false
            }
        }
        SignThisDebug.log("harness: pressed \(line)")
        return true
    }

    // MARK: Without a fork

    /// The machine's request for an outside approval, as `outside_sign`
    /// brings it (`OutsideSessionRequest`), for the first account kept.
    private static func ask(_ hub: MultisigHub, safe: String, large: Bool) {
        guard let account = hub.airkeys.kept.all.first else {
            return SignThisDebug.log("airkeys probe: no account kept")
        }
        let tx: [String: Any] = [
            "to": "0x000000000000000000000000000000000000bEEF", "value": "250000000000000000",
            // `large`: past AirKeys' 1 MiB, which is not shown.
            "data": large ? "0x" + String(repeating: "ab", count: 600_000) : "0x",
            "operation": 0, "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
            "gasToken": "0x0000000000000000000000000000000000000000",
            "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": "7",
        ]
        let hash = "0x" + String(repeating: "0", count: 64)
        let request: [String: Any] = [
            "chainId": 100, "safe": safe, "tx": tx, "safeTxHash": hash,
            "owners": [account.address], "send": NSNull(),
        ]
        hub.airkeys.expect(chainId: 100, safeTxHash: hash, owner: account.address)
        let claimed = hub.airkeys.claim(request) { outcome in
            let approval = outcome["approval"] as? [String: Any]
            SignThisDebug.log("airkeys probe: outcome \(outcome["kind"] as? String ?? "?") "
                              + "\(approval?["owner"] as? String ?? "") \(approval?["signature"] as? String ?? "")")
        }
        SignThisDebug.log("airkeys probe: asked by outside_sign, claimed \(claimed)")
    }

    private static func dump(_ hub: MultisigHub) {
        let entry = hub.membersView["entry"]
        SignThisDebug.log("airkeys probe: kept \(hub.airkeys.kept.all.map { "#\($0.index) \($0.address)" }); "
                          + "entry \(entry?["entry"]?["address"]?.string ?? "-") name \(entry?["name"]?.string ?? "-") "
                          + "kind \(entry?["kind"]?.string ?? "-"); rule \(hub.membersView["stepper"]?["value"]?.int ?? 0) of "
                          + "\(hub.membersView["stepper"]?["n"]?.int ?? 0); can_propose \(hub.membersView["can_propose"]?.bool ?? false); "
                          + "active \(hub.accountsView.active ?? "-"); proposals "
                          + hub.proposalsView.items.map { "\($0.safeTxHash.prefix(10)) \($0.status) \($0.approved)/\($0.threshold)" }.joined(separator: ", "))
    }

    // MARK: With the fork

    /// The create sheet's event: `creator` (a Vela account here) and
    /// `other`, one of two, on Gnosis.
    private static func create(_ hub: MultisigHub, creator: String, other: String) {
        Task { @MainActor in
            await hub.refreshLocal()
            // The sheet's order: a new draft (its salt), the draft, then create.
            hub.send(["type": "new_draft"])
            try? await Task.sleep(nanoseconds: 1_000_000_000)
            hub.send(["type": "draft", "owners": [creator, other], "threshold": 1, "name": "AirKeys iOS"])
            try? await Task.sleep(nanoseconds: 1_500_000_000)
            hub.send(["type": "create", "choice": [
                "owners": [creator, other], "threshold": 1, "name": "AirKeys iOS", "chain_id": 100,
                "creator": creator, "members": [String: Any](),
            ]])
            let made = await hub.accounts.until(timeout: 300) { view -> String? in
                guard let create = MultisigMachine.decode(MsAccountsView.self, from: view)?.create else { return nil }
                if let address = create.address { return address }
                guard create.phase == .failed || create.phase == .cancelled else { return nil }
                return "failed: \(create.refused ?? create.error ?? create.phase.rawValue)"
            }
            SignThisDebug.log("airkeys probe: created \(made ?? "nothing")")
            if let made, made.hasPrefix("0x") { hub.activate(made) }
        }
    }

    private static func members(_ hub: MultisigHub) {
        guard let address = hub.accountsView.active else { return SignThisDebug.log("airkeys probe: no multisig in front") }
        hub.sheet = .members(address: address)
        Task { @MainActor in
            await hub.showMembers(address)
            try? await Task.sleep(nanoseconds: 1_500_000_000)
            hub.sendMembers(["type": "compose", "compose": ["kind": "add"]])
        }
    }

    private static func send(_ hub: MultisigHub, wei: String) {
        guard let address = hub.accountsView.active else { return SignThisDebug.log("airkeys probe: no multisig in front") }
        Task { @MainActor in
            let settled = await hub.propose(chainId: 100, proposal: [
                "kind": "transfers",
                "transfers": [["to": "0x000000000000000000000000000000000000bEEF", "token": NSNull(), "amount": wei]],
            ], address: address)
            SignThisDebug.log("airkeys probe: proposed: \(settled?.kind ?? "nothing") \(settled.map { "\($0)" } ?? "")")
        }
    }

    private static func openProposal(_ hub: MultisigHub) {
        guard let item = hub.proposalsView.items.filter({ $0.status != "done" }).max(by: { $0.createdMs < $1.createdMs })
        else { return SignThisDebug.log("airkeys probe: no open proposal") }
        hub.sheet = .proposal(chainId: item.chainId, safeTxHash: item.safeTxHash)
        SignThisDebug.log("airkeys probe: opened \(item.safeTxHash) (\(item.approved)/\(item.threshold), \(item.status))")
    }
}

#endif
