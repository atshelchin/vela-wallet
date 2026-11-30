//
//  AirKeysTests.swift
//  VelaWalletTests
//
//  Spec 110 I4 on iOS, against the host core: the accounts this device
//  learned (B41), the press claiming the machine's request (B42), the code's
//  request and digits, every filmed file judged (B43), the wait (B46), the
//  remembered speed (B45), the `accounts` code read, and where "Approve with
//  AirKeys" stands in for "Sign with another wallet".
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct AirKeysTests {

    /// The core's vector (`airkeys_bridge` test): AirKeys #0 of the vectors'
    /// phrase asked to approve a USDC transfer on Safe 0x4F20…FE64, Ethereum.
    nonisolated static let owner = "0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158"
    nonisolated static let safe = "0x4F2083f5fBede34C2714aFfb3105539775f7FE64"
    static let tx: [String: Any] = [
        "to": "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", "value": "0",
        "data": "0xa9059cbb0000000000000000000000008617e340b3d01fa5f11f306f4090fd50e238070d0000000000000000000000000000000000000000000000000000000005f5e100",
        "operation": 0, "safeTxGas": "0", "baseGas": "0", "gasPrice": "0",
        "gasToken": "0x0000000000000000000000000000000000000000",
        "refundReceiver": "0x0000000000000000000000000000000000000000", "nonce": "7",
    ]
    nonisolated static let digest = "0x795ac3d267f0ba3277ca5358234e5942ab5fb7db614cc11b5389c078840cbbb7"
    nonisolated static let signature = "0x1590776357a2dba9f1187c3dad42bef1e7bd1fe6e74f76c95e7e9e2bfe1e50021e5dbf6061d295a86cf110f96610edc79a8f7e2ad2c3f2faccfaaf0e89d85be91c"
    /// The id 16 zero bytes make.
    nonisolated static let zeroId = String(repeating: "0", count: 32)

    private func defaults() -> UserDefaults {
        let name = "airkeys-tests-\(UUID().uuidString)"
        let d = UserDefaults(suiteName: name)!
        d.removePersistentDomain(forName: name)
        return d
    }

    private func reply(id: String = AirKeysTests.zeroId, address: String = AirKeysTests.owner,
                       digest: String = AirKeysTests.digest, signature: String = AirKeysTests.signature) -> Data {
        Data(#"{"airkeys":1,"type":"evm-signed","id":"\#(id)","address":"\#(address)","digest":"\#(digest)","signature":"\#(signature)"}"#.utf8)
    }

    private func accounts(_ list: [(Int, String)], network: String = "evm") -> Data {
        let entries = list.map { #"{"network":"\#(network)","index":\#($0.0),"address":"\#($0.1)"}"# }.joined(separator: ",")
        return Data(#"{"airkeys":1,"type":"accounts","accounts":[\#(entries)]}"#.utf8)
    }

    private func request(_ hash: String = AirKeysTests.digest, owners: [String] = [AirKeysTests.owner],
                         send: Any = NSNull(), chainId: Int = 1) -> [String: Any] {
        ["chainId": chainId, "safe": Self.safe, "tx": Self.tx, "safeTxHash": hash, "owners": owners, "send": send]
    }

    private func signing(learned: Bool = true) -> AirKeysSigning {
        let d = defaults()
        let signing = AirKeysSigning(kept: AirKeysKept(defaults: d), speeds: AirKeysSpeedChoice(defaults: d))
        if learned { signing.learn([AirKeysAccount(index: 0, address: Self.owner)]) }
        return signing
    }

    private func approval(_ answer: @escaping ([String: Any]) -> Void = { _ in },
                          waitMs: UInt64 = 300_000, txJson: String? = nil) -> AirKeysApproval {
        let tx = txJson ?? String(decoding: try! JSONSerialization.data(withJSONObject: Self.tx), as: UTF8.self)
        let request = AirKeysRequest(chainId: 1, safe: Self.safe, txJson: tx, safeTxHash: Self.digest,
                                     account: AirKeysAccount(index: 0, address: Self.owner), answer: answer)
        return AirKeysApproval(request: request, speeds: AirKeysSpeedChoice(defaults: defaults()), waitMs: waitMs,
                               random: { Data(count: $0) })
    }

    // MARK: - B41: what this device learned

    @Test func anAccountLearnedIsFoundByItsAddressInAnyCaseAndKeptAsTheCodeSpeltIt() {
        let kept = AirKeysKept(defaults: defaults())
        #expect(kept.account(of: Self.owner) == nil)
        kept.keep([AirKeysAccount(index: 3, address: Self.owner)])
        #expect(kept.account(of: Self.owner.lowercased()) == AirKeysAccount(index: 3, address: Self.owner))
        #expect(kept.all == [AirKeysAccount(index: 3, address: Self.owner)])
        #expect(kept.account(of: Self.safe) == nil)
    }

    @Test func theSpeedIsFastFirstAndThenThePersonsLastChoice() {
        let d = defaults()
        let speeds = AirKeysSpeedChoice(defaults: d)
        #expect(speeds.current == .fast)
        speeds.current = .ultra
        #expect(AirKeysSpeedChoice(defaults: d).current == .ultra)
        #expect(d.string(forKey: "vela.lumen.speed") == "ultra", "the web's key and word")
    }

    // MARK: - B42: the press claims the machine's request

    @Test func aRequestNobodyPressedForGoesToTheOutsideWallet() {
        let signing = signing()
        #expect(!signing.claim(request()) { _ in })
        #expect(signing.screen == nil)
    }

    @Test func thePressedRequestIsShownAsACodeWithTheDigitsThePhoneShows() throws {
        let signing = signing()
        signing.expect(chainId: 1, safeTxHash: Self.digest.uppercased().replacingOccurrences(of: "0X", with: "0x"), owner: Self.owner.lowercased())
        var outcome: [String: Any]?
        #expect(signing.claim(request()) { outcome = $0 })
        guard case .approve(let flow)? = signing.screen else { Issue.record("no code on screen"); return }
        #expect(flow.step == .code)
        let pending = try #require(flow.pending)
        #expect(pending.digits == "795ac3d2")
        #expect(pending.safeTxHash.lowercased() == Self.digest)
        #expect(pending.id.count == 32)
        #expect(pending.from == AirKeysAccount(index: 0, address: Self.owner))
        #expect(flow.sender != nil)
        #expect(signing.expected == nil, "a press is claimed once")
        flow.cancel()
        #expect(outcome?["kind"] as? String == "cancelled")
        #expect(signing.screen == nil)
    }

    @Test func anotherProposalAnotherNetworkOrASendIsNotClaimed() {
        let signing = signing()
        signing.expect(chainId: 1, safeTxHash: Self.digest, owner: Self.owner)
        #expect(!signing.claim(request("0x" + String(repeating: "1", count: 64))) { _ in })
        #expect(!signing.claim(request(chainId: 100)) { _ in })
        #expect(!signing.claim(request(send: ["to": Self.safe])) { _ in })
        #expect(signing.expected != nil)
        signing.forget(Self.digest.uppercased().replacingOccurrences(of: "0X", with: "0x"))
        #expect(signing.expected == nil)
    }

    @Test func aMemberTheRequestDoesNotNameOrThisDeviceDidNotLearnIsCancelledNotGuessed() {
        let other = signing()
        other.expect(chainId: 1, safeTxHash: Self.digest, owner: Self.owner)
        var outcome: [String: Any]?
        #expect(other.claim(request(owners: [Self.safe])) { outcome = $0 })
        #expect(outcome?["kind"] as? String == "cancelled")
        #expect(other.screen == nil)

        let unknown = signing(learned: false)
        unknown.expect(chainId: 1, safeTxHash: Self.digest, owner: Self.owner)
        outcome = nil
        #expect(unknown.claim(request()) { outcome = $0 })
        #expect(outcome?["kind"] as? String == "cancelled")
    }

    // MARK: - B43: every filmed file judged

    @Test func theAnswerIsTheOwnersEcdsaApprovalAndAnythingElseIsDroppedWhileFilmingGoesOn() throws {
        var outcome: [String: Any]?
        let flow = approval { outcome = $0 }
        flow.begin()
        #expect(!flow.filmed(reply()), "nothing is taken before the camera is up")
        flow.scanAnswer()
        #expect(flow.step == .film)

        #expect(!flow.filmed(accounts([(0, Self.owner)])))
        #expect(flow.dropped == .notAnAnswer)
        #expect(flow.droppedKey == "home.multisig.airkeys.notAnswer")
        #expect(!flow.filmed(reply(id: "f" + String(repeating: "0", count: 31))))
        #expect(flow.dropped == .otherRequest)
        #expect(!flow.filmed(reply(address: Self.safe)))
        #expect(flow.dropped == .noMatch)
        #expect(!flow.filmed(reply(digest: "0x" + String(repeating: "a", count: 64))))
        #expect(flow.dropped == .noMatch)
        // The same signature with s past n/2 (n − s, v flipped).
        let sig = Self.signature.dropFirst(2)
        let s = String(sig.dropFirst(64).prefix(64))
        let high = "0x" + sig.prefix(64) + Self.minus(s) + (sig.suffix(2) == "1c" ? "1b" : "1c")
        #expect(!flow.filmed(reply(signature: high)))
        #expect(flow.dropped == .noMatch)
        #expect(flow.step == .film)
        #expect(outcome == nil, "nothing ends the wait but the answer")

        flow.showCode()
        #expect(flow.step == .code)
        #expect(flow.dropped == nil)
        flow.scanAnswer()
        #expect(flow.filmed(reply()))
        #expect(outcome?["kind"] as? String == "approved")
        let approvalOut = try #require(outcome?["approval"] as? [String: Any])
        #expect(approvalOut["owner"] as? String == Self.owner)
        #expect(approvalOut["signature"] as? String == Self.signature)
        #expect(flow.pending == nil)
    }

    /// n − s for secp256k1, as 64 hex digits.
    static func minus(_ sHex: String) -> String {
        let n = Array("fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141")
        let s = Array(sHex)
        var out = [Character](repeating: "0", count: 64)
        var borrow = 0
        for i in stride(from: 63, through: 0, by: -1) {
            var d = Int(String(n[i]), radix: 16)! - Int(String(s[i]), radix: 16)! - borrow
            borrow = d < 0 ? 1 : 0
            if d < 0 { d += 16 }
            out[i] = Character(String(d, radix: 16))
        }
        return String(out)
    }

    // MARK: - B46, B45, too large

    @Test func theWaitEndsWithNothingTakenAndStartAgainMakesANewRequest() async throws {
        var outcome: [String: Any]?
        let flow = approval({ outcome = $0 }, waitMs: 50)
        flow.begin()
        let first = try #require(flow.pending?.id)
        try await Task.sleep(nanoseconds: 400_000_000)
        #expect(flow.step == .timedOut)
        #expect(flow.pending == nil && flow.sender == nil)
        #expect(outcome == nil, "the request stays open: Start again or Close")
        flow.begin()
        #expect(flow.step == .code)
        #expect(flow.pending?.id == first, "the test's random is fixed; a real press draws a new one")
        flow.cancel()
        #expect(outcome?["kind"] as? String == "cancelled")
    }

    @Test func theSpeedChangesTheCodeAndIsRemembered() {
        let d = defaults()
        let request = AirKeysRequest(chainId: 1, safe: Self.safe,
                                     txJson: String(decoding: try! JSONSerialization.data(withJSONObject: Self.tx), as: UTF8.self),
                                     safeTxHash: Self.digest, account: AirKeysAccount(index: 0, address: Self.owner)) { _ in }
        let flow = AirKeysApproval(request: request, speeds: AirKeysSpeedChoice(defaults: d), random: { Data(count: $0) })
        #expect(flow.speed == .fast)
        flow.begin()
        flow.setSpeed(.slow)
        #expect(flow.speed == .slow)
        #expect(AirKeysSpeedChoice(defaults: d).current == .slow)
    }

    @Test func aRequestPastAirKeysLimitIsNotShown() {
        var tx = Self.tx
        tx["data"] = "0x" + String(repeating: "ab", count: 600_000)
        let json = String(decoding: try! JSONSerialization.data(withJSONObject: tx), as: UTF8.self)
        let flow = approval(txJson: json)
        flow.begin()
        #expect(flow.step == .tooLarge)
        #expect(flow.sender == nil)
    }

    @Test func aTransactionTheCoreCannotReadShowsNothing() {
        let flow = approval(txJson: #"{"to":"nope"}"#)
        flow.begin()
        #expect(flow.step == .cannot)
        #expect(flow.pending == nil)
    }

    // MARK: - "Scan AirKeys"

    @Test func oneEvmAccountIsTakenAtOnceSeveralArePickedAndEveryOneIsKept() {
        let signing = signing(learned: false)
        signing.openScan()
        guard case .scan(let flow)? = signing.screen else { Issue.record("no scan screen"); return }
        #expect(!flow.filmed(reply()))
        #expect(flow.droppedKey == "home.multisig.airkeys.notAccounts")
        #expect(!flow.filmed(accounts([(0, "bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu")], network: "bitcoin")))
        #expect(flow.droppedKey == "home.multisig.airkeys.noEvm")
        #expect(flow.filmed(accounts([(0, Self.owner)])))
        #expect(signing.screen == nil)
        #expect(signing.picked?.account == AirKeysAccount(index: 0, address: Self.owner))
        #expect(signing.account(of: Self.owner) != nil)

        let several = [(1, "0xD400866e00B055B20752a826CD5C89b811de130b"), (2, "0x031d7D57c99CAF891e1C250554691Fd12D84772b")]
        signing.openScan()
        guard case .scan(let pick)? = signing.screen else { Issue.record("no scan screen"); return }
        #expect(pick.filmed(accounts(several)))
        #expect(pick.found?.map(\.index) == [1, 2])
        #expect(signing.account(of: several[1].1) != nil, "kept when the code is read")
        pick.pick(AirKeysAccount(index: 2, address: several[1].1))
        #expect(signing.picked?.account.index == 2)
        #expect(signing.screen == nil)
        let picked = signing.picked!
        signing.took(picked)
        #expect(signing.picked == nil)
    }

    // MARK: - The proposal's sheet

    @Test func anAirKeysMemberIsOfferedItsOwnButtonAndTheOtherWalletButtonOnlyForTheRest() throws {
        let one = MultisigViewsTests.one, three = MultisigViewsTests.three, hash = MultisigViewsTests.hash
        let signers = #"{"100:\#(hash)":{"rows":[{"owner":"\#(three)","kind":"wallet"}],"outside":["\#(three)"],"in_vela":[],"either":[],"contract":[],"enough":false}}"#
        let json = MultisigViewsTests.proposalsJson(
            item: MultisigViewsTests.item(approved: 1, status: "pending"),
            standing: #"{"kind":"progress","approved":1,"threshold":2}"#, extra: ""
        ).replacingOccurrences(of: "\"signers\":{}", with: "\"signers\":\(signers)")
        let view = try #require(MultisigMachine.decode(
            MsProposalsView.self, from: try JSONSerialization.jsonObject(with: Data(json.utf8))
        ))
        let words = MsWords(loc: Loc(overrideTag: "en", preferredLanguages: []), hub: nil,
                            localNames: [one.lowercased(): "Parallel One"])
        let model = MsProposalModel(item: try #require(view.items.first), view: view, words: words, account: nil)
        let kept: (String) -> Bool = { $0.caseInsensitiveCompare(three) == .orderedSame }
        #expect(model.offersAirKeys(three.lowercased(), kept: kept))
        #expect(!model.offersAirKeys(one, kept: { _ in true }), "a Vela member here is never asked by camera")
        #expect(!model.offersOutsideWallet(besides: kept), "in place of Sign with another wallet for that member")
        #expect(model.offersOutsideWallet(besides: { _ in false }))
        #expect(model.offersOutsideWallet, "the old rule stands where nothing is kept")
    }
}
