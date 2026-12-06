//
//  Spec099Tests.swift
//  VelaWalletTests
//
//  Spec 099 on iOS: every rule is the core's (「跨端同样要使用 crux core 来保持
//  规则逻辑一致性」), so these tests drive the REAL core through the shell's
//  wiring and check the shell asks it the right question and does what it
//  answers:
//
//  - the signing confirm's gate (`signConfirmState`) and its line;
//  - the landing's countdown (`landingPace`), from the relay's send;
//  - a passkey failure carries its kind, and the sheet names the signer.
//

import Foundation
import SwiftUI
import Testing
import VelaCore
@testable import VelaWallet

private let dapp = "https://dapp.example"
private let a1 = "0x1111111111111111111111111111111111111111"

// MARK: - The signing confirm's gate (FR-010)

@MainActor
struct ConfirmGateTests {

    private let loc = Loc(overrideTag: "en", preferredLanguages: [])

    /// A machine's own idle view, patched — the real wire, so the core reads it.
    private func view(_ bridge: CoreBridge, _ patch: [String: Any]) throws -> String {
        var object = try CoreJSON.object(bridge.view())
        for (key, value) in patch { object[key] = value }
        return CoreJSON.string(object)
    }

    private func openSign(_ patch: [String: Any] = [:]) throws -> String {
        try view(SignRequestCore(), (["confirm_gate_open": true, "confirm_block": NSNull()] as [String: Any])
            .merging(patch) { $1 })
    }

    private func guardView(_ patch: [String: Any] = [:]) throws -> String {
        try view(ApprovalGuardCore(), (["confirm_allowed": true, "surface": "none"] as [String: Any])
            .merging(patch) { $1 })
    }

    private func clear(_ surface: String, resolving: Bool = false) throws -> String {
        try view(ClearSigningCore(), ["surface": surface, "resolving": resolving])
    }

    private func estimate(_ tier: String) -> [String: Any] {
        [
            "chain_id": 100, "total_wei": "2100000000000000", "max_fee_per_gas": "2000000000",
            "network_fee_per_gas": "1000000000", "relayer_fee_per_gas": "1000000000",
            "bundler_gas_price": "1000000000", "in_band_gas_basis": "0",
            "effective_gas_price": NSNull(), "max_gas_price": NSNull(), "total_gas": "21000",
            "deployed": true, "tier": tier, "quoted": true, "fee_asset": ["type": "native"],
            "fee_recipient": "0xfee",
        ]
    }

    private func fee(ready: Bool, busy: Bool = false, tier: String? = nil) throws -> String {
        try view(FeePolicyCore(), [
            "busy": busy, "confirm_fee_ready": ready,
            "fee": tier.map { estimate($0) as Any } ?? NSNull(),
        ])
    }

    private func gate(
        sign: String, guard guardJson: String, clear: String, fee: String?, speed: String? = nil
    ) -> SignConfirmStateWire {
        SignConfirmStateWire.of(sign: sign, guard: guardJson, clear: clear, fee: fee, speedTier: speed)
    }

    @Test func everyPartSaysYesAndTheConfirmArms() throws {
        let state = gate(sign: try openSign(), guard: try guardView(), clear: try clear("clear_sign"),
                         fee: try fee(ready: true, tier: "fast"), speed: "fast")
        #expect(state.enabled)
        #expect(state.block == nil && state.key == nil)
    }

    /// A message has no network fee: with no fee session at all, it arms —
    /// iOS's second copy of the gate (SigningController's) required a ready
    /// fee and would have kept a `personal_sign` shut forever.
    @Test func aMessageWithNoFeeArms() throws {
        let message = gate(sign: try openSign(), guard: try guardView(), clear: try clear("message_sign"), fee: nil)
        #expect(message.enabled)
        // The same request read as a transaction waits for its fee, and says so.
        let transaction = gate(sign: try openSign(), guard: try guardView(), clear: try clear("clear_sign"), fee: nil)
        #expect(!transaction.enabled)
        #expect(transaction.block == "fee_measuring")
        #expect(transaction.key == "componentsUi.signing.confirmBlock.feeMeasuring")
    }

