//
//  R10FollowUpTests.swift
//  VelaWalletTests
//
//  The round-10 follow-ups this shell sends and draws — each a send or a
//  draw, through the real
//  core:
//
//  - the incoming scan: `interacting {on}` holds a due scan until `off`;
//    `refreshed` reads the store and scans; `sent` scans alone;
//  - keys: the record's own key names and the account's name beside them —
//    a key row never takes the account's name ("Interleave");
//  - Send: `tokens_failed_key` drawn with "Try again" and no alert; `left`.
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct R10FollowUpTests {

    private let loc = Loc(overrideTag: "en", preferredLanguages: [])
    private let golden = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"

    // MARK: - The incoming scan's quiet periods

    private func presence(_ now: Double) -> [String: Any] {
        ["visible": true, "since_interaction_ms": 0, "now_ms": now]
    }

    private func ops(_ answer: [String: Any]) -> [String] {
        (answer["effects"] as? [[String: Any]] ?? []).compactMap { ($0["operation"] as? [String: Any])?["type"] as? String }
    }

    /// A feed following the cadence whose hand-off scan has landed quiet:
    /// the next scan is armed.
    private func armedFeed() throws -> (ActivityFeedCore, FeedNextScanWire) {
        let core = ActivityFeedCore()
        let switched = try CoreJSON.object(core.dispatch(eventJson: CoreJSON.string(["type": "account_switched", "address": golden])))
        _ = try core.dispatch(eventJson: CoreJSON.string(["type": "presence_changed", "presence": presence(1_000), "change": "started"]))
        let effects = switched["effects"] as? [[String: Any]] ?? []
        let scan = try #require(effects.first { ($0["operation"] as? [String: Any])?["type"] as? String == "scan_incoming_transfers" })
        _ = try core.resolveEffect(effectId: try #require((scan["id"] as? NSNumber)?.uint64Value),
                                   resultJson: CoreJSON.string(["type": "sync_completed", "new_count": 0]))
        let view = try CoreJSON.decode(FeedViewWire.self, from: try CoreJSON.object(core.view()))
        return (core, try #require(view.nextScan))
    }

    /// The list moving under a finger holds the scan that comes due; the
    /// list settling runs it — the event as `ActivityStore.scrolling` sends it.
    @Test func aScanDueWhileTheListMovesWaitsForItToSettle() throws {
        let (core, next) = try armedFeed()
        _ = try core.dispatch(eventJson: CoreJSON.string(["type": "interacting", "on": true, "presence": presence(2_000)]))
        let held = try CoreJSON.object(core.dispatch(eventJson: CoreJSON.string(
            ["type": "scan_due", "seq": next.seq, "presence": presence(16_000)]
        )))
        #expect(!ops(held).contains("scan_incoming_transfers"), "no scan in a gesture's way: \(ops(held))")
        let settled = try CoreJSON.object(core.dispatch(eventJson: CoreJSON.string(
            ["type": "interacting", "on": false, "presence": presence(17_000)]
        )))
        #expect(ops(settled).contains("scan_incoming_transfers"), "the held scan runs at off: \(ops(settled))")
    }

    /// A pull to refresh reads the store and scans; a send scans alone.
    @Test func aPullReadsAndScansAndASendScans() throws {
        let (core, _) = try armedFeed()
        let pulled = try CoreJSON.object(core.dispatch(eventJson: CoreJSON.string(
            ["type": "presence_changed", "presence": presence(3_000), "change": "refreshed"]
        )))
        #expect(ops(pulled).contains("read_tx_store"), "\(ops(pulled))")
        let (sentCore, _) = try armedFeed()
        let sent = try CoreJSON.object(sentCore.dispatch(eventJson: CoreJSON.string(
            ["type": "presence_changed", "presence": presence(3_000), "change": "sent"]
        )))
        #expect(ops(sent).contains("scan_incoming_transfers"), "\(ops(sent))")
        #expect(!ops(sent).contains("read_tx_store"), "the send's record re-reads the store itself")
    }

    /// The pull, the send and the lists moving are what the screens say —
    /// not the old tick.
    @Test func theScreensSayRefreshedSentAndScrolling() throws {
        let root = try source("App/RootView.swift")
        #expect(root.contains("activity.refreshed()"))
        #expect(!root.contains("activity.focusTick()"))
        #expect(root.contains("activity.sent(userOpHash:"))
        #expect(root.contains(#"activity.scrolling("history", $0)"#))
        #expect(root.contains(#"activity.scrolling("home", $0)"#))
        #expect(try source("App/AppGraph.swift").contains("activityStore?.sent(userOpHash:"))
    }

    // MARK: - Keys are not accounts

    /// The owner's "Interleave" first key: the account's name came in as key
    /// 0's label. Each key now goes by its own name.
    @Test func noKeyRowTakesTheAccountsName() async throws {
        let store = AccountStore(defaults: UserDefaults(suiteName: UUID().uuidString)!)
        func key(_ n: Int, _ name: String) -> [String: Any] {
            ["credential_id": "cred-\(n)", "public_key_hex": "04" + String(repeating: "\(n)\(n)", count: 64),
             "name": name, "transports": "internal"]
        }
        await store.saveAccount([
            "id": "cred-1", "address": golden, "name": "Interleave",
            "created_at_iso": "2026-01-01T00:00:00Z",
            "public_key_hex": "04" + String(repeating: "11", count: 64),
            "keys": [key(1, "Parallel One"), key(2, "Parallel Two"), key(3, "Interleave")],
        ])
        let device = await WalletKeys.deviceKeys(of: golden, in: SendAccountPort(accounts: store))
        #expect(device.map(\.name) == ["Parallel One", "Parallel Two", "Interleave"])
        let rows = WalletKeys(ethCall: { _, _, _ in nil })
            .deviceOnly(accountName: "Interleave", device: device, signInCredential: "").rows
        #expect(rows.map(\.key.name) == ["Parallel One", "Parallel Two", ""],
                "a key labelled with the account's name is labelled with nothing (\"Key 3\")")
        #expect(try source("App/RootView.swift").contains("accountName: accountName"))
    }

    // MARK: - Send

    private func sendView(_ extra: [String: Any]) throws -> SendViewWire {
        var json: [String: Any] = try CoreJSON.object(SendCore().view())
        for (key, value) in extra { json[key] = value }
        return try CoreJSON.decode(SendViewWire.self, from: json)
    }

    /// A list that could not be read says so on the picker, with "Try
    /// again" — never "nothing held".
    @Test func aFailedTokenListIsThePickersOwnState() throws {
        let base = SendPickModel(
            header: FlowHeaderModel(title: "Send", backLabel: ""), searchPlaceholder: "", filters: [], rows: [],
            cta: SendCtaModel(label: "", accent: false)
        )
        let failed = SendLive.pick(try sendView(["tokens_failed_key": "send.tokensUnavailable", "loading": false]),
                                   on: base, loc: loc)
        #expect(failed.empty == loc.t("send.tokensUnavailable"))
        #expect(failed.retry == loc.t("common.tryAgain"))
        let fine = SendLive.pick(try sendView(["loading": false]), on: base, loc: loc)
        #expect(fine.retry == nil)
        #expect(fine.empty == loc.t("send.noTokensWithBalance"))
    }

    /// The core's `load_tokens_failed` alert is for a shell that does not
    /// draw the state; this one does, and leaving Send says `left`.
    @Test func theFailedListRaisesNoAlertAndLeavingSaysLeft() throws {
        let store = try source("Features/Send/SendStore.swift")
        #expect(store.contains(#"kind["type"] as? String != "load_tokens_failed""#))
        #expect(store.contains(#"dispatch(["type": "retry_tokens"])"#))
        #expect(store.contains(#"dispatch(["type": "left"])"#))
        #expect(try source("App/RootView.swift").contains("if was, !open { send.left() }"))
    }

    // MARK: - Plumbing

    private func source(_ path: String) throws -> String {
        try String(contentsOf: URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("VelaWallet/\(path)"), encoding: .utf8)
    }
}
