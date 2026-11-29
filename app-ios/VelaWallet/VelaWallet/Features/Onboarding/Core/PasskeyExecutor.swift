//
//  PasskeyExecutor.swift
//  VelaWallet
//
//  Every WebAuthn ceremony this app performs ITSELF, and nothing else.
//
//  Spec 110 D2: the app no longer asks the system for passkeys. Every
//  signature and ceremony of a `getvela.app` account runs on SignThis
//  (`SignThisSigner`); what is left here runs only in Recovery mode (D14,
//  D15), for its rpId, through the core's own authenticator: a phone by
//  hybrid (`HybridCeremony`) or a security key over USB-C
//  (`SmartCardCtapCeremony`). No `ASAuthorization` request is made anywhere.
//
//  iOS reaches WebAuthn through AuthenticationServices rather than through a
//  JSON request document, so unlike the web and Android paths this file BUILDS
//  the ceremony from typed requests. What must not differ is the result: the
//  same ES256-only credential, the same discoverability, the same exclude list.
//  A difference here produces a credential the other three clients cannot use,
//  and a wallet IS its key set.
//
//  Nothing here decides what a failure means. It classifies the platform's error
//  into the vocabulary the core branches on (`FailureKind`) and stops.
//

import Foundation
import VelaCore

/// The core's `FailureKind` vocabulary.
enum FailureKind: String {
    case cancelled
    case notSupported = "not_supported"
    case notDiscoverable = "not_discoverable"
    case other
}

/// A ceremony that produced no credential, already classified.
///
/// Classification is the ONE judgement call a shell makes, and it is
/// deliberately narrow: everything unrecognised becomes `other` carrying the
/// platform's own words, which the core forwards verbatim into the bug report.
struct PasskeyFailure: Error {
    let kind: FailureKind
    let message: String
    /// Real-device S3: the platform error's facts (its domain and code),
    /// from which the core names the sentence a sheet draws
    /// (`passkey_error_words`) — never the system's English in a translated
    /// sheet. `nil` for a failure this app wrote itself.
    var facts: PasskeyErrorFacts? = nil
}

/// A platform passkey error's facts, as the core reads them
/// (`passkey_error::PasskeyErrorFacts`).
struct PasskeyErrorFacts: Equatable {
    var domain: String
    var code: Int?
    var message: String
    /// R21-3 (§37): this is a TEST build — the SAME flag this build hands
    /// `relying_party_id` (`PasskeyRelyingParty.testBuild`: Debug, which the
    /// simulator's and the "Vela Test" builds are). An association failure
    /// is then said as the test build's passkey domain not being set up
    /// (`testDomainNotAssociated`), never the release build's "update Vela".
    var testBuild: Bool = PasskeyRelyingParty.testBuild

    static let platform = "ios"

    /// The facts of any error: an `NSError`'s domain and code.
    static func of(_ error: Error) -> PasskeyErrorFacts {
        if let failure = error as? PasskeyFailure {
            return failure.facts ?? PasskeyErrorFacts(domain: "", code: nil, message: failure.message)
        }
        let ns = error as NSError
        return PasskeyErrorFacts(domain: ns.domain, code: ns.code, message: ns.localizedDescription)
    }

    /// The wire object `passkey_failed.error` carries.
    var wire: [String: Any] {
        [
            "platform": Self.platform, "domain": domain, "code": code.map { $0 as Any } ?? NSNull(),
            "message": message, "test_build": testBuild,
        ]
    }

    /// The core's words for these facts: the kind, the corpus key a sheet
    /// draws, and the failure the machines branch on.
    var words: PasskeyErrorWords {
        passkeyErrorWordsOn(
            platform: Self.platform, domain: domain, code: code.map { Int32(clamping: $0) }, message: message,
            testBuild: testBuild
        )
    }
}

