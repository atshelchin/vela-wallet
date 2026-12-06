//
//  ParityP2Tests.swift
//  VelaWalletTests
//
//  Native parity Phase 2 — P2.3 (signing depth) and P2.4 (home / outbox),
//  each branch against the web's words and the real core where it answers.
//

import Foundation
import SwiftUI
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct ParityP2Tests {

    private let en = Loc(overrideTag: "en", preferredLanguages: [])
    private let zh = Loc(overrideTag: "zh", preferredLanguages: [])

    // MARK: - P2.3 ClearReading: provenance, certain lines, contract

    private func result(_ patch: [String: Any]) throws -> ClearSignResultWire {
        var object: [String: Any] = [
            "intent": "Send", "intent_term": NSNull(), "contract_name": NSNull(), "owner": NSNull(),
            "fields": [], "risk": "normal", "contract_address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
            "verified": true, "provenance": "built_in", "sign_type": "transaction", "partial": false,
            "best_effort": false, "to_own_token": false,
        ]
        for (key, value) in patch { object[key] = value }
        return try CoreJSON.decode(ClearSignResultWire.self, from: object)
    }

    private var context: SigningLive.Context {
        var context = SigningLive.Context(
            loc: en, chainName: "Base", chainDot: .clear, nativeSymbol: "ETH",
            walletName: "Vela", walletAddress: "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
        )
        context.descriptorHost = "data.getvela.app"
        return context
    }

    private func texts(_ block: SigningBlock) -> String? {
        switch block {
        case .source(let text, _), .warning(_, let text), .sentence(let text, _): return text
        default: return nil
        }
    }

    @Test func theReadingSaysWhereItCameFrom() throws {
        let vela = try result(["reading": ["source": "vela"]])
        #expect(texts(SigningLive.provenance(vela, reading: vela.reading!, context: context))
                == "✓ Read by Vela from the transaction")
        let built = try result(["reading": ["source": "built_in", "descriptor_owner": "Uniswap"]])
        #expect(texts(SigningLive.provenance(built, reading: built.reading!, context: context))?
            .hasPrefix("△ Described by Vela's built-in ERC-7730 file for Uniswap") == true)
        let fetched = try result(["reading": ["source": "fetched"]])
        #expect(texts(SigningLive.provenance(fetched, reading: fetched.reading!, context: context))?
            .contains("data.getvela.app") == true)
        let named = try result(["reading": ["source": "selector_db", "selector_name": "claimRewards(uint256)"]])
        guard case .warning(let tone, let text) = SigningLive.provenance(named, reading: named.reading!, context: context) else {
            Issue.record("a public-database name is not a caution"); return
        }
        #expect(tone == .caution && text.hasSuffix("claimRewards(uint256)"))
        // An older core sends no reading: ungraded, Vela's own.
        let old = try result([:])
        #expect(old.reading == nil)
    }

    @Test func theCertainDecodeRaisesItsLines() throws {
        let graded = try result([
            "fields": [[
                "label": "Amount", "value": "250 USDC?", "format": "tokenAmount",
                "token_address": "0x1111111111111111111111111111111111111111", "warning": false,
                "unverified": false, "role": "send_amount", "detail": false, "expired": false,
                "address": NSNull(), "usd_value": NSNull(), "token_named_by_contract": true,
            ]],
            "reading": ["source": "vela", "contradictions": ["Claim"], "goes_elsewhere": true, "dust_minimum": true],
        ])
        let lines = SigningLive.certainLines(graded, reading: graded.reading!, loc: en).compactMap(texts)
        #expect(lines.contains("A description calls this “Claim” — that is not what the transaction does"))
        #expect(lines.contains("Goes to an address that is not this account"))
        #expect(lines.contains { $0.hasPrefix("The least this accepts back is almost nothing") })
        #expect(lines.contains("USDC? · 0x111111…111111 — name given by the token's own contract"))
        let leg = SigningLive.certainLines(graded, reading: graded.reading!, loc: en, prefix: "#2 ").compactMap(texts)
        #expect(leg.allSatisfy { $0.hasPrefix("#2 ") })
    }

    @Test func theContractIsNamedWithWhoNamedIt() throws {
        let unnamed = try result(["reading": ["source": "vela"]])
        #expect(SigningLive.contractLine(unnamed, reading: unnamed.reading!, context: context).flatMap(texts)
                == "Contract · 0x833589…A02913 · no name known")
        let named = try result(["contract_name": "USD Coin", "reading": ["source": "vela", "contract_named_by": "built_in"]])
        #expect(SigningLive.contractLine(named, reading: named.reading!, context: context).flatMap(texts)
                == "Contract · 0x833589…A02913 · USD Coin, called so by Vela's list of known contracts")
    }

    // MARK: - P2.3 per-leg grant and the boolean card

    @Test func aGrantAllCardOffersAllowAllOrRevoke() throws {
        let editor = try CoreJSON.decode(GuardEditorViewWire.self, from: [
            "mode": NSNull(), "custom_text": "", "error": NSNull(), "choice": NSNull(),
            "display_amount_raw": NSNull(), "requested_finite": false, "requested_unlimited": false,
            "has_balance_cap": false, "revoke_offered": true, "balance_raw": NSNull(),
        ] as [String: Any])
        let meta = try CoreJSON.decode(GuardTokenMetaViewWire.self, from: [
            "symbol": "BAYC", "decimals": 0, "verified": true, "loading": false,
        ] as [String: Any])
        let block = SigningLive.allowanceBlock(
            editor: editor, meta: meta, increase: nil, decimalsUnverified: false, expired: false,
            loc: en, leg: 1, boolean: true
        )
        guard case .allowance(let label, let value, let tone, let chips, _, _, _, let leg) = block else {
            Issue.record("no allowance card"); return
        }
        #expect(label == en.t("componentsUi.signing.labelOperator"))
        #expect(value == "—" && tone == .neutral, "a grant-all must not look chosen before it is")
        #expect(chips.map(\.id) == ["grant", "revoke"])
        #expect(chips.first?.label == "Allow all")
        #expect(leg == 1)
    }

    // MARK: - P2.4 the rows kept from the last visit

    @Test func theRowsKeptAreBelievedForADay() {
        let defaults = UserDefaults(suiteName: "vela.tests.holdings.\(UUID().uuidString)")!
        let store = VelaStore(defaults: defaults)
        let row: [String: Any] = [
            "chain_id": 100, "symbol": "xDAI", "name": "xDAI", "balance": "1.5", "decimals": 18,
            "token_address": NSNull(), "price_usd": 1.0, "spam": false,
        ]
        HoldingsCache.save(address: " 0xABC ", space: "mainnet", tokens: [row, ["junk": true]], store: store, nowMs: 1_000)
        #expect(HoldingsCache.load(address: "0xabc", space: "mainnet", store: store, nowMs: 2_000).count == 1)
        #expect(HoldingsCache.load(address: "0xabc", space: "testnet", store: store, nowMs: 2_000).isEmpty)
        #expect(HoldingsCache.load(address: "0xabc", space: "mainnet", store: store,
                                   nowMs: 1_000 + HoldingsCache.ttlMs + 1).isEmpty)
        // The key the core's storage catalog calls a cache — cleared with them.
        #expect(storageIsCacheKey(key: HoldingsCache.storageKey))
    }

    /// The events this home now sends are ones the core reads.
    @Test func theHomesNewEventsAreTheCoresOwn() throws {
        let core = BalanceDashboardCore()
        for event: [String: Any] in [
            ["type": "account_noted", "address": "0x88cCA0EeDbF2C4426110bbFc998F048689266894"],
            ["type": "space_changed"],
            ["type": "holdings_restored", "address": "0x88cCA0EeDbF2C4426110bbFc998F048689266894", "tokens": [[
                "chain_id": 100, "symbol": "xDAI", "name": "xDAI", "balance": "1.5", "decimals": 18,
                "token_address": NSNull(), "price_usd": 1.0, "spam": false,
            ]]],
        ] {
            #expect(throws: Never.self) { _ = try core.dispatch(eventJson: CoreJSON.string(event)) }
        }
    }

    @Test func theSyncLineIsTheWebs() {
        let owed = [SessionUnsyncedWire(name: "Mine", address: "0xAbC", retrying: true)]
        #expect(WalletSyncLine.of(unsynced: owed, address: "0xabc", failedRounds: 0, loc: en)
                == WalletSyncLine(text: "Saved on this device · syncing…", stalled: false))
        #expect(WalletSyncLine.of(unsynced: owed, address: "0xabc", failedRounds: 2, loc: en)
                == WalletSyncLine(text: "Saved on this device · not synced yet", stalled: true, retry: "Retry now"))
        let stuck = [SessionUnsyncedWire(name: "Old", address: "0xabc", retrying: false)]
        #expect(WalletSyncLine.of(unsynced: stuck, address: "0xabc", failedRounds: 0, loc: en)?.retry == nil)
        #expect(WalletSyncLine.of(unsynced: owed, address: "0xdef", failedRounds: 9, loc: en) == nil)
        #expect(WalletSyncLine.of(unsynced: owed, address: "0xabc", failedRounds: 0, loc: zh)?.text == "已保存在这台设备上 · 同步中…")
    }
}
