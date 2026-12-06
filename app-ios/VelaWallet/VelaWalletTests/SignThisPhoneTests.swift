//
//  SignThisPhoneTests.swift
//  VelaWalletTests
//
//  Spec 110 on the phone: the route is the core's native one, the page's
//  check is the core's ruling on the bytes this phone fetched (reused for 60
//  seconds when it passed, B13), an answer link reaches only the request it
//  names, and Recovery mode is the person's setting, read by the core.
//

import Foundation
import Testing
import VelaCore
@testable import VelaWallet

@MainActor
struct SignThisPhoneTests {
    private let address = "0x88cCA0EeDbF2C4426110bbFc998F048689266894"
    private let credential = "a1a1a1a1"
    private let publicKey = "04" + String(repeating: "11", count: 64)

    private func record(domain: String? = nil, venue: [String: Any]? = nil) -> String {
        var record: [String: Any] = [
            "id": credential, "name": "Mine", "address": address,
            "public_key_hex": publicKey, "created_at_iso": "2026-09-01T00:00:00.000Z",
            "keys": [["credential_id": credential, "public_key_hex": publicKey, "name": "Mine", "transports": "hybrid"]],
        ]
        if let domain { record["signing_domain"] = domain }
        if let venue { record["signing_venue"] = venue }
        return CoreJSON.string(record)
    }

    /// D1: every signature of a `getvela.app` account goes to SignThis's web
    /// deployment, whatever its stored venue; the extension only when its
    /// record says the person chose it. Recovery mode, on for the account's
    /// rpId, sends it to the app's own authenticator — and only then.
    @Test func theRouteIsTheCoresNativeOne() {
        for method in ["", "eth_sendTransaction", "personal_sign", "eth_signTypedData_v4"] {
            #expect(SigningRouteWire.native(accountJson: record(), method: method, recovery: nil) == .signthis(channel: "web"),
                    "\(method)")
            #expect(SigningRouteWire.native(accountJson: record(), method: method, recovery: "getvela.app")
                    == .recovery(rpId: "getvela.app"))
            // Anything but a domain as the core writes it is off.
            #expect(SigningRouteWire.native(accountJson: record(), method: method, recovery: "on") == .signthis(channel: "web"))
            // Recovery for another rpId leaves this account on SignThis.
            #expect(SigningRouteWire.native(accountJson: record(), method: method, recovery: "example.org")
                    == .signthis(channel: "web"))
        }
        #expect(SigningRouteWire.native(accountJson: record(), method: "eth_sign", recovery: nil) == nil)
        // Spec 111: no multisig approval to route.
        #expect(SigningRouteWire.native(accountJson: record(), method: "vela_multisigApprove", recovery: nil) == nil)
        let extensionRecord = record(venue: ["type": "signthis", "channel": "extension"])
        #expect(SigningRouteWire.native(accountJson: extensionRecord, method: "", recovery: nil)
                == .signthis(channel: "extension"))
        #expect(SigningRouteWire.ceremony(page: nil, recoveryRpId: nil) == .signthis(channel: "web"))
        #expect(SigningRouteWire.ceremony(page: nil, recoveryRpId: "getvela.app") == .recovery(rpId: "getvela.app"))
    }

    /// B13: a passed check is reused for a minute; a failed one is made again
    /// by the next sheet. The ruling is the core's on the bytes fetched.
    @Test func aPassedCheckIsReusedForAMinute() async {
        var now: UInt64 = 1_800_000_000_000
        var fetches = 0
        var body: Data? = Data("not the page".utf8)
        let checks = SignThisChecks(fetch: { _ in
            fetches += 1
            return (body, true)
        }, clock: { now })
        let refused = await checks.ensure()
        #expect(!refused.line.opens, "bytes that are not the pinned page do not open")
        #expect(checks.passed == nil)
        _ = await checks.ensure()
        #expect(fetches == 2, "a failed check is made again")
        body = nil
        let none = await checks.ensure()
        #expect(!none.line.opens)
        #expect(checks.line.state == .couldNotCheck)
        now += 1
        #expect(signthisWebAdmit(observed: nil, nowMs: now).opens == false)
    }

    /// CHANNELS §1: an answer for a request nobody waits on is dropped; one
    /// for a waiting request reaches it, verbatim; another app's link is not
    /// this door's.
    @Test func anAnswerReachesOnlyTheRequestItNames() async throws {
        let answers = SignThisAnswers()
        let id = "0x" + String(repeating: "ab", count: 16)
        let answer = #"{"v":1,"id":"\#(id)","requestHash":"0x00"}"#
        let link = try #require(URL(string: "signthis-vela://sign-result?r=" + Self.base64url(answer)))
        #expect(answers.deliver(link), "this app's answer link is handled")
        #expect(!answers.deliver(try #require(URL(string: "velawallet://pay?to=0x00"))))
        let waiting = Task { await answers.wait(for: id) }
        await Task.yield()
        #expect(answers.deliver(link))
        #expect(await waiting.value == answer)
    }

    /// D14, D15: Recovery mode is off by default, stores the rpId the core
    /// accepts, refuses anything else, and turns off.
    @Test func recoveryModeIsTheSettingTheCoreReads() throws {
        let defaults = try #require(UserDefaults(suiteName: "vela.test.recoveryMode"))
        defaults.removePersistentDomain(forName: "vela.test.recoveryMode")
        let mode = RecoveryMode(store: VelaStore(defaults: defaults))
        #expect(!mode.isOn)
        #expect(mode.turnOn("https://example.org/x") == "componentsUi.signing.signthis.modeRpInvalid")
        #expect(!mode.isOn)
        #expect(mode.turnOn(" GetVela.app ") == nil)
        #expect(mode.rpId == "getvela.app")
        #expect(mode.stored == "getvela.app")
        mode.turnOff()
        #expect(!mode.isOn)
        #expect(mode.stored == nil)
    }

    /// B11: the short sheet keeps what the request does and what only the
    /// wallet knows, never the field-by-field reading.
    @Test func theShortSheetKeepsNoFieldReading() {
        #expect(SigningLive.shortSheetKeeps(.intent(text: "Send", tone: .neutral)))
        #expect(SigningLive.shortSheetKeeps(.warning(tone: .danger, text: "!")))
        #expect(!SigningLive.shortSheetKeeps(.rows([])))
        #expect(!SigningLive.shortSheetKeeps(.code(lines: ["0x"])))
        #expect(!SigningLive.shortSheetKeeps(.party(label: "To", name: "Alice")))
    }

    private static func base64url(_ text: String) -> String {
        Data(text.utf8).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }
}