/// §35 (review 0-1): the relying party this build's platform passkeys live
/// under — the core's rule (`relying_party_id`), never a shell's. A release
/// build is `getvela.app` (and never reads the test domain); a test build —
/// Debug, which the "Vela Test" device-test build is too — on the simulator
/// is `localhost`; a test build on a device is the build's `TEST_RP_DOMAIN`
/// (the build setting, through the `VelaTestRpDomain` Info.plist key), and
/// without one it is the core's error, said as the ceremony's failure —
/// never a quiet fall-back to `getvela.app`, whose association file lists
/// the store app only.
nonisolated enum PasskeyRelyingParty {
    /// Why this build has no relying party: the core's sentence.
    struct Unavailable: Error, Equatable, Sendable {
        let message: String
    }

    /// The Info.plist key the `TEST_RP_DOMAIN` build setting reaches the
    /// app through (empty when the setting is).
    static let infoKey = "VelaTestRpDomain"

    /// A test build, by the core's notion (`is_test_build`): every Debug
    /// build — the simulator's, the parallel space's and the device-test
    /// build alike. Release is not.
    static var testBuild: Bool {
        #if DEBUG
        true
        #else
        false
        #endif
    }

    /// Running on the simulator, whose platform authenticator answers no
    /// association: it signs with the parallel space's fixture keys.
    static var simulator: Bool {
        #if targetEnvironment(simulator)
        true
        #else
        false
        #endif
    }

    /// The build's `TEST_RP_DOMAIN`, `nil` when it is empty. A release build
    /// never reads it — the core would not either.
    static func configuredDomain(_ info: [String: Any]?) -> String? {
        guard testBuild else { return nil }
        guard let domain = info?[infoKey] as? String, !domain.isEmpty else { return nil }
        return domain
    }

    /// The core's answer for these facts.
    static func resolve(testBuild: Bool, simulator: Bool, testDomain: String?) -> Result<String, Unavailable> {
        do {
            return .success(try relyingPartyId(testBuild: testBuild, simulator: simulator, testDomain: testDomain))
        } catch {
            return .failure(Unavailable(message: coreMessage(error)))
        }
    }

    /// This build's: read once, at first use.
    static let thisBuild: Result<String, Unavailable> = resolve(
        testBuild: testBuild, simulator: simulator,
        testDomain: configuredDomain(Bundle.main.infoDictionary)
    )

    /// The core's sentence out of its error — `CoreError::Internal`'s text
    /// as it is, never a Swift rendering of the enum.
    private static func coreMessage(_ error: Error) -> String {
        if case CoreError.Internal(let message) = error { return message }
        return "\(error)"
    }
}

/// A completed registration, in the core's hex vocabulary.
struct Registration {
    let credentialIdHex: String
    let attestationObjectHex: String
    let clientDataJsonHex: String
    let authenticatorAttachment: String
    let transports: String
}

/// A completed assertion.
struct Assertion {
    let credentialIdHex: String
    let signatureDerHex: String
    let authenticatorDataHex: String
    let clientDataJsonHex: String
    let userIdHex: String?
    let authenticatorAttachment: String
}

@MainActor
final class PasskeyExecutor: NSObject {

    /// This build's relying party, by name (§35, `PasskeyRelyingParty`): a
    /// passkey is bound to it — change it and every existing wallet becomes
    /// unreachable from this app — and the release build's must match the
    /// `webcredentials:` entitlement and getvela.app's
    /// apple-app-site-association file. Empty only for a test build on a
    /// device with no `TEST_RP_DOMAIN`, whose every ceremony fails with the
    /// core's sentence before a request is made.
    nonisolated static var relyingParty: String { (try? PasskeyRelyingParty.thisBuild.get()) ?? "" }

    /// The core's answer for this executor: the relying party, or why there
    /// is none.
    let relyingPartyAnswer: Result<String, PasskeyRelyingParty.Unavailable>

    /// The relying party a request is made for — empty when there is none
    /// (no request is then made: `platformRelyingParty()` throws first).
    var relyingPartyId: String { (try? relyingPartyAnswer.get()) ?? "" }

