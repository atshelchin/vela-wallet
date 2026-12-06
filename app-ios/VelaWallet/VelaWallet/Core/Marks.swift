//
//  Marks.swift
//  VelaWallet
//
//  Which picture a token or a network wears — asked of the core, which holds
//  the one rule every shell draws by (`vela_core::app::remote_mark`;
//  `MarksTests` replays its vectors, `rust/crates/vela-core/tests/vectors/
//  marks.json`). This file decides nothing.
//
//  Spec 111 (B3, Appendix B): nothing about a mark is fetched. The core names
//  a logo by its path under the repo's `assets/` folder
//  (`logos/chains/eip155-1.png`, `logos/tokens/USDC.png`); the `Bundle logos`
//  build phase copies those files into the app at the same path, and this
//  file turns the core's path into the bundled file's URL. No path, or no
//  file behind it, is the drawn glyph — as before.
//
//  What the core decides:
//
//  1. A native coin wears its OWN home chain's logo: ETH on Base is still
//     Ethereum's.
//  2. The badge is left off where it would repeat the coin: ETH on Ethereum,
//     XDAI on Gnosis, BNB on BNB Chain.
//  3. A token's logo belongs to the built-in token it IS, never to the symbol
//     a contract calls itself: a fake "USDC" draws its glyph.
//
//  **The kind rule.** Anything that names a NETWORK (a network row or fact, a
//  notice that locks a chain, a receive row, the QR centre, a chip) wears
//  `chain` / `chainLogoURL`; anything that names a COIN wears `token`. The
//  network row of ETH sent on Base wears Base's logo, never Ethereum's.
//

import Foundation
import os
import VelaCore

enum Marks {

    /// A network's own bundled logo, as a `file://` URL; `nil` for a network
    /// with none shipped, and on chain 0, which names no network.
    static func chainLogoURL(_ chainId: Int) -> String? {
        bundled(chainLogoAsset(chainId: wire(chainId)))
    }

    /// A coin's mark. `tokenAddress` is the contract — `nil` for the chain's
    /// own coin, never "" (an empty contract is one the rule cannot place, so
    /// it gets no logo).
    static func token(chainId: Int, symbol: String, tokenAddress: String?) -> MarkView {
        tokenMark(chainId: wire(chainId), symbol: symbol, tokenAddress: tokenAddress)
    }

    /// A network drawn as itself: its own logo, its coin's letters under it,
    /// never a badge.
    static func chain(chainId: Int, nativeSymbol: String) -> MarkView {
        chainMark(chainId: wire(chainId), nativeSymbol: nativeSymbol)
    }

    /// The core's bundle-relative asset path → the bundled file's URL, or
    /// `nil` when the build carries no such file (the glyph is drawn).
    /// Looked up once per path: the bundle does not change while the app runs.
    static func bundled(_ asset: String?) -> String? {
        guard let asset, !asset.isEmpty, !asset.contains("..") else { return nil }
        if let known = resolved.withLock({ $0[asset] }) { return known }
        var url: String?
        if let root = Bundle.main.resourceURL {
            let file = root.appendingPathComponent(asset)
            if FileManager.default.fileExists(atPath: file.path) { url = file.absoluteString }
        }
        resolved.withLock { $0[asset] = .some(url) }
        return url
    }

    /// asset path → its bundled URL (`nil` inside: not shipped).
    private static let resolved = OSAllocatedUnfairLock(initialState: [String: String?]())

    /// The core's chain ids are `u32`. One that is not (negative, or past
    /// `u32`) is chain 0, on which the core names no logo — a glyph rather
    /// than a guess.
    private static func wire(_ chainId: Int) -> UInt32 {
        UInt32(exactly: chainId) ?? 0
    }
}

extension MarkView {
    /// The mark's logo as the views take it: the bundled file's URL, or none.
    var logoUrls: [String] { Marks.bundled(logoAsset).map { [$0] } ?? [] }

    /// The badge chain's bundled logo; `nil` with no badge, or none shipped.
    var badgeLogoUrl: String? { Marks.bundled(badgeLogoAsset) }
}
