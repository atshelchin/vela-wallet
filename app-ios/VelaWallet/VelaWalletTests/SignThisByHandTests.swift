//
//  SignThisByHandTests.swift
//  VelaWalletTests
//
//  Spec 110, "A phone and the extension", against the host core: a request
//  given by hand as a code, what the filming screen says of each file it
//  reads, paste as the way below it, the web page one press away, the
//  switch's venue, and the camera's gate (a fixture session films nothing).
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct SignThisByHandTests {
    private let loc = Loc(overrideTag: "en", preferredLanguages: [])

    private let operation = CoreJSON.string([
        "type": "register_passkey", "name": "By hand", "method": "platform", "exclude_credential_ids": [String](),
    ])

    /// No page is fetched in these tests: every check finds nothing.
    private func signer() -> SignThisSigner {
        SignThisSigner(loc: loc, checks: SignThisChecks(fetch: { _ in (nil, true) }), answers: SignThisAnswers(),
                       presents: false)
    }

    private struct NeverReached: Error { let stage: SignThisCardModel.Stage }

    private func until(_ signer: SignThisSigner, _ stage: SignThisCardModel.Stage) async throws -> SignThisCardModel {
        for _ in 0..<1000 {
            if let model = signer.cardModel, model.stage == stage, stage == .showCode || stage == .paste || model.asking {
                return model
            }
            try await Task.sleep(nanoseconds: 10_000_000)
        }
        throw NeverReached(stage: stage)
    }

    private func ceremony(_ signer: SignThisSigner) -> Task<TrustedSignerCeremonyStep, Never> {
        Task {
            await signer.ceremony(operationJson: operation, walletName: "By hand", registry: "", deployment: nil,
                                  memberChallenge: nil, memberKey: nil)
        }
    }

    /// The ceremony's card's "Use a computer instead" shows the request as a
    /// code; filmed files that are not its answer are said and dropped, and
    /// the camera keeps filming; paste is a new request given as text; Cancel
    /// ends it, and nothing is left on screen.
    @Test func aCeremonyGivenByHandShowsACodeAndDropsWhatIsNotItsAnswer() async throws {
        let signer = signer()
        let running = ceremony(signer)
        _ = try await until(signer, .ready)
        signer.use(.camera)
        let code = try await until(signer, .showCode)
        #expect(code.code != nil, "the request is a code")
        signer.scanAnswer()
        #expect(signer.cardModel?.stage == .film)
        // a file that is not the answer: said, and the camera keeps filming
        signer.filmed(name: "signthis-request.json", bytes: Data("{}".utf8))
        #expect(signer.cardModel?.said == SignThisSigner.notTheAnswerKey)
        // an answer for another request: said, and the camera keeps filming
        signer.filmed(name: "signthis-answer.json",
                      bytes: Data(#"{"v":1,"id":"0x00000000000000000000000000000001"}"#.utf8))
        #expect(signer.cardModel?.said == SignThisSigner.otherRequestKey)
        #expect(signer.cardModel?.stage == .film)
        signer.showCodeAgain()
        #expect(signer.cardModel?.stage == .showCode)
        // paste: a new request, given by hand as text
        signer.use(.paste)
        let paste = try await until(signer, .paste)
        #expect(paste.text?.hasPrefix("-----BEGIN SIGNTHIS REQUEST-----") == true)
        signer.pasted("not an answer")
        #expect(signer.cardModel?.said == SignThisSigner.pasteNotAnswerKey)
        signer.pasted(nil)
        #expect(signer.cardModel?.said == SignThisSigner.pasteNotAnswerKey)
        signer.cancel()
        let step = await running.value
        guard case .failed(let kind, let message) = step else {
            Issue.record("not a failure: \(step)")
            return
        }
        #expect(kind == .cancelled)
        #expect(message == nil)
        #expect(signer.cardModel == nil, "nothing of it is left on screen")
    }

    /// "Use the web page this time" on the code's screen ends the camera's
    /// wait and hands a new request to the web deployment — whose check,
    /// here, finds nothing, so nothing opens and the ceremony says so.
    @Test func theWebPageIsOnePressAwayAndNeverTakenByItself() async throws {
        let signer = signer()
        let running = ceremony(signer)
        _ = try await until(signer, .ready)
        signer.use(.camera)
        _ = try await until(signer, .showCode)
        // a filmed answer for another request does not move the request anywhere
        signer.filmed(name: "signthis-answer.json",
                      bytes: Data(#"{"v":1,"id":"0x00000000000000000000000000000002"}"#.utf8))
        #expect(signer.cardModel?.stage == .showCode)
        signer.use(.web)
        let step = await running.value
        guard case .failed(let kind, let message) = step else {
            Issue.record("not a failure: \(step)")
            return
        }
        #expect(kind == .other)
        #expect(message == loc.t("componentsUi.signing.signthis.notOpened"))
    }

    /// An account set to the extension: the short sheet's one button is
    /// "Show the code", and it does not wait for the web page's check.
    @Test func anAccountSetToTheExtensionShowsTheCodeWithoutWaitingForThePage() {
        let checks = SignThisChecks(fetch: { _ in (nil, true) })
        let gate = SignThisGateModel.of(checks, loc: loc, channel: "extension")
        #expect(gate.opens)
        #expect(!gate.checking)
        #expect(gate.failed == nil)
        #expect(gate.open == loc.t(SignThisSigner.showCodeKey))
        let web = SignThisGateModel.of(checks, loc: loc, channel: "web")
        #expect(!web.opens, "the web page waits for its check")
        #expect(web.open == loc.t("componentsUi.signing.signthis.open"))
    }

    /// The switch stores the core's SignThis venue and reads it back; any
    /// other record is off.
    @Test func theSwitchStoresTheSignThisVenueAndReadsItBack() throws {
        func record(_ venue: [String: Any]) -> String {
            CoreJSON.string(["address": "0x00", "signing_venue": venue])
        }
        #expect(SettingsLive.signThisExtensionOn(accountJson: record(SettingsLive.signThisVenue(extension: true))))
        #expect(!SettingsLive.signThisExtensionOn(accountJson: record(SettingsLive.signThisVenue(extension: false))))
        #expect(!SettingsLive.signThisExtensionOn(accountJson: record(["type": "in_vela"])))
        #expect(!SettingsLive.signThisExtensionOn(accountJson: "{}"))
        let stored = SettingsLive.signThisVenue(extension: true)
        #expect(stored["type"] as? String == "signthis")
        #expect(stored["channel"] as? String == "extension")
        // the core routes such a record to the extension
        let account = CoreJSON.string([
            "id": "a1a1a1a1", "name": "Mine", "address": "0x88cCA0EeDbF2C4426110bbFc998F048689266894",
            "public_key_hex": "04" + String(repeating: "11", count: 64), "created_at_iso": "2026-09-01T00:00:00.000Z",
            "keys": [["credential_id": "a1a1a1a1", "public_key_hex": "04" + String(repeating: "11", count: 64),
                      "name": "Mine", "transports": "hybrid"]],
            "signing_venue": stored,
        ])
        #expect(SigningRouteWire.native(accountJson: account, method: "personal_sign", recovery: nil)
                == .signthis(channel: "extension"))
    }

    /// B28 and the scanner's rule 5: a gallery, board or dev session's
    /// scanner films nothing — no device, no permission, no session.
    @Test func aFixtureSessionFilmsNoLumenCode() async {
        let scanner = CameraScanner(fixtureOnly: true)
        await scanner.startLumen(receiver: signthisCameraReceiver(abilities: lumenCameraAbilitiesUnknown())) { _ in }
        #expect(!scanner.lumenRunning)
        #expect(scanner.hardwareReaches == 0)
        #expect(!scanner.sessionMade)
        scanner.stopLumen()
        #expect(!scanner.sessionMade)
    }

    /// The filming screen's line: what was dropped, then how much is read.
    @Test func theFilmLineSaysWhatWasDroppedThenTheProgress() {
        let film = SignThisFilm()
        #expect(film.progress == .init())
        let reading = LumenReading(located: true, corners: [], received: 3, needed: 9, refused: false, tip: nil, file: nil)
        film.took(reading)
        #expect(film.progress.received == 3)
        #expect(film.progress.needed == 9)
        var filed: [String] = []
        film.onFile = { name, _ in filed.append(name) }
        film.took(LumenReading(located: true, corners: [], received: 0, needed: 0, refused: false, tip: nil,
                               file: LumenFile(name: "signthis-answer.json", bytes: Data("{}".utf8))))
        #expect(filed == ["signthis-answer.json"])
    }
}