    /// Spec 096 F7: a request still being read is not signable — the second
    /// iOS copy of the gate lacked this rule too.
    @Test func aRequestStillBeingReadIsShutAndSaysSo() throws {
        let state = gate(sign: try openSign(), guard: try guardView(),
                         clear: try clear("loading", resolving: true), fee: try fee(ready: true))
        #expect(!state.enabled)
        #expect(state.block == "reading")
        #expect(state.key == "componentsUi.signing.confirmBlock.reading")
    }

    @Test func anApprovalWithNoChoiceAndAShortFeeAndAnotherSpeedSayWhich() throws {
        let choice = gate(sign: try openSign(), guard: try guardView(["confirm_allowed": false, "surface": "approval_editor"]),
                          clear: try clear("clear_sign"), fee: try fee(ready: true))
        #expect(choice.block == "approval_choice")
        #expect(choice.key == "componentsUi.signing.confirmBlock.approvalChoice")

        let short = gate(sign: try openSign(), guard: try guardView(), clear: try clear("clear_sign"),
                         fee: try fee(ready: false, tier: "fast"), speed: "fast")
        #expect(short.block == "fee_short")
        // Issue #438: the fee section says a short coin; the confirm repeated it.
        #expect(short.key == nil)

        // Issue 681: the figure is another speed's — not this one's to sign.
        let another = gate(sign: try openSign(), guard: try guardView(), clear: try clear("clear_sign"),
                           fee: try fee(ready: true, tier: "fast"), speed: "slow")
        #expect(!another.enabled)
        #expect(another.block == "fee_measuring")
    }

    /// Spec 096 F8: a failure held on the sheet shuts the confirm, and its line
    /// says what opens it — Try again when the core offers it, else that the
    /// request has ended. Drawn under the confirm by the sheet's model.
    @Test func aHeldFailureNamesTheWayOn() throws {
        let held = { (retryable: Bool) throws -> SignConfirmStateWire in
            self.gate(
                sign: try self.view(SignRequestCore(), [
                    "confirm_gate_open": false, "confirm_block": "answered", "failure_retryable": retryable,
                ]),
                guard: try self.guardView(), clear: try self.clear("clear_sign"), fee: try self.fee(ready: true)
            )
        }
        let retry = try held(true)
        #expect(!retry.enabled)
        #expect(retry.block == "answered")
        #expect(retry.key == "componentsUi.signing.confirmBlock.answeredRetry")
        #expect(try held(false).key == "componentsUi.signing.confirmBlock.answered")

        // The sheet draws the line under the shut confirm, in the person's words.
        let model = SigningLive.model(
            fallback: SigningFixtures.build(.cs1, loc: loc),
            request: SigningController.Incoming(
                id: "r", method: "personal_sign", paramsJson: #"["0x68656c6c6f"]"#,
                origin: dapp, transportId: "t1", chainId: 100
            ),
            sign: .empty, clear: .empty, guard: .empty, fee: nil,
            context: SigningLive.Context(
                loc: loc, chainName: "Gnosis", chainDot: .green, nativeSymbol: "XDAI",
                walletName: "Me", walletAddress: a1
            ),
            gate: retry
        )
        #expect(model.confirm?.enabled == false)
        #expect(model.confirmBlockLine == loc.t("componentsUi.signing.confirmBlock.answeredRetry"))

        // A view that does not read keeps the confirm shut, silently.
        #expect(gate(sign: "{}", guard: try guardView(), clear: try clear("clear_sign"), fee: nil) == .shut)
    }
}

// MARK: - The landing's countdown (FR-011)

@MainActor
struct LandingPaceTests {

    private let loc = Loc(overrideTag: "en", preferredLanguages: [])
    private let op = "0x" + String(repeating: "cd", count: 32)

