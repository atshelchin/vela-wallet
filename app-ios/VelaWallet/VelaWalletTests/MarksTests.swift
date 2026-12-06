//
//  MarksTests.swift
//  VelaWalletTests
//
//  Which logo a token or a network wears is the core's one rule now
//  (`vela_core::app::remote_mark`), and since spec 111 every logo ships in
//  the app (`assets/logos`, the `Bundle logos` build phase). These replay the core's own vectors —
//  `rust/crates/vela-core/tests/vectors/marks.json`, the file the core, the
//  wasm, the Kotlin and Swift harnesses and every shell's tests read — through
//  THIS shell's module (`Marks`) and the model the screens draw
//  (`TokenMarkModel`), so a shell that went back to its own copy of the table,
//  or mapped the core's answer wrongly onto a badge, fails here.
//

import Foundation
import SwiftUI
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct MarksTests {

    /// One case of the suite, as the file spells it.
    private struct Case {
        let name: String
        let fn: String
        let input: [String: Any]
        let expect: [String: Any]
    }

    private struct Missing: Error {}

    /// The vector file, read from the repository this app is built from.
    private static func cases() throws -> [Case] {
        let url = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()   // VelaWalletTests
            .deletingLastPathComponent()   // app-ios/VelaWallet
            .deletingLastPathComponent()   // app-ios
            .deletingLastPathComponent()   // repo root
            .appendingPathComponent("rust/crates/vela-core/tests/vectors/marks.json")
        let json = try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any]
        guard json?["suite"] as? String == "marks", let raw = json?["cases"] as? [[String: Any]]
        else { throw Missing() }
        return raw.compactMap { entry in
            guard let name = entry["name"] as? String, let fn = entry["fn"] as? String,
                  let input = entry["input"] as? [String: Any],
                  let expect = entry["expect"] as? [String: Any]
            else { return nil }
            return Case(name: name, fn: fn, input: input, expect: expect)
        }
    }

    private static func int(_ value: Any?) -> Int? { (value as? NSNumber)?.intValue }
    private static func string(_ value: Any?) -> String? { value as? String }

    /// The core's bundle-relative path as the views take it: the bundled
    /// file's URL, or nothing.
    private static func bundled(_ asset: Any?) -> [String] {
        Marks.bundled(asset as? String).map { [$0] } ?? []
    }

    /// The suite is there, whole, and every case names a question this shell
    /// asks — a case for a function nobody replays is a case nobody checks.
    @Test func theCoresVectorsAreHereAndEveryOneIsAQuestionThisShellAsks() throws {
        let cases = try Self.cases()
        #expect(cases.count >= 36, "the suite shipped with 38 cases")
        let known: Set<String> = ["token_mark", "chain_mark", "chain_logo_asset"]
        for entry in cases {
            #expect(known.contains(entry.fn), "\(entry.name): no replay for `\(entry.fn)`")
        }
        #expect(Set(cases.map(\.fn)) == known)
    }

    /// Every case, through `Marks` — the module every screen asks — field by
    /// field: the core's asset path, and the bundled file it resolves to.
    @Test func everyVectorAnswersTheSameThroughThisShellsModule() throws {
        for entry in try Self.cases() {
            let chainId = Self.int(entry.input["chain_id"]) ?? -1
            switch entry.fn {
            case "chain_logo_asset":
                #expect([Marks.chainLogoURL(chainId)].compactMap { $0 } == Self.bundled(entry.expect["value"]),
                        "\(entry.name)")
            case "token_mark", "chain_mark":
                let mark = entry.fn == "token_mark"
                    ? Marks.token(
                        chainId: chainId,
                        symbol: Self.string(entry.input["symbol"]) ?? "",
                        tokenAddress: Self.string(entry.input["token_address"])
                    )
                    : Marks.chain(
                        chainId: chainId,
                        nativeSymbol: Self.string(entry.input["native_symbol"]) ?? ""
                    )
                #expect(mark.glyph == Self.string(entry.expect["glyph"]), "\(entry.name): glyph")
                #expect(mark.logoAsset == Self.string(entry.expect["logo_asset"]), "\(entry.name): logo")
                #expect(mark.badgeChainId.map(Int.init) == Self.int(entry.expect["badge_chain_id"]),
                        "\(entry.name): badge chain")
                #expect(mark.badgeLogoAsset == Self.string(entry.expect["badge_logo_asset"]),
                        "\(entry.name): badge logo")
            default:
                Issue.record("\(entry.name): no replay for `\(entry.fn)`")
            }
        }
    }

    /// Every logo the core names is in the app: the `Bundle logos` phase
    /// copied it from `assets/` (spec 111 B3). A path with no file behind it
    /// would draw the glyph where the core promised a logo.
    @Test func everyNamedLogoShipsInTheBundle() throws {
        for entry in try Self.cases() {
            for key in ["logo_asset", "badge_logo_asset", "value"] {
                guard let asset = entry.expect[key] as? String else { continue }
                #expect(Marks.bundled(asset) != nil, "\(entry.name): \(asset) is not in the app")
            }
        }
    }

    /// …and on to the model the circle is drawn from: the logo the core
    /// named, the badge drawn exactly when the core names its chain (its
    /// logo the core's), and the circle's letters the core's glyph.
    @Test func everyVectorDrawsTheSameCircle() throws {
        for entry in try Self.cases() where entry.fn != "chain_logo_asset" {
            let chainId = Self.int(entry.input["chain_id"]) ?? -1
            let ticker = Self.string(entry.input[entry.fn == "token_mark" ? "symbol" : "native_symbol"]) ?? ""
            let view = entry.fn == "token_mark"
                ? Marks.token(chainId: chainId, symbol: ticker,
                              tokenAddress: Self.string(entry.input["token_address"]))
                : Marks.chain(chainId: chainId, nativeSymbol: ticker)
            let model = TokenMarkModel.from(view, ticker: ticker, color: .clear)
            let badge = Self.int(entry.expect["badge_chain_id"])
            #expect(model.logoURLs == Self.bundled(entry.expect["logo_asset"]), "\(entry.name): logos")
            #expect(model.badgeHidden == (badge == nil), "\(entry.name): badge shown")
            #expect(model.badgeLogoURL == Self.bundled(entry.expect["badge_logo_asset"]).first,
                    "\(entry.name): badge logo")
            #expect(model.glyph == Self.string(entry.expect["glyph"]), "\(entry.name): letters")
            #expect(TokenMarkModel(ticker: ticker, badgeColor: .clear).glyph == model.glyph,
                    "\(entry.name): the gallery's letters")
        }
    }

    /// The kind rule, through the model the screens use: ETH sent on Base —
    /// its NETWORK row wears Base's logo and no badge, its COIN wears
    /// Ethereum's logo with Base's badge.
    @Test func aNetworkRowWearsTheNetworkAndACoinWearsTheCoin() {
        let network = TokenMarkModel.chain(chainId: 8453, symbol: "ETH", color: .clear)
        let coin = TokenMarkModel.of(chainId: 8453, symbol: "ETH", color: .clear)
        #expect(network.logoURLs == [Marks.chainLogoURL(8453)].compactMap { $0 })
        #expect(network.badgeHidden)
        #expect(coin.logoURLs == [Marks.chainLogoURL(1)].compactMap { $0 })
        #expect(!coin.badgeHidden)
        #expect(coin.badgeLogoURL == Marks.chainLogoURL(8453))
    }

    /// Chain 0 names no network: no logo for it, and a chain id the core's
    /// `u32` cannot hold is treated the same.
    @Test func chainZeroAndAnImpossibleChainAskForNothing() {
        #expect(Marks.chainLogoURL(0) == nil)
        #expect(Marks.chainLogoURL(-1) == nil)
        #expect(Marks.chainLogoURL(Int(UInt32.max) + 1) == nil)
        let usdc = Marks.token(chainId: 0, symbol: "USDC",
                               tokenAddress: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48")
        #expect(usdc.logoUrls.isEmpty)
        #expect(usdc.glyph == "USD")
    }

    /// The badge that carries a chain's logo is one size on all four shells
    /// (the 2026-10-08 ruling): 16 across with a 1.5 ring, the logo 13 inside
    /// it — the web's `.badge.with-logo`, Android's and the desktop's. It was
    /// a 12 logo in a 2 ring here.
    @Test func theLogoBadgeIsSixteenWithAOneAndAHalfRing() {
        #expect(WalletGeometry.badgeLogoRing == 16)
        #expect(WalletGeometry.badgeLogoRingWidth == 1.5)
        #expect(WalletGeometry.badgeLogo == 13)
        #expect(WalletGeometry.badgeLogo + 2 * WalletGeometry.badgeLogoRingWidth
                == WalletGeometry.badgeLogoRing)
    }
}
