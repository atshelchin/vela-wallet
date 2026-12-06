//
//  PriceLiveTests.swift
//  VelaWalletTests
//
//  The price path against the real world.
//
//  Behind the same compile flag as `NetworkAdminLiveTests` — these read
//  Ethereum mainnet, Gnosis and the fiat endpoint, so a flaky network must
//  never fail an unrelated change:
//
//      xcodebuild test -project VelaWallet.xcodeproj -scheme VelaWallet \
//        -destination 'id=<simulator udid>' \
//        -only-testing:VelaWalletTests/PriceLiveTests \
//        OTHER_SWIFT_FLAGS='$(inherited) -DVELA_LIVE_TESTS'
//
//  Every assertion is a **band**, never a pin. "ETH is between $100 and
//  $100,000" stays true for years and still catches the failures that matter —
//  a feed read off by 10^10, an unsigned decode of a negative answer, a rate
//  inverted the wrong way round. A pinned price would fail every day for the
//  one reason that is not a defect.
//

#if VELA_LIVE_TESTS

import Foundation
import Testing
@testable import VelaWallet

@MainActor
@Suite(.serialized)
struct PriceLiveTests {

    private static let goldenSafe = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"

    private func freshPool() -> (VelaStore, AccountStore, RpcPool) {
        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let store = VelaStore(defaults: defaults)
        let accounts = AccountStore(defaults: defaults)
        let pool = RpcPool(store: store, accounts: accounts)
        pool.boot()
        return (store, accounts, pool)
    }

    // MARK: - Chainlink

    /// The Ethereum-mainnet batch: the core's coin and stablecoin feeds, one
    /// `aggregate3`, through the pool. ETH's band is wide on purpose.
    @Test func theMainnetFeedsPriceTheNativeCoins() async {
        let (_, _, pool) = freshPool()
        let prices = await Prices(pool: pool).mainnetPrices()

        guard let eth = prices["ETH"] else {
            Issue.record("no ETH price came back: \(prices)")
            return
        }
        #expect(eth > 100 && eth < 100_000, "ETH at $\(eth) — a decode, not a market")
        // DAI is a dollar. If this one drifts, the decimals are wrong rather
        // than the peg being broken.
        if let dai = prices["DAI"] {
            #expect(dai > 0.5 && dai < 2, "DAI at $\(dai)")
        }
        print("[live] mainnet feeds: \(prices)")
    }

    /// The whole per-chain read, on the golden Safe: a balance AND a price,
    /// the price from Ethereum's DAI / USD feed (spec 111 B5).
    @Test func theGoldenSafesXdaiIsPricedByTheDaiFeed() async {
        let (_, _, pool) = freshPool()
        let mainnet = await Prices(pool: pool).mainnetPrices()
        let result = await TokenReads.read(
            address: Self.goldenSafe, chainId: 100, tokens: [], pool: pool,
            chainlinkPrices: mainnet
        )

        #expect(!result.failed, "Gnosis did not answer")
        guard let native = result.tokens.first else {
            Issue.record("no native holding came back")
            return
        }
        guard let price = native["price_usd"] as? Double else {
            Issue.record("xDAI came back unpriced: \(native)")
            return
        }
        #expect(price > 0.5 && price < 2, "xDAI at $\(price) — the peg, or a decode?")
        print("[live] golden Safe xDAI: \(native["balance"] ?? "?") at $\(price)")
    }

    /// A chain with no feed anywhere is unpriced, and that is the honest
    /// answer — not a zero, and not a borrowed number from another coin.
    @Test func aCoinNobodyPricesStaysUnpriced() async {
        let (_, _, pool) = freshPool()
        let mainnet = await Prices(pool: pool).mainnetPrices()
        let result = await TokenReads.read(
            address: Self.goldenSafe, chainId: 143, tokens: [], pool: pool,
            chainlinkPrices: mainnet
        )
        guard let native = result.tokens.first else { return }  // the chain may be down
        #expect(native["price_usd"] is NSNull, "MON was given a price from somewhere")
    }

    // MARK: - The fiat feeds

    /// The EUR / USD feed, from the core's table, through the pool.
    @Test func theEuroFeedPricesThroughChainlink() async {
        let (_, _, pool) = freshPool()
        let rates = FiatRates(pool: pool)
        guard let eur = await rates.rate("EUR") else {
            Issue.record("EUR did not price through Chainlink")
            return
        }
        // A euro has been worth between half and two dollars for its whole
        // existence.
        #expect(eur > 0.5 && eur < 2, "USD→EUR at \(eur) — inverted, or mis-scaled?")
        print("[live] USD→EUR (Chainlink): \(eur)")
    }

    /// The machine's own answer, end to end: `resolve_rate` for a currency with
    /// a feed, through the executor the core talks to.
    @Test func theCurrencyMachineResolvesARealRate() async {
        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let store = VelaStore(defaults: defaults)
        let accounts = AccountStore(defaults: defaults)
        let pool = RpcPool(store: store, accounts: accounts)
        pool.boot()
        let executor = DisplayCurrencyExecutor(store: store, pool: pool)

        let reply = (try? CoreJSON.object(
            await executor.perform(["type": "resolve_rate", "code": "CNY"])
        )) ?? [:]
        guard let rate = (reply["rate"] as? NSNumber)?.doubleValue else {
            Issue.record("CNY came back unpriced: \(reply)")
            return
        }
        #expect(rate > 3 && rate < 15, "USD→CNY at \(rate)")
        print("[live] USD→CNY (waterfall): \(rate)")
    }
}

#endif
