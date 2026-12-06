//
//  PriceTests.swift
//  VelaWalletTests
//
//  What a coin is worth — spec 111 B5: Chainlink on Ethereum mainnet only,
//  by the core's table and the core's staleness rule. These pin what this
//  shell does with them: the table it reads, the feed each holding is priced
//  by, and that a stale, zero or missing round is no price at all.
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct PriceTests {

    /// A raw `latestRoundData()` answer: `(roundId, answer, startedAt,
    /// updatedAt, answeredInRound)`, five words.
    static func round(answer: UInt64, updatedAt: UInt64) -> String {
        func word(_ value: UInt64) -> String {
            let hex = String(value, radix: 16)
            return String(repeating: "0", count: 64 - hex.count) + hex
        }
        return "0x" + word(1) + word(answer) + word(updatedAt) + word(updatedAt) + word(1)
    }

    private let now: UInt64 = 1_765_000_000

    // MARK: - The table is the core's

    @Test func theTableIsTheCoresAppendixA() {
        let table = PriceFeeds.table
        #expect(table.feeds.count == 24)
        #expect(table.displayCurrencies.first == "USD")
        #expect(table.displayCurrencies.count == 17)
        // PHP / USD is the 18-decimal one: read from the table, never assumed.
        #expect(table.feeds.first { $0.asset == "PHP" }?.decimals == 18)
        #expect(PriceFeeds.tokenFeeds.allSatisfy { $0.kind != "fiat" })
        #expect(PriceFeeds.fiatFeeds.count == 16)
    }

    // MARK: - Rounds → prices, judged by the core

    @Test func aFreshRoundIsAPrice() {
        let rounds = ["ETH": Self.round(answer: 250_012_000_000, updatedAt: now - 60)]
        let prices = Prices.prices(rounds: rounds, now: now)
        #expect(prices["ETH"] == 2_500.12)
    }

    /// ETH / USD writes hourly: an answer older than an hour and a half is
    /// the feed having stopped, and its last number is not shown.
    @Test func aStaleRoundIsNoPrice() {
        let rounds = ["ETH": Self.round(answer: 250_012_000_000, updatedAt: now - 5_401)]
        #expect(Prices.prices(rounds: rounds, now: now)["ETH"] == nil)
    }

    @Test func aZeroOrMissingRoundIsNoPrice() {
        let rounds = ["ETH": Self.round(answer: 0, updatedAt: now), "DAI": "0x"]
        let prices = Prices.prices(rounds: rounds, now: now)
        #expect(prices.isEmpty)
    }

    // MARK: - Which feed prices a holding

    @Test func eachHoldingIsPricedByTheFeedTheCoreNames() {
        let prices = ["ETH": 2_500.0, "POL": 0.4, "DAI": 1.0, "USDC": 0.9999]
        #expect(Prices.price(chainId: 1, tokenAddress: nil, in: prices) == 2_500)
        // ETH on Base is Ethereum's ETH.
        #expect(Prices.price(chainId: 8_453, tokenAddress: nil, in: prices) == 2_500)
        // Polygon's POL is the MATIC / USD feed; Gnosis' xDAI is DAI / USD.
        #expect(Prices.price(chainId: 137, tokenAddress: nil, in: prices) == 0.4)
        #expect(Prices.price(chainId: 100, tokenAddress: nil, in: prices) == 1)
        // Arc's native coin IS USDC: priced by USDC / USD, never a $1 peg.
        #expect(Prices.price(chainId: 5_042, tokenAddress: nil, in: prices) == 0.9999)
    }

    @Test func aCoinWithNoFeedIsUnpriced() {
        let prices = ["ETH": 2_500.0, "USDC": 1.0, "USDT": 1.0]
        // Tempo's USD and Monad's MON have no feed on Ethereum.
        #expect(Prices.price(chainId: 4_217, tokenAddress: nil, in: prices) == nil)
        #expect(Prices.price(chainId: 143, tokenAddress: nil, in: prices) == nil)
        // A token somebody added is never priced by the symbol it calls itself.
        #expect(Prices.price(chainId: 1, tokenAddress: "0x" + String(repeating: "1", count: 40), in: prices) == nil)
        // A network Vela does not ship.
        #expect(Prices.price(chainId: 999_999, tokenAddress: nil, in: prices) == nil)
    }

    @Test func aBuiltInStablecoinIsPricedByItsOwnFeed() throws {
        let plan = TokenReads.plan(chainId: 1, custom: [])
        let usdc = try #require(plan.first { $0.kind == "stable" && $0.symbol == "USDC" })
        #expect(usdc.priceFeed == "USDC")
        #expect(Prices.price(chainId: 1, tokenAddress: usdc.contract, in: ["USDC": 0.9998]) == 0.9998)
    }
}