    /// The app-owned CTAP2-over-CCID path (`vela_core::ctap`, the same protocol
    /// the desktop and Android run), for a USB-C security key reached with NO
    /// Apple service and NO domain association.
    ///
    /// FIRST for the security-key method: it is the escape hatch a lapsed or
    /// merely-down relying-party association cannot padlock (FR-009c), and it
    /// uses the KEY's own PIN/fingerprint, never the phone's. When it cannot
    /// reach the key — a Lightning iPhone, an NFC key, firmware below 5.8, or
    /// the person asking for it on "Insert your security key" — it says so
    /// (`SystemSheetFallback`), and since spec 110 the ceremony ends there,
    /// with a sentence: the system's security-key provider is the system's
    /// passkey API, which the app no longer uses (D2) and recovery cannot
    /// (D3). `nil` on surfaces with no UI to prompt through
    /// (previews, the gallery).
    var smartCard: SmartCardCtapCeremony?

    /// The person picked a key method afresh (a row on the keys screen, a
    /// row on the sign-in sheet): a choice of Apple's sheet made on an
    /// earlier insert prompt does not carry over to it.
    func methodPickedAfresh() {
        smartCard?.forgetSystemSheetChoice()
    }

    /// The caBLE "sign in with your phone" path (spec 019), for the scan
    /// method — OUR initiator, not the system sheet's: it shows a QR, the
    /// phone that holds the passkey scans it, and the ceremony runs over the
    /// channel that phone opens — a direct L2CAP CoC when its advert offers a
    /// PSM (CTAP 2.3, no internet), the WebSocket tunnel otherwise. This is
    /// what reaches an Android/securitykeys authenticator, and what still
    /// works when Apple's own cross-device flow cannot (no internet). `nil`
    /// on surfaces with no UI (previews, the gallery).
    var hybrid: HybridCeremony?

    init(relyingParty: Result<String, PasskeyRelyingParty.Unavailable> = PasskeyRelyingParty.thisBuild) {
        self.relyingPartyAnswer = relyingParty
        super.init()
    }

    /// Whether a passkey ceremony can be attempted at all. Always: since spec
    /// 110 every ceremony runs on SignThis (or, in Recovery mode, on the
    /// core's own authenticator), and neither asks this device's system
    /// passkey service anything (D2).
    func supported() -> Bool { true }

    /// The person's words for a corpus key — the sentences said here. Set
    /// by the app; the key itself until then.
    var words: (String) -> String = { $0 }

    /// Spec 110 D2, D14, B14: a key made IN THE APP — only in Recovery mode,
    /// for its `rpId`, through the core's own authenticator: on a phone by
    /// hybrid, or on a security key over USB-C. Never the system's passkey
    /// API, and never "This device": the system needs a file the domain
    /// serves, and recovery is for a domain that does not serve.
    func register(
        name: String,
        excludeCredentialIds: [String],
        method: KeyMethod,
        rpId: String
    ) async throws -> Registration {
        switch method {
        case .hybrid:
            guard let hybrid else { throw unavailable() }
            return try await hybrid.register(name: name, excludeCredentialIds: excludeCredentialIds, rpId: rpId)
        case .securityKey:
            guard let smartCard else { throw unavailable() }
            do {
                return try await smartCard.register(name: name, excludeCredentialIds: excludeCredentialIds, rpId: rpId)
            } catch is SmartCardCtapCeremony.SystemSheetFallback {
                throw usbOnly()
            }
        case .platform:
            throw PasskeyFailure(kind: .notSupported, message: words(Self.recoveryKeysKey))
        }
    }

    /// Which way an assertion goes in the app. **The METHOD decides;
    /// transports are only the allow-list's hint.**
    enum AssertionPath: Equatable {
        /// OUR caBLE initiator — the scan method, and (B14) a key that lives on
        /// this device, asked from the phone the same passkey is on.
        case hybrid
        /// The app-owned CCID path to a security key.
        case securityKey
    }

    private static let removableTransports: Set<String> = ["usb", "nfc", "ble"]

    /// The route's transports as tokens, in the order given.
    private static func tokens(_ transports: String) -> [String] {
        transports.split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }

    /// Does the credential live ONLY on something the person has to present —
    /// a USB stick, an NFC card — and nowhere a vault can be consulted?
    static func onlyPresented(_ transports: String) -> Bool {
        let hints = Set(tokens(transports))
        return !hints.isDisjoint(with: removableTransports) && hints.isDisjoint(with: ["internal", "hybrid"])
    }

