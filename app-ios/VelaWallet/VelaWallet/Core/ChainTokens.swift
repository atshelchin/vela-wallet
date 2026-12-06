//
//  ChainTokens.swift
//  VelaWallet
//
//  What the token registry knows about one chain — the core's built-in
//  stablecoins (spec 111 B4: USDC, USDT / USDT0 and DAI where the issuer
//  deployed them, each checked on chain by the generator).
//
//  Nothing is fetched: the list ships in the core, and this reads it from the
//  core's balance read plan (`balanceReadPlan`'s `stable` slots), the same
//  rows the balance read counts. `token_trust` takes them as the
//  `eth_getLogs` allowlist and the trusted receive set. There is no wrapped
//  native any more (B4: the table is stablecoins only).
//

import Foundation
import VelaCore

nonisolated enum ChainTokens {

    struct Facts {
        /// Canonical stablecoin contracts on this chain.
        let stables: [String]
    }

    /// One chain's built-in stablecoins, or `nil` when it has none — which
    /// the caller passes on as silence, never as an empty allowlist.
    static func facts(chainId: Int) -> Facts? {
        guard let chain = UInt32(exactly: chainId),
              let plan = try? balanceReadPlan(chainId: chain, customJson: "")
        else { return nil }
        let stables = plan.filter { $0.kind == "stable" }.compactMap(\.contract)
        return stables.isEmpty ? nil : Facts(stables: stables)
    }
}
