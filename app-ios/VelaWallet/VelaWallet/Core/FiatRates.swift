//
//  FiatRates.swift
//  VelaWallet
//
//  USD → fiat, from Chainlink's fiat/USD feeds on Ethereum mainnet — and from
//  nothing else (spec 111 B5).
//
//  The feeds are the core's table (`price_feeds_json`, `kind: fiat`), read with
//  `latestRoundData()` in one batch; each raw answer goes to the core's
//  `display_rate_from_round_data(code, answer, now)`, which inverts the feed's
//  USD-per-unit into the multiplier a figure is drawn with and refuses a round
//  that is stale, zero or negative. The display currencies are exactly the
//  ones there is a feed for (plus USD, whose rate is 1): a code without one
//  answers `nil`, and `nil` is never `1` (FR-009).
//
//  No endpoint, no ENS lookup and no persisted rate: an old rate is a number
//  Chainlink no longer stands behind, and showing it is the wrong answer this
//  spec removes.
//

import Foundation
import VelaCore

/// One source of USD → fiat rates for `DisplayCurrencyExecutor`. A source
/// answers `nil` for a code it cannot price right now.
@MainActor
protocol FiatRateSource {
    func rate(_ code: String) async -> Double?
}

@MainActor
final class FiatRates: FiatRateSource {

    private let reader: FeedRounds

    init(pool: RpcPool) {
        reader = FeedRounds(feeds: PriceFeeds.fiatFeeds, pool: pool)
    }

    /// Whether `code` is a display currency the core prices from a feed.
    nonisolated static func isChainlinkFiat(_ code: String) -> Bool {
        PriceFeeds.fiatFeeds.contains { $0.asset == code.uppercased() }
    }

    /// USD → `code`, or `nil` when no feed prices it right now.
    func rate(_ code: String) async -> Double? {
        let upper = code.uppercased()
        if upper == "USD" { return 1 }
        guard Self.isChainlinkFiat(upper) else { return nil }
        guard let round = await reader.latest()[upper] else { return nil }
        return Self.rate(code: upper, round: round, now: PriceFeeds.nowSeconds)
    }

    /// One feed's raw round → the rate, by the core's rule.
    nonisolated static func rate(code: String, round: String, now: UInt64) -> Double? {
        guard let rate = displayRateFromRoundData(code: code, resultHex: round, now: now),
              rate > 0, rate.isFinite
        else { return nil }
        return rate
    }
}