    static func assertionPath(transports: String, method: KeyMethod) -> AssertionPath {
        // The method outranks the hints: a caBLE credential carries the wide
        // hint set, and a person who signed in by scanning was once told to
        // plug in a security key they never owned (2026-08-28).
        if method == .hybrid { return .hybrid }
        if method == .securityKey || onlyPresented(transports) { return .securityKey }
        // A passkey on this device: the system's own API is not ours to use
        // (D2), so it is asked from the phone the same passkey is on (B14).
        return .hybrid
    }

    /// An assertion IN THE APP — only in Recovery mode, for its `rpId`, by
    /// the core's own authenticator. `credentialIdHex` pins it to one
    /// credential; `nil` is the "who are you?" ceremony sign-in starts with.
    func assert(
        challenge: Data,
        credentialIdHex: String?,
        transports: String = "",
        method: KeyMethod = .platform,
        rpId: String
    ) async throws -> Assertion {
        switch Self.assertionPath(transports: transports, method: method) {
        case .hybrid:
            guard let hybrid else { throw unavailable() }
            return try await hybrid.assert(challenge: challenge, credentialIdHex: credentialIdHex, rpId: rpId)
        case .securityKey:
            guard let smartCard else { throw unavailable() }
            do {
                return try await smartCard.assert(challenge: challenge, credentialIdHex: credentialIdHex, rpId: rpId)
            } catch is SmartCardCtapCeremony.SystemSheetFallback {
                throw usbOnly()
            }
        }
    }

    /// The corpus key of "In recovery mode, sign with a phone or a security
    /// key." — "This device" is refused with it (B14).
    static let recoveryKeysKey = "componentsUi.signing.signthis.recoveryKeys"

    /// A key the app-owned USB path cannot reach — a Lightning iPhone, an NFC
    /// key, firmware below 5.8. Apple's security-key sheet is the system's
    /// passkey API, which recovery cannot use.
    private func usbOnly() -> PasskeyFailure {
        PasskeyFailure(kind: .notSupported, message: words("componentsUi.signing.signthis.recoveryUsbOnly"))
    }

    /// No screen to run the ceremony's prompts on (previews, the gallery).
    private func unavailable() -> PasskeyFailure {
        PasskeyFailure(kind: .notSupported, message: words(SignThisEnd.unavailable.key))
    }

    static func random(_ count: Int) -> Data {
        var bytes = [UInt8](repeating: 0, count: count)
        // `SecRandomCopyBytes` is the system CSPRNG. A failure here is not
        // recoverable by trying again with something weaker: a wallet key
        // derived from predictable bytes is a wallet somebody else owns.
        let status = SecRandomCopyBytes(kSecRandomDefault, count, &bytes)
        precondition(status == errSecSuccess, "the system CSPRNG refused: \(status)")
        return Data(bytes)
    }

    /// `name` + NUL + `uuid` — the handle shape every Vela client mints and
    /// `Assertion::user_name` in the core parses back. A handle without the NUL
    /// separator, or without a uuid tail, is read as a credential this app did
    /// not create, and its name is discarded rather than shown.
    ///
    /// `UUID().uuidString` is UPPERCASE on Apple platforms and lowercase on the
    /// web; the core's shape check is case-insensitive for exactly this reason.
    static func encodeUserHandle(_ name: String) -> String {
        "\(name)\u{0}\(UUID().uuidString)"
    }

}

extension PasskeyExecutor {
    /// The platform's error, in the core's vocabulary: its kind is the
    /// core's reading of the error's facts (`passkey_error_words`, real-device
    /// S3 — one rule on every platform), and the facts ride along so the
    /// sheet says the core's sentence, never the system's English.
    static func classify(_ error: Error) -> PasskeyFailure {
        if let failure = error as? PasskeyFailure { return failure }
        let facts = PasskeyErrorFacts.of(error)
        let kind = FailureKind(rawValue: facts.words.failure) ?? .other
        let message = kind == .cancelled ? "User cancelled the operation" : facts.message
        return PasskeyFailure(kind: kind, message: message, facts: facts)
    }
}
