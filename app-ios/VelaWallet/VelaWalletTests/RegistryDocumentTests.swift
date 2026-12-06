//
//  RegistryDocumentTests.swift
//  VelaWalletTests
//
//  Spec 111 B4: the token registry is the core's built-in stablecoins —
//  nothing is fetched, so no chain fails for want of its token list. Tempo
//  (no native coin) is read through those stablecoins: offline, it fails as
//  a chain that did not answer, never "answered, holds nothing" ($0.00).
//
//  Hermetic: the round's pool is offline.
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
@Suite(.hangLimit)
struct RegistryDocumentTests {

    private let golden = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"

    /// The facts token trust primes with are the core's stablecoins.
    @Test func theRegistryFactsAreTheCoresStablecoins() throws {
        let ethereum = try #require(ChainTokens.facts(chainId: 1))
        #expect(!ethereum.stables.isEmpty)
        let plan = TokenReads.plan(chainId: 1, custom: [])
        #expect(Set(ethereum.stables) == Set(plan.filter { $0.kind == "stable" }.compactMap(\.contract)))
        // A network Vela does not ship has none: silence, never a list.
        #expect(ChainTokens.facts(chainId: 999_999) == nil)
    }

    /// Tempo has no native coin: its plan is its stablecoins, all of them.
    @Test func tempoIsReadThroughItsStablecoins() async throws {
        let plan = TokenReads.plan(chainId: 4217, custom: [])
        #expect(!plan.contains { $0.kind == "native" })

        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let store = VelaStore(defaults: defaults)
        let pool = RpcPool(store: store, accounts: AccountStore(defaults: defaults), offline: true)
        let executor = BalanceExecutor(store: store, pool: pool, held: HeldTokens(), chainDeadlineMs: .max)
        let reply = try CoreJSON.object(await executor.perform([
            "type": "fetch_tokens", "address": golden, "pull": false,
        ]))
        let failed = reply["failed_chain_ids"] as? [Int] ?? []
        #expect(failed.contains(1), "offline, Ethereum's own read fails")
        // No list to load: nothing failed for want of one.
        #expect((reply["registry_chain_ids"] as? [Int])?.isEmpty == true)
    }
}
