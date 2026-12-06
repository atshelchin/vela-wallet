//
//  R16LeftoversTests.swift
//  VelaWalletTests
//
//  Round 16 leftovers on iOS (the core's commit "every press over no figure
//  signs nothing; busy on the sheet; failures are kinds; Activity names
//  unread networks; one 'Updated' answer"):
//
//  - Item 5: Activity says which networks the incoming scan could not read
//    (`TrustView.unread_chains` → `sync_completed.unread_chains` →
//    `FeedView.unread_key`): over the rows, or in the empty state's place.
//  - Item 6: "Updated <ago>" is the core's ONE answer, `updated_at_ms`.
//

#if DEBUG
import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
@Suite(.hangLimit)
struct R16LeftoversTests {

    private let loc = Loc(overrideTag: "en", preferredLanguages: [])

    // MARK: - Item 5: Activity names the networks it could not read

    private static let account = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"

    private func feed(rows: Bool, unread: [Int], key: String?, settled: Bool = false) throws -> FeedViewWire {
        let row = #"""
        {"type":"header","id":"day-1","day_start_ms":1789948800000,"timestamp":1790000000},
        {"type":"item","item":{"id":"r1","direction":"in","counterparty":"0x3e9b9555EC4b80d0aaf59Da8E956A494ab31692D","alias":null,
          "value":"0.3","symbol":"USDC","decimals":6,"usd_value":0.3,"priced":true,"chain_id":100,"timestamp":1790000000,
          "day_start_ms":1789948800000,"tx_hash":"0x01","batch":null,"kind":"receive","status":"confirmed","site":null,
          "counterparty_role":"recipient","dapp":null,"subtitle":[],"figure_maskable":true}}
        """#
        let list = rows ? "[\(row)]" : "[]"
        let keyJson = key.map { "\"\($0)\"" } ?? "null"
        let json = """
        {"rows":\(list),"home_rows":\(list),"transactions":[],"new_item_id":null,"toast":null,"hidden":false,
         "history_empty_key":"history.emptyTitle","home_empty_key":"home.emptyNoActivity","contact_rows":[],
         "account":"\(Self.account.lowercased())","settled":\(settled),"unread_chains":\(unread),"unread_key":\(keyJson)}
        """
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return try decoder.decode(FeedViewWire.self, from: Data(json.utf8))
    }

    private func balance(lastRefreshed: Double? = nil, updated: Double? = nil) -> BalanceViewWire {
        BalanceViewWire(
            address: Self.account,
            displayTotalUsd: 0, balanceUnknown: false, balancePartial: false,
            notice: nil, hidden: false, refreshing: false, lastRefreshedAtMs: lastRefreshed, updatedAtMs: updated,
            tokens: [], unpricedTokens: [], failedChainIds: [],
            rateLimitedChainIds: [], holdingsLoading: false,
            cachedTotalUsd: nil,
            switcher: BalanceSwitcherViewWire(open: false, loading: false, balances: [])
        )
    }

    private func home(_ feed: FeedViewWire) -> WalletHomeModel {
        let drawn = WalletFixtures.buildMobileState(.h1, loc: loc)
        return WalletLive.apply(balance(), feed: feed, feedRead: true, on: drawn, loc: loc, shownAccount: Self.account)
    }

    @Test func theFeedAndTrustViewsReadTheUnreadNetworks() throws {
        let one = try feed(rows: false, unread: [100], key: "home.activityUnreadOne")
        #expect(one.unreadChains == [100])
        #expect(one.unreadKey == "home.activityUnreadOne")
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        let trust = try decoder.decode(TrustViewWire.self, from: Data(#"""
        {"address":"0xab","scanning":false,"incoming":[],"sim":null,"unread_chains":[1,100]}
        """#.utf8))
        #expect(trust.unreadChains == [1, 100])
        // A view without the field (an older core) reads none.
        let older = try decoder.decode(TrustViewWire.self, from: Data(#"{"address":null,"scanning":false,"incoming":[],"sim":null}"#.utf8))
        #expect(older.unreadChains.isEmpty)
    }

    /// The scan's answer carries what the poll could not read.
    @Test func theScansAnswerCarriesTheUnreadNetworks() throws {
        let answer = ActivityExecutor.syncCompleted(newCount: 2, unreadChains: [100, 1])
        #expect(answer["type"] as? String == "sync_completed")
        #expect(answer["new_count"] as? Int == 2)
        #expect(answer["unread_chains"] as? [Int] == [100, 1])
        // Through the real core: the scan's answer is what the feed says.
        let core = ActivityFeedCore()
        let switched = try CoreJSON.object(core.dispatch(eventJson: CoreJSON.string(["type": "account_switched", "address": Self.account])))
        let effects = switched["effects"] as? [[String: Any]] ?? []
        let ids = effects.compactMap { effect -> (String, UInt64)? in
            guard let type = (effect["operation"] as? [String: Any])?["type"] as? String,
                  let id = (effect["id"] as? NSNumber)?.uint64Value else { return nil }
            return (type, id)
        }
        for (type, id) in ids {
            switch type {
            case "read_tx_store":
                _ = try core.resolveEffect(effectId: id, resultJson: CoreJSON.string(["type": "store_loaded", "records": [], "now_ms": 1_800_000_000_000, "read_id": 0]))
            case "scan_incoming_transfers":
                _ = try core.resolveEffect(effectId: id, resultJson: CoreJSON.string(ActivityExecutor.syncCompleted(newCount: 0, unreadChains: [100])))
            default: break
            }
        }
        let view = try CoreJSON.decode(FeedViewWire.self, from: try CoreJSON.object(core.view()))
        #expect(view.unreadChains == [100])
        #expect(view.unreadKey == "home.activityUnreadOne")
        #expect(!view.settled, "never 'No activity yet' over a network not read")
    }

    @Test func withRowsTheLineIsDrawnAboveThem() throws {
        let model = home(try feed(rows: true, unread: [100], key: "home.activityUnreadOne"))
        #expect(model.activitySection.mode == .rows)
        let name = WalletNetworks.builtin.meta(100)?.displayName ?? ""
        #expect(!name.isEmpty)
        #expect(model.activitySection.note == "Activity can't be read on \(name) right now.", "\(model.activitySection.note ?? "nil")")
        // Every network read: no line.
        #expect(home(try feed(rows: true, unread: [], key: nil, settled: true)).activitySection.note == nil)
    }

    @Test func withNoRowsTheLineTakesTheEmptyStatesPlace() throws {
        let model = home(try feed(rows: false, unread: [100, 1], key: "home.activityUnreadMany"))
        #expect(model.activitySection.mode == .empty, "never the skeleton")
        #expect(model.activitySection.empty?.title == "Activity can't be read on 2 networks right now.")
        #expect(model.activitySection.empty?.title != loc.t("home.emptyNoActivity"), "never 'No activity yet'")
        #expect(model.activitySection.note == nil, "said once")
        // History says it the same way.
        let drawn = HistoryModel(header: FlowHeaderModel(title: "History", backLabel: "", action: nil, pill: nil),
                                 mode: .rows, emptyText: "", groups: [])
        let empty = FlowsLive.history(try feed(rows: false, unread: [100], key: "home.activityUnreadOne"),
                                      on: drawn, loc: loc, hidden: false, shownAccount: Self.account)
        #expect(empty.mode == .empty)
        #expect(empty.emptyText.hasPrefix("Activity can't be read on "), "\(empty.emptyText)")
        let rows = FlowsLive.history(try feed(rows: true, unread: [100], key: "home.activityUnreadOne"),
                                     on: drawn, loc: loc, hidden: false, shownAccount: Self.account)
        #expect(rows.mode == .rows)
        #expect(rows.note?.hasPrefix("Activity can't be read on ") == true)
    }

    // MARK: - Item 6: "Updated" is the core's one answer

    @Test func updatedIsSaidOnlyFromTheCoresAnswer() {
        // The round settled (`last_refreshed_at_ms`) but a network was not
        // read: the core withholds `updated_at_ms` — no "Updated".
        let unread = WalletLive.refresh(balance(lastRefreshed: 1_000), loc: loc, now: Date(timeIntervalSince1970: 100))
        #expect(unread.updated == nil, "\(unread.updated ?? "nil")")
        let read = WalletLive.refresh(balance(lastRefreshed: 1_000, updated: 1_000), loc: loc, now: Date(timeIntervalSince1970: 100))
        #expect(read.updated?.hasPrefix("Updated") == true, "\(read.updated ?? "nil")")
    }
}
#endif