    @Test func theCoresPaceCountsFromTheRelaysSend() {
        let unsent = LandingPaceWire.of(sentAtMs: nil, typicalS: 5, nowMs: 60_000)
        #expect(unsent.waiting)
        #expect(unsent.progress == nil, "the ring roams")
        let noUsual = LandingPaceWire.of(sentAtMs: 1_000, typicalS: nil, nowMs: 60_000)
        #expect(noUsual.line == "none")
        let remaining = LandingPaceWire.of(sentAtMs: 1_000, typicalS: 10, nowMs: 5_000)
        #expect(remaining.line == "remaining")
        #expect(remaining.seconds == 6)
        #expect(LandingPaceWire.of(sentAtMs: 1_000, typicalS: 10, nowMs: 14_000).line == "elapsed")
        #expect(LandingPaceWire.of(sentAtMs: 1_000, typicalS: 10, nowMs: 30_000).line == "slow")
    }

    private func sign(op: String) -> SignViewWire {
        SignViewWire(
            surface: .sheet,
            request: SignRequestViewWire(
                id: "r1", method: "eth_sendTransaction", kind: .transaction, paramsJson: "[]",
                origin: dapp, dapp: nil, chainId: 100, signerAddress: nil
            ),
            isSigning: false, isSubmitting: false, pendingOpHash: op, error: nil, funding: nil,
            confirmGateOpen: false, reconcilePending: false, swipeAction: .dismiss, trackerHandoff: nil,
            notice: nil, globalChainId: 100, blocked: nil
        )
    }

    private func context(sentAt: Double?, now: Double) -> SigningLive.Context {
        var context = SigningLive.Context(
            loc: loc, chainName: "Gnosis", chainDot: .green, nativeSymbol: "XDAI",
            walletName: "Me", walletAddress: a1
        )
        context.track = TrackEntryWire(
            userOpHash: op, chainId: 100, recordIds: ["rec"], status: "pending", txHash: nil,
            polling: true, submittedAtMs: 1_000, outcome: "landing", relaySentAtMs: sentAt
        )
        context.typicalS = 5
        context.nowMs = now
        return context
    }

    /// Accepted, and the relay has not sent it: "the relay is sending it", no
    /// countdown — a minute in, never "taking longer than usual".
    @Test func beforeTheRelaySendsItTheLandingSaysSo() {
        let receipt = SigningLive.receipt(sign: sign(op: op), blocks: [], context: context(sentAt: nil, now: 61_000))
        #expect(receipt?.captions.contains(loc.t("send.txRelaySending")) == true)
        #expect(receipt?.captions.contains(loc.t("send.txWaitingConfirm")) == false)
        #expect(receipt?.eta == nil)
    }

    /// Once the relay has sent it, the chain's clock runs from that moment.
    @Test func onceSentTheChainsClockRunsFromTheSend() throws {
        let receipt = SigningLive.receipt(sign: sign(op: op), blocks: [], context: context(sentAt: 60_000, now: 61_000))
        #expect(receipt?.captions.contains(loc.t("send.txWaitingConfirm")) == true)
        let eta = try #require(receipt?.eta)
        #expect(eta.sentAtMs == 60_000)
        #expect(eta.lines(nowMs: 62_000).last == loc.t("send.txRemaining", vars: ["remaining": "3"]))
        #expect(eta.progress(nowMs: 62_000) != nil)
    }
}

// MARK: - The signer says how it failed (FR-013)

@MainActor
struct SignerKindTests {

    private let golden = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
    private let loc = Loc(overrideTag: "en", preferredLanguages: [])

    /// The spine keeps the passkey classifier's kind; a cancel stays a cancel.
    @Test func theSpineKeepsTheClassifiersKind() async {
        for kind in [FailureKind.notSupported, .notDiscoverable, .other] {
            let signer = CountingSigner()
            signer.failure = PasskeyFailure(kind: kind, message: "platform said no")
            let spine = UserOpSpine(
                relay: RelayClient(port: ScriptedRelayPort(), now: { 0 }, retryDelayMs: 0),
                accounts: ScriptedAccounts(), signer: { signer }
            )
            var caught: UserOpSpine.Failure?
            do {
                _ = try await spine.signMessage(chainId: 100, account: golden, originalHash: Data(count: 32))
            } catch let refused as UserOpSpine.Refused {
                caught = refused.failure
            } catch {}
            #expect(caught == .signer(kind: kind, message: "platform said no"))
        }
    }

