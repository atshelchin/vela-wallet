//
//  ElumeTests.swift
//  VelaWalletTests
//
//  Spec 110 I2, I3 on the phone, against the host core: what the explained
//  block draws from where it stands (folded on the form, Elume's words on the
//  status and the result, never the signed-out link on a result); that
//  Elume is asked only about the request the press armed, and that an answer
//  over another challenge shows nothing (B5); `payment_required` and
//  `sign_in` as the two offers (a dead credential forgotten); Disconnect
//  forgetting first whatever Elume answers; a sign-in Elume cannot serve
//  signing nothing; the label (B40).
//

import CryptoKit
import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct ElumeTests {
    private let loc = Loc(overrideTag: "en", preferredLanguages: [])
    private let account = "0x00000000000000000000000000000000000000b0"

    private func link() -> ElumeLink {
        let defaults = UserDefaults(suiteName: "vela.elume.tests.\(UUID().uuidString)") ?? .standard
        return ElumeLink(vault: MemoryTokenVault(), shelf: VelaStore(defaults: defaults))
    }

    private func signedIn(_ link: ElumeLink) {
        let now = UInt64(Date().timeIntervalSince1970 * 1000)
        link.adoptForBoard(CoreJSON.string([
            "site": link.site, "address": account, "client_id": "cl_test", "client_token": "elume_ct_test",
            "installation": "test-installation-000000", "expires_at_ms": now + 90 * 24 * 3600 * 1000,
        ]))
    }

    /// A real SignThis request, as the core builds it for a message.
    private func request() throws -> String {
        let message = "0x" + Data("Explain me".utf8).hexString
        let params = "[\"\(message)\",\"\(account)\"]"
        let original = try #require(signMessageHash(method: "personal_sign", paramsJson: params))
        let digest = try safeMessageHash(originalHash: original, chainId: 1, safeAddress: account)
        let input = TrustedSignerInput(
            method: "personal_sign", paramsJson: params, origin: "https://site.example", chainId: 1,
            chainName: "Ethereum", nativeSymbol: "ETH", account: account, accountName: "Test",
            credentialIdsHex: ["aabbcc"], calls: []
        )
        return try signthisSignatureRequest(input: input, draft: nil, id: Data(repeating: 9, count: 16),
                                            digest: digest, channel: "web").request
    }

    /// An Elume that answers with the block the core expects — or with its
    /// challenge changed (`tamper`), or with `status`.
    private func elume(_ link: ElumeLink, status: UInt16 = 200, tamper: Bool = false,
                       error: String? = nil, asked: @escaping () -> Void = {}) {
        link.transport = { http in
            asked()
            if let error { return (status, error) }
            let body = try CoreJSON.object(http.body ?? "{}")
            let sent = body["signthis"] as? String ?? ""
            let request = try CoreJSON.object(sent)
            let expect = ((request["params"] as? [String: Any])?["expect"] as? String ?? "").lowercased()
            let hash = "0x" + Data(SHA256.hash(data: Data(sent.utf8))).hexString
            let answer: [String: Any] = [
                "signthis": [
                    "requestHash": hash, "id": request["id"] as? String ?? "", "fingerprintOf": "challenge",
                    "challenge": tamper ? "0x" + String(repeating: "11", count: 32) : expect,
                    "fingerprint": String(expect.dropFirst(2).prefix(8)), "expect": expect, "matches": true,
                ],
                "explanation": [
                    "plain": ["text": "This signs a message for a site.", "basis": "Verified"],
                    "lines": [["text": "Nothing moves.", "basis": "Simulated"]],
                ],
            ]
            return (status, CoreJSON.string(answer))
        }
    }

    private func settled(_ explain: ElumeExplain) async {
        for _ in 0..<500 where explain.waiting { try? await Task.sleep(nanoseconds: 10_000_000) }
    }

    // MARK: The block's model

    private func model(_ surface: ElumeBlockModel.Surface, signedIn: Bool = true, waiting: Bool = false,
                       just: Bool = false, outcome: ElumeOutcome? = nil) -> ElumeBlockModel? {
        ElumeBlockModel.of(.init(surface: surface, account: account, signedIn: signedIn, signingIn: false,
                                 failed: false, justSignedIn: just, waiting: waiting, outcome: outcome),
                           ElumeWords.of(loc))
    }

    @Test func theFormHoldsAtMostOneQuietLine() {
        guard case .offer(let action, let note, false, nil, _)? = model(.form, signedIn: false) else {
            Issue.record("signed out: the offer"); return
        }
        #expect(action == "Explain with Elume")
        #expect(note == "Elume sees each request it explains.")
        #expect(model(.form, just: true) == .note("Elume explains it when SignThis opens."))
        #expect(model(.form) == nil, "signed in, nothing asked: nothing")
        #expect(model(.form, outcome: .signedOut(handoff: "x")) == nil)
    }

    @Test func backOnTheFormAndOnAResultElumesWordsAreDrawn() {
        let shown = ElumeOutcome.shown(plain: ElumeLine(text: "Plain.", grade: .fact),
                                       lines: [ElumeLine(text: "More.", grade: .inference)], warnings: 0,
                                       handoff: "https://elume.dev/inspect#r=x")
        for surface in [ElumeBlockModel.Surface.form, .status, .result] {
            guard case .shown(_, let plain, let lines, _, nil, false, "Read it on Elume", _)? =
                    model(surface, outcome: shown)
            else { Issue.record("\(surface): Elume's words"); continue }
            #expect(plain?.gradeLabel == "Fact")
            #expect(lines.map(\.gradeLabel) == ["Inference"])
        }
        #expect(model(.status, waiting: true) == .waiting("Elume is reading this…"))
        #expect(model(.result, outcome: .signedOut(handoff: "x")) == nil, "a result never offers the free link")
        #expect(model(.status, outcome: .mismatch) == nil)
        #expect(model(.result, outcome: .quiet) == nil)
    }

    @Test func whatElumeSaysToWatchIsItsOwnCautionLine() {
        let watched = ElumeOutcome.shown(plain: nil, lines: [ElumeLine(text: "Look.", grade: .claim)], warnings: 1,
                                         handoff: "h")
        guard case .shown(_, _, _, _, let warning?, true, _, _)? = model(.status, outcome: watched) else {
            Issue.record("a caution, one line"); return
        }
        #expect(warning == "Elume flags something to check.")
        #expect(model(.status, outcome: .payment(reason: "no_points", handoff: "h"))
                == .link(text: "No Elume points left.", readLabel: "Read it on Elume", readUrl: "h"))
        #expect(model(.status, outcome: .payment(reason: "no_plan", handoff: "h"))
                == .link(text: "No Elume plan.", readLabel: "Read it on Elume", readUrl: "h"))
    }

    // MARK: The explanation

    @Test func onlyTheArmedRequestIsExplainedAndOnlyOverTheCoresChallenge() async throws {
        let link = link()
        signedIn(link)
        let explain = ElumeExplain()
        explain.link = link
        var asked = 0
        elume(link) { asked += 1 }
        let request = try request()

        explain.reset("sheet-1")
        explain.handed(account: account, request: request)
        #expect(asked == 0 && !explain.waiting, "nothing armed: nothing sent")

        explain.arm(account: account.uppercased().replacingOccurrences(of: "0X", with: "0x"), requestId: "sheet-1")
        explain.handed(account: account, request: request)
        #expect(explain.waiting)
        await settled(explain)
        #expect(asked == 1)
        guard case .shown(let plain?, let lines, 0, let handoff)? = explain.outcome else {
            Issue.record("the block, bound to the challenge"); return
        }
        #expect(plain.text == "This signs a message for a site." && plain.grade == .fact)
        #expect(lines == [ElumeLine(text: "Nothing moves.", grade: .simulation)])
        #expect(handoff.hasPrefix("https://elume.dev/inspect#r="))
        #expect(explain.holds("sheet-1"))

        // Armed once: the next request of the same account is not sent.
        explain.handed(account: account, request: request)
        #expect(asked == 1)

        // Another challenge: nothing shown.
        elume(link, tamper: true)
        explain.reset("sheet-2")
        explain.arm(account: account, requestId: "sheet-2")
        explain.handed(account: account, request: request)
        await settled(explain)
        #expect(explain.outcome == .mismatch)
        #expect(ElumeBlockModel.of(.init(surface: .status, account: account, signedIn: true, signingIn: false,
                                         failed: false, justSignedIn: false, waiting: false,
                                         outcome: explain.outcome), ElumeWords.of(loc)) == nil)
        #expect(!explain.holds("sheet-2"))
    }

    @Test func paymentIsAnOfferAndSignInForgetsTheCredential() async throws {
        let link = link()
        signedIn(link)
        let explain = ElumeExplain()
        explain.link = link
        let request = try request()

        elume(link, status: 402, error: #"{"code":"payment_required","reason":"no_plan"}"#)
        explain.reset("p")
        explain.arm(account: account, requestId: "p")
        explain.handed(account: account, request: request)
        await settled(explain)
        guard case .payment("no_plan", _)? = explain.outcome else { Issue.record("payment"); return }
        #expect(link.signedIn(account), "a plan missing is not a dead credential")

        elume(link, status: 401, error: #"{"code":"sign_in","reason":"client_unknown"}"#)
        explain.reset("s")
        explain.arm(account: account, requestId: "s")
        explain.handed(account: account, request: request)
        await settled(explain)
        guard case .signIn? = explain.outcome else { Issue.record("sign_in"); return }
        #expect(!link.signedIn(account), "forgotten: the next sheet offers to sign in")

        // Signed out: the free link only, nothing sent.
        var asked = false
        elume(link) { asked = true }
        explain.reset("o")
        explain.arm(account: account, requestId: "o")
        explain.handed(account: account, request: request)
        #expect(!asked)
        guard case .signedOut(let handoff)? = explain.outcome else { Issue.record("signed out"); return }
        #expect(handoff.hasPrefix("https://elume.dev/inspect#r="))
    }

    // MARK: The link

    @Test func disconnectForgetsFirstWhateverElumeAnswers() async {
        let link = link()
        signedIn(link)
        #expect(link.signedIn(account))
        link.transport = { _ in throw URLError(.notConnectedToInternet) }
        let told = await link.disconnect(account)
        #expect(!told, "Elume could not be told")
        #expect(link.credential(account) == nil, "the token is not here either way")
    }

    @Test func aSignInElumeCannotServeSignsNothing() async {
        let link = link()
        var signed = false
        link.signer = { _, _, _, _, _ in
            signed = true
            throw CancellationError()
        }
        link.transport = { _ in (503, #"{"code":"not_configured"}"#) }
        let outcome = await link.signIn(account)
        guard case .failed = outcome else { Issue.record("failed"); return }
        #expect(!signed, "nothing was handed to SignThis")
        #expect(!link.signedIn(account))
    }

    @Test func theLabelIsTheKindOfClient() {
        #expect(["iPhone", "iPad"].contains(ElumeLink.label))
        #expect(elumeLabelOk(label: ElumeLink.label))
        #expect(ElumeLink.shared.site == elumeDefaultSite(), "no override outside a debug launch")
    }

    @Test func theCoresAnswerIsReadStrictly() {
        #expect(ElumeOutcome.of(json: #"{"ok":{"kind":"mismatch"}}"#) == .mismatch)
        #expect(ElumeOutcome.of(json: #"{"ok":{"kind":"quiet"}}"#) == .quiet)
        #expect(ElumeOutcome.of(json: "not json") == .quiet)
        #expect(ElumeOutcome.of(json: #"{"ok":{"kind":"payment","reason":"no_points","handoff":"h"}}"#)
                == .payment(reason: "no_points", handoff: "h"))
        let shown = ElumeOutcome.of(json: #"{"ok":{"kind":"shown","plain":null,"lines":[{"text":"A","grade":"claim","source":"explained"},{"text":"B","grade":"unknown"}],"warnings":2,"handoff":"h"}}"#)
        #expect(shown == .shown(plain: nil, lines: [ElumeLine(text: "A", grade: .claim)], warnings: 2, handoff: "h"))
    }
}
