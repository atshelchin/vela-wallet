//
//  FiatRateTests.swift
//  VelaWalletTests
//
//  The display currency's rate — spec 111 B5: a Chainlink fiat / USD feed on
//  Ethereum mainnet, judged by the core, and nothing else. No FX endpoint, no
//  ENS lookup, no persisted rate.
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct FiatRateTests {

    private let now: UInt64 = 1_765_000_000

    /// The display currencies are exactly the core's: USD and the sixteen
    /// with a feed. HKD and VND, which the picker used to offer, are not.
    @Test func theOfferedCurrenciesAreTheCoresList() {
        #expect(CurrencyCatalog.entries.map(\.code) == PriceFeeds.table.displayCurrencies)
        #expect(CurrencyCatalog.entry("HKD") == nil)
        #expect(CurrencyCatalog.entry("VND") == nil)
        #expect(FiatRates.isChainlinkFiat("gbp"))
        #expect(!FiatRates.isChainlinkFiat("VND"))
        #expect(!FiatRates.isChainlinkFiat("USD"), "USD is the identity, not a feed")
    }

    /// The feed states USD per unit; the rate is the other way round.
    @Test func aFreshRoundIsInvertedIntoTheRate() throws {
        // EUR / USD at 1.25 (8 decimals) → one dollar buys 0.8 euros.
        let round = PriceTests.round(answer: 125_000_000, updatedAt: now - 60)
        let rate = try #require(FiatRates.rate(code: "EUR", round: round, now: now))
        #expect(abs(rate - 0.8) < 1e-12)
    }

    /// A fiat feed writes daily: a round two days old is no rate, never the
    /// last one somebody's device saw.
    @Test func aStaleRoundIsNoRate() {
        let round = PriceTests.round(answer: 125_000_000, updatedAt: now - 2 * 86_400)
        #expect(FiatRates.rate(code: "EUR", round: round, now: now) == nil)
    }

    /// The old rate caches are deleted on start, with the core's retired
    /// keys (old contacts, browsing data); what the wallet still keeps stays.
    @Test func theStartSweepDeletesRetiredKeysAndOldRates() {
        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let store = VelaStore(defaults: defaults)
        store.writeString(VelaStore.Key.fiatRates, #"{"rates":{"EUR":0.9}}"#)
        store.writeString(VelaStore.Key.fxRates, #"{"rates":{"HKD":7.8}}"#)
        store.writeString("vela.contacts", "[]")
        store.writeString("vela.browserHistory", "[]")
        store.writeString(VelaStore.Key.customTokens, "[]")
        AppGraph.sweepRetired(store)
        #expect(store.readString(VelaStore.Key.fiatRates) == nil)
        #expect(store.readString(VelaStore.Key.fxRates) == nil)
        #expect(store.readString("vela.contacts") == nil)
        #expect(store.readString("vela.browserHistory") == nil)
        #expect(store.readString(VelaStore.Key.customTokens) == "[]")
    }
}