    /// The outcome the core is told: `failed` with the kind's wire name, or
    /// `passkey_cancelled` for a cancel; every other failure names no signer.
    @Test func theOutcomeCarriesTheKindsWireName() {
        #expect(SignExecutor.signerFailed(.notSupported, "m")["signer"] as? String == "not_supported")
        #expect(SignExecutor.signerFailed(.notDiscoverable, "m")["signer"] as? String == "not_discoverable")
        #expect(SignExecutor.signerFailed(.other, "m")["signer"] as? String == "other")
        #expect(SignExecutor.signerFailed(.cancelled, "m")["type"] as? String == "passkey_cancelled")
        #expect(SignExecutor.failed("relay down")["signer"] is NSNull)
    }

    /// End to end through the real controller and core: the passkey cannot be
    /// used, the core names the signer, the confirm stays shut with its line,
    /// and the sheet says it in the signer's words — tried again only when a
    /// retry can help.
    @Test(.hangLimit)
    func theSheetNamesTheSigner() async throws {
        for (kind, expected, retryable) in [
            (FailureKind.notSupported, SignErrorKind.signerUnavailable, false),
            (.notDiscoverable, .signerNotDiscoverable, false),
            (.other, .signerFailed, true),
        ] {
            let signer = CountingSigner()
            signer.failure = PasskeyFailure(kind: kind, message: "platform said no")
            let port = ScriptedRelayPort()
            port.rpc["eth_getCode"] = .ok("0x")
            let relay = RelayClient(port: port, now: { 0 }, retryDelayMs: 0)
            let accounts = ScriptedAccounts()
            let store = VelaStore(defaults: UserDefaults(suiteName: "vela.tests.signer.\(UUID().uuidString)")!)
            let controller = SigningController(
                wallet: (address: golden, credentialId: "cred-1"),
                relay: relay, accounts: accounts,
                spine: UserOpSpine(relay: relay, accounts: accounts, signer: { signer }),
                store: store, pool: RpcPool(store: store, accounts: AccountStore(), offline: true),
                ports: SigningController.Ports(knownChains: { [100] })
            )
            controller.open(SigningController.Incoming(
                id: "m1", method: "personal_sign", paramsJson: #"["0x68656c6c6f","\#(golden)"]"#,
                origin: dapp, transportId: "tab-1", chainId: 100, grantedAddress: golden
            ))
            await Wait.until { controller.confirmState.enabled }
            #expect(controller.fee == nil, "a message has no fee session — and arms without one")
            controller.approve()
            await Wait.until { controller.sign.error != nil }

            #expect(controller.sign.error?.kind == expected, "\(kind)")
            #expect(signer.calls == 1)
            let gate = controller.confirmState
            #expect(!gate.enabled)
            #expect(gate.block == "answered")
            #expect(gate.key == (retryable
                ? "componentsUi.signing.confirmBlock.answeredRetry"
                : "componentsUi.signing.confirmBlock.answered"))

            let words = loc.t(try #require(expected.signerReasonKey))
            let receipt = SigningLive.receipt(
                sign: controller.shownSign, blocks: [],
                context: SigningLive.Context(
                    loc: loc, chainName: "Gnosis", chainDot: .green, nativeSymbol: "XDAI",
                    walletName: "Me", walletAddress: golden
                )
            )
            #expect(receipt?.stage == .failed)
            #expect(receipt?.captions.contains(words) == true, "\(kind): \(receipt?.captions ?? [])")
            #expect((receipt?.retry != nil) == retryable)
            #expect(SigningLive.statusBlocks(sign: controller.shownSign, loc: loc).contains {
                if case .warning(_, let text) = $0 { return text == words } else { return false }
            })
        }
    }
}
