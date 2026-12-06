//
//  Prices.swift
//  VelaWallet
//
//  What a coin is worth — and only Chainlink on Ethereum mainnet may say.
//
//  Spec 111 B5: every price is a Chainlink `AggregatorV3` feed on chain 1, and
//  the feeds, the reading and the staleness rule are the core's, not this
//  file's:
//
//  - `price_feeds_json()` — the one table (Appendix A): each feed's address,
//    decimals and heartbeat, and the display currencies.
//  - `price_feed_asset(chain, token)` — which feed prices a holding: the
//    chain's own coin by its symbol (POL → MATIC / USD, xDAI → DAI / USD, Arc's
//    USDC → USDC / USD), an ERC-20 only as the built-in token it is. `nil` is
//    "price unavailable".
//  - `price_from_round_data(answer, decimals, now, heartbeat)` — a round's
//    price, or `nil` for one that is zero, negative, older than the feed
//    allows or stamped in the future. Never a stale number.
//
//  This file reads `latestRoundData()` for those feeds in one `aggregate3`
//  over the RPC pool and hands each raw answer to the core. There is no
//  per-chain feed, no DEX quote and no `$1` peg any more: a coin the table
//  does not price is drawn as "couldn't be priced", never as a guess.
//
//  ## The last rounds are kept, the core re-judges them
//
//  A failed read does not blank every price — the rounds last read are kept,
//  and each use asks the core again at the current time, so a round is shown
//  exactly as long as Chainlink's heartbeat says it is still the price, and
//  not one second longer. Nothing is persisted.
//

import Foundation
import VelaCore

/// The core's feed table (`price_feeds_json`), decoded once.
nonisolated enum PriceFeeds {

    struct Feed: Sendable, Equatable {
        let asset: String
        let address: String
        let decimals: UInt8
        let heartbeatS: UInt32
        /// `coin`, `stablecoin` or `fiat`.
        let kind: String
    }

    struct Table: Sendable {
        let feeds: [Feed]
        /// Exactly the currencies there is a feed for, USD first.
        let displayCurrencies: [String]
    }

    static let table: Table = decode(priceFeedsJson())

    static func decode(_ json: String) -> Table {
        guard let object = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any]
        else { return Table(feeds: [], displayCurrencies: ["USD"]) }
        let feeds = (object["feeds"] as? [[String: Any]] ?? []).compactMap { row -> Feed? in
            guard let asset = row["asset"] as? String,
                  let address = row["address"] as? String,
                  let decimals = (row["decimals"] as? NSNumber)?.uint8Value,
                  let heartbeat = (row["heartbeat_s"] as? NSNumber)?.uint32Value,
                  let kind = row["kind"] as? String
            else { return nil }
            return Feed(asset: asset, address: address, decimals: decimals, heartbeatS: heartbeat, kind: kind)
        }
        let currencies = object["display_currencies"] as? [String] ?? ["USD"]
        return Table(feeds: feeds, displayCurrencies: currencies)
    }

    /// The coin and stablecoin feeds — what a holding is priced by.
    static var tokenFeeds: [Feed] { table.feeds.filter { $0.kind != "fiat" } }

    /// The fiat feeds — what a display currency's rate comes from.
    static var fiatFeeds: [Feed] { table.feeds.filter { $0.kind == "fiat" } }

    static var nowSeconds: UInt64 { UInt64(max(0, Date().timeIntervalSince1970)) }
}

/// The latest rounds of a set of feeds, read on Ethereum mainnet and kept for
/// the core to re-judge on every use.
@MainActor
final class FeedRounds {

    private let feeds: [PriceFeeds.Feed]
    private let pool: RpcPool
    /// How long a read is reused before mainnet is asked again. Feeds write a
    /// round on deviation or once per heartbeat (an hour at least), so
    /// re-reading on every pull-to-refresh buys nothing.
    private let ttlMs: Double
    /// asset → the raw `latestRoundData()` answer, `0x` hex.
    private(set) var rounds: [String: String] = [:]
    private var readAtMs: Double?

    init(feeds: [PriceFeeds.Feed], pool: RpcPool, ttlMs: Double = 60 * 1000) {
        self.feeds = feeds
        self.pool = pool
        self.ttlMs = ttlMs
    }

    /// The rounds, re-read when the last read is older than the TTL. A read
    /// that fails keeps the rounds read before — the core decides whether
    /// each is still a price.
    func latest() async -> [String: String] {
        let now = Date().timeIntervalSince1970 * 1000
        if let readAtMs, now - readAtMs < ttlMs { return rounds }
        guard !feeds.isEmpty, let latestRound = Multicall.selector("latestRoundData()") else { return rounds }
        let calls = feeds.map { Multicall.call($0.address, latestRound) }
        guard case .ok(let results) = await Multicall.aggregate3(chainId: 1, calls: calls, pool: pool),
              results.count == calls.count
        else { return rounds }
        var fresh: [String: String] = [:]
        for (index, feed) in feeds.enumerated() where results[index].success {
            fresh[feed.asset] = "0x" + results[index].returnData.hexString
        }
        if !fresh.isEmpty {
            rounds = fresh
            readAtMs = now
        }
        return rounds
    }
}

@MainActor
final class Prices {

    private let reader: FeedRounds

    init(pool: RpcPool) {
        reader = FeedRounds(feeds: PriceFeeds.tokenFeeds, pool: pool)
    }

    /// Every coin and stablecoin price Chainlink states right now, by the
    /// table's asset (`ETH`, `POL`, `USDC`, …) — one batch on Ethereum
    /// mainnet, shared by every chain of a refresh. A feed whose round the
    /// core refuses is absent: "price unavailable".
    func mainnetPrices() async -> [String: Double] {
        Self.prices(rounds: await reader.latest(), now: PriceFeeds.nowSeconds)
    }

    /// Raw rounds → prices, each judged by the core at `now` (epoch seconds).
    nonisolated static func prices(
        rounds: [String: String],
        now: UInt64,
        feeds: [PriceFeeds.Feed] = PriceFeeds.tokenFeeds
    ) -> [String: Double] {
        var out: [String: Double] = [:]
        for feed in feeds {
            guard let round = rounds[feed.asset],
                  let price = priceFromRoundData(resultHex: round, decimals: feed.decimals,
                                                 now: now, heartbeatS: feed.heartbeatS),
                  price > 0, price.isFinite
            else { continue }
            out[feed.asset] = price
        }
        return out
    }

    /// A holding's USD price: the feed the core names for it (the chain's
    /// own coin when `tokenAddress` is `nil`), from `prices`; `nil` — "price
    /// unavailable" — for a coin or token no feed prices.
    nonisolated static func price(chainId: Int, tokenAddress: String?, in prices: [String: Double]) -> Double? {
        guard let chain = UInt32(exactly: chainId),
              let asset = priceFeedAsset(chainId: chain, tokenAddress: tokenAddress)
        else { return nil }
        return prices[asset]
    }
}
