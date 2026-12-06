//
//  IdentityLiveTests.swift
//  VelaWalletTests
//
//  The name waterfall against the real registries, behind the usual flag:
//
//      xcodebuild test ... -only-testing:VelaWalletTests/IdentityLiveTests \
//        OTHER_SWIFT_FLAGS='$(inherited) -DVELA_LIVE_TESTS'
//

#if VELA_LIVE_TESTS

import Foundation
import Testing
@testable import VelaWallet

@MainActor
@Suite(.serialized)
struct IdentityLiveTests {

    /// The most famously-named address on Ethereum. Public, and not ours.
    private let vitalik = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"

    private func fresh() -> (VelaStore, RpcPool, RecipientIdentity) {
        let defaults = UserDefaults(suiteName: UUID().uuidString)!
        let store = VelaStore(defaults: defaults)
        let accounts = AccountStore(defaults: defaults)
        let pool = RpcPool(store: store, accounts: accounts)
        pool.boot()
        return (store, pool, RecipientIdentity(store: store, pool: pool, accounts: accounts))
    }

    /// ENS reverse resolution, end to end: `namehash("<addr>.addr.reverse")` →
    /// `registry.resolver(node)` → `resolver.name(node)` — and then, since
    /// FR-010, the name back FORWARD through `vela_core::app::name_verify`
    /// before it counts.
    ///
    /// Every step is one this client computes itself, so a wrong namehash, a
    /// mis-sliced resolver word or a mis-decoded string all show up here as
    /// "nobody could name them" — and so, now, does a forward lookup this
    /// shell fails to carry: vitalik.eth is verified because its forward
    /// record really does point back at this address.
    @Test func ensNamesResolveThroughTheWaterfall() async {
        let (store, _, identity) = fresh()
        guard let found = await identity.resolve(vitalik) else {
            Issue.record("ENS did not name the most-named address on Ethereum")
            return
        }
        #expect(found.name == "vitalik.eth")
        #expect(found.source == "ENS")
        print("[live] \(vitalik) is \(found.name) (\(found.source))")

        // Only positive answers are cached — and this one is, so the second
        // lookup asks nobody.
        let cached = store.readObject("recipient_id.v2:" + vitalik.lowercased())
        #expect((cached["identity"] as? [String: Any])?["name"] as? String == "vitalik.eth")
    }

    /// An address with no name anywhere stays `nil` — not an invented label,
    /// and not an error.
    @Test func anUnnamedAddressStaysUnnamed() async {
        let (store, _, identity) = fresh()
        // A burn-adjacent address nobody has ever registered a name for.
        let nobody = "0x000000000000000000000000000000000000dEaD"
        #expect(await identity.resolve(nobody) == nil)
        #expect(store.readObject("recipient_id.v2:" + nobody.lowercased()).isEmpty,
                "an absence was cached")
    }

}

#endif
