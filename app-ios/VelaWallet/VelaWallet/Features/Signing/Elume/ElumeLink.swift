//
//  ElumeLink.swift
//  VelaWallet
//
//  Spec 110 I3 on the phone: the wallet signs in to Elume. Every decision is
//  the core's (`vela_core::elume_link`, the `elume*` functions, JSON in and
//  out, the same surface the web wallet calls); this is the phone's part:
//  randomness, the clock, three requests, and the signature, made through
//  SignThis like any message (I1).
//
//  - **When**: only on the person's press of "Explain with Elume" on a
//    signing sheet or the send confirm, for that sheet's account — never
//    before, never by itself. Each account signs in for itself (Elume's
//    account is the address).
//  - **What is kept**: the core's one record of credentials
//    (`elumeClientsKey`, every account's token in it) in the Keychain, where
//    spec 106 keeps its token on iOS (`KeychainTokenVault`, this device only,
//    readable while unlocked); and an installation id made once for Elume
//    alone (`elumeInstallationKey`, not spec 106's) with the app's other
//    `vela.*` values. Erase This Device takes both.
//  - **Disconnect** forgets the credential first, then asks Elume to remove
//    it: whatever Elume answers, the phone holds it no more.
//  - **The label** is the kind of client (B40): `iPhone`, or `iPad` on an
//    iPad — never the device's own name, which can carry a person's.
//
//  Elume's host is the core's default (`https://elume.dev`). A debug build
//  may name another with `VELA_ELUME_SITE` (a local Elume for live runs); the
//  core refuses any host that is not `https://…` or a loopback test host.
//

import Foundation
import Observation
import UIKit
import VelaCore

/// One request, exactly as the core wrote it: `bearer` → `Authorization:
/// Bearer …`; a `body` is JSON.
struct ElumeHttp: Decodable, Equatable, Sendable {
    let method: String
    let url: String
    let bearer: String?
    let body: String?
}

/// Why a sign-in or a call did not work (`elume_link::LinkError`): its kind,
/// as the core names it.
struct ElumeProblem: Error, Decodable, Equatable, Sendable {
    let kind: String
    let detail: String?

    static let unavailable = ElumeProblem(kind: "unavailable", detail: nil)
}

/// The Elume account's plan and points (`elume_link::AccountView`).
struct ElumeAccountView: Decodable, Equatable, Sendable {
    let plan: String?
    let planEndsMs: UInt64?
    let pointsLeft: UInt64?
    let billing: String
}

/// The core's answers: `{"ok": …}` or `{"error": {"kind", "detail"}}`.
enum ElumeAnswer {
    /// The `ok` member as JSON text, or the error.
    static func read(_ json: String) -> Result<String, ElumeProblem> {
        guard let object = try? CoreJSON.object(json) else {
            return .failure(ElumeProblem(kind: "malformed", detail: "not JSON"))
        }
        if let ok = object["ok"] {
            if JSONSerialization.isValidJSONObject(ok),
               let data = try? JSONSerialization.data(withJSONObject: ok),
               let text = String(data: data, encoding: .utf8) {
                return .success(text)
            }
            // A bare value (`true`).
            return .success(String(describing: ok))
        }
        if let error = object["error"] as? [String: Any] {
            return .failure(ElumeProblem(kind: error["kind"] as? String ?? "malformed",
                                         detail: error["detail"] as? String))
        }
        return .failure(ElumeProblem(kind: "malformed", detail: "neither ok nor error"))
    }

    static func decode<T: Decodable>(_ type: T.Type, _ json: String) -> T? {
        guard let data = json.data(using: .utf8) else { return nil }
        return try? CoreJSON.decoder.decode(type, from: data)
    }
}

/// How a sign-in ended, for the sheet.
enum ElumeSignInOutcome: Equatable {
    case signedIn
    /// The person closed or declined SignThis: nothing to say.
    case declined
    /// Anything else: one line, and the offer stays.
    case failed(String)
}

/// The signature SignThis made for the sign-in, as the core accepted it, and
/// the account's founding keys (what the core makes the account's signature
/// from). The spine's (`UserOpSpine.signElume`); a test stands in.
typealias ElumeSigner = @MainActor (
    _ account: String, _ chainId: Int, _ method: String, _ paramsJson: String, _ digest: Data
) async throws -> (assertion: WebAuthnAssertion, credentialIdHex: String, keys: [WalletKeyRecord])

/// One HTTP exchange: status and body. A test stands in.
typealias ElumeTransport = @MainActor (ElumeHttp) async throws -> (status: UInt16, body: String)

@MainActor
@Observable
final class ElumeLink {
    static let shared = ElumeLink()

    /// Bumped whenever a credential is kept or forgotten.
    private(set) var version = 0
    /// The account a sign-in is under way for, if any.
    private(set) var signingIn: String?
    /// The account whose last sign-in failed (not declined), for one line.
    var failedFor: String?
    /// The account signed in during this sheet: said once on the form.
    var justSignedIn: String?

    /// The sign-in's signature, through SignThis. Set by the app.
    @ObservationIgnored var signer: ElumeSigner?
    @ObservationIgnored var transport: ElumeTransport = { try await ElumeLink.send($0) }
    @ObservationIgnored var clock: () -> UInt64 = { UInt64(Date().timeIntervalSince1970 * 1000) }
    @ObservationIgnored private let vault: AgentTokenVault
    @ObservationIgnored private let shelf: VelaStore
    /// The record as last read, so a sheet drawn many times reads the
    /// Keychain once (`version` says when it changed).
    @ObservationIgnored private var cachedRecord: String?
    /// A plan read is reused this long: a settings page drawn twice asks once.
    static let accountReuseMs: UInt64 = 60_000
    @ObservationIgnored private var accountRead: [String: (at: UInt64, view: ElumeAccountView)] = [:]

    init(vault: AgentTokenVault? = nil, shelf: VelaStore? = nil) {
        self.vault = vault ?? Self.defaultVault
        self.shelf = shelf ?? VelaStore()
    }

    /// The Keychain item the record lives in, where spec 106's token does.
    /// An unsigned simulator build may not use the Keychain at all
    /// (`errSecMissingEntitlement`): a debug build then keeps it in memory,
    /// for this run only.
    private static var defaultVault: AgentTokenVault {
        let keychain = KeychainTokenVault(service: "app.getvela.VelaWallet.elume", account: elumeClientsKey())
        #if DEBUG
        if !KeychainTokenVault.available { return MemoryTokenVault() }
        #endif
        return keychain
    }

    // MARK: Where, and as what

    /// Elume's host: its own, unless a debug build names another.
    var site: String {
        #if DEBUG
        if let named = ProcessInfo.processInfo.environment["VELA_ELUME_SITE"]?
            .trimmingCharacters(in: .whitespacesAndNewlines), !named.isEmpty {
            return named
        }
        #endif
        return elumeDefaultSite()
    }

    /// What Elume's account page lists this client as (B40): the kind of
    /// client, never the device's own name.
    static var label: String {
        UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
    }

    /// The installation id for Elume alone: made once, then kept.
    func installation() -> String {
        let key = elumeInstallationKey()
        if let kept = shelf.readString(key), !kept.isEmpty { return kept }
        var bytes = Data(count: 16)
        let status = bytes.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, 16, $0.baseAddress!) }
        if status != errSecSuccess { bytes = Data((0..<16).map { _ in UInt8.random(in: 0...255) }) }
        let made = elumeInstallationId(random: bytes)
        shelf.writeString(key, made)
        return made
    }

    // MARK: The record

    private var record: String {
        if let cachedRecord { return cachedRecord }
        let read = vault.read() ?? ""
        cachedRecord = read
        return read
    }

    private func write(_ value: String) {
        if value.isEmpty || value == "{}" || value == "[]" { vault.delete() } else { vault.write(value) }
        cachedRecord = value
        version += 1
    }

    /// The kept credential (its JSON) for `address` on this Elume, live or not.
    func credential(_ address: String) -> String? {
        _ = version
        let json = elumeStored(store: record, site: site, address: address)
        return json == "null" || json.isEmpty ? nil : json
    }

    /// Whether `address` holds a credential that may still be sent.
    func signedIn(_ address: String) -> Bool {
        guard let credential = credential(address) else { return false }
        return elumeIsLive(credentialJson: credential, nowMs: clock())
    }

    /// Forget `address`'s credential here (no request).
    func forget(_ address: String) {
        write(elumeForgotten(store: record, site: site, address: address))
    }

    /// After a use Elume answered: its ninety days move, here too (B37).
    func used(_ credential: String) {
        let touched = ElumeAnswer.read(elumeTouched(credentialJson: credential, nowMs: clock()))
        guard case .success(let json) = touched else { return }
        write(elumeKept(store: record, credentialJson: json))
    }

    /// Erase This Device: every credential goes with the device's data.
    func forgetAll() {
        vault.delete()
        cachedRecord = ""
        accountRead = [:]
        version += 1
    }

    #if DEBUG
    /// A gallery board's: a credential kept as if signed in.
    func adoptForBoard(_ credential: String) {
        write(elumeKept(store: record, credentialJson: credential))
    }
    #endif

    // MARK: Signing in

    /// "Explain with Elume" for an account with no live credential: a nonce
    /// from Elume, the core's message signed through SignThis for the account
    /// on Elume's chain, and the signature traded for a credential. `false`:
    /// nothing started (no signer, another sign-in under way).
    @discardableResult
    func signInInPress(_ address: String, done: ((ElumeSignInOutcome) -> Void)? = nil) -> Bool {
        guard signingIn == nil, signer != nil, !address.isEmpty else { return false }
        signingIn = address
        failedFor = nil
        // The sign-in's own request is never explained: nothing the sheet
        // armed before it may catch it.
        ElumeExplain.shared.disarm()
        Task { @MainActor in
            let outcome = await signIn(address)
            signingIn = nil
            switch outcome {
            case .signedIn: justSignedIn = address
            case .failed(let why):
                failedFor = address
                SignThisDebug.log("elume: sign-in failed (\(why))")
            case .declined: break
            }
            done?(outcome)
        }
        return true
    }

    func signIn(_ address: String) async -> ElumeSignInOutcome {
        guard let signer else { return .failed("no signer") }
        let site = site
        guard case .success(let beginJson) = ElumeAnswer.read(elumeBegin(site: site)),
              let begin = ElumeAnswer.decode(ElumeHttp.self, beginJson)
        else { return .failed("begin") }
        let nonce: (status: UInt16, body: String)
        do { nonce = try await transport(begin) } catch { return .failed("unavailable") }
        let pendingAnswer = ElumeAnswer.read(elumeSignRequest(
            site: site, account: address, installation: installation(), label: Self.label,
            status: nonce.status, body: nonce.body, nowMs: clock()
        ))
        let pendingJson: String
        switch pendingAnswer {
        case .success(let json): pendingJson = json
        case .failure(let problem): return .failed(problem.kind)
        }
        guard let pending = try? CoreJSON.object(pendingJson),
              let method = pending["method"] as? String,
              let params = pending["params"],
              JSONSerialization.isValidJSONObject(params),
              let paramsData = try? JSONSerialization.data(withJSONObject: params),
              let chainId = (pending["chain_id"] as? NSNumber)?.intValue,
              let digestHex = pending["digest_hex"] as? String,
              let digest = Data(hexString: digestHex)
        else { return .failed("pending") }
        let signed: (assertion: WebAuthnAssertion, credentialIdHex: String, keys: [WalletKeyRecord])
        do {
            // Signed like any message (I1): the wallet's own `personal_sign` of
            // the core's text — no site — on the chain Elume named, over
            // exactly the digest the core computed.
            signed = try await signer(address, chainId, method, String(decoding: paramsData, as: UTF8.self), digest)
        } catch let refused as UserOpSpine.Refused {
            switch refused.failure {
            case .passkeyCancelled, .trustedSigner(.signthis(.closed)), .trustedSigner(.signthis(.declined)):
                return .declined
            default:
                return .failed("signthis")
            }
        } catch {
            return .failed("signthis")
        }
        let assertion = CoreJSON.string([
            "credentialId": signed.credentialIdHex,
            "signatureHex": signed.assertion.signatureDer.hexString,
            "authenticatorDataHex": signed.assertion.authenticatorData.hexString,
            "clientDataJSONHex": signed.assertion.clientDataJson.hexString,
        ])
        let keys = (try? JSONSerialization.data(withJSONObject: signed.keys.map {
            ["credentialId": $0.credentialId, "publicKeyHex": $0.publicKeyHex]
        })).map { String(decoding: $0, as: UTF8.self) } ?? "[]"
        // The account's code on Elume's chain is not read (B36): ERC-6492's
        // envelope goes either way, which Elume's validator takes from a
        // deployed account too.
        guard case .success(let exchangeJson) = ElumeAnswer.read(elumeExchange(
            pendingJson: pendingJson, assertionJson: assertion, keysJson: keys, code: nil, nowMs: clock()
        )), let exchange = ElumeAnswer.decode(ElumeHttp.self, exchangeJson)
        else { return .failed("exchange") }
        let answer: (status: UInt16, body: String)
        do { answer = try await transport(exchange) } catch { return .failed("unavailable") }
        switch ElumeAnswer.read(elumeAccept(pendingJson: pendingJson, status: answer.status, body: answer.body,
                                            nowMs: clock())) {
        case .success(let credential):
            write(elumeKept(store: record, credentialJson: credential))
            SignThisDebug.log("elume: signed in")
            return .signedIn
        case .failure(let problem):
            return .failed(problem.kind)
        }
    }

    // MARK: Disconnect, the account

    /// "Disconnect": the credential is forgotten here at once, then Elume is
    /// asked to remove it. `true` when Elume removed it (or it was gone);
    /// `false` when Elume could not be told — the token is no longer here
    /// either way.
    @discardableResult
    func disconnect(_ address: String) async -> Bool {
        guard let credential = credential(address) else { return true }
        forget(address)
        accountRead = [:]
        guard case .success(let json) = ElumeAnswer.read(elumeDisconnect(credentialJson: credential)),
              let request = ElumeAnswer.decode(ElumeHttp.self, json)
        else { return false }
        do {
            let answer = try await transport(request)
            if case .success = ElumeAnswer.read(elumeDisconnected(status: answer.status, body: answer.body)) {
                SignThisDebug.log("elume: disconnected, removed at Elume")
                return true
            }
            return false
        } catch {
            return false
        }
    }

    /// The Elume account's plan and points, or `nil`; a dead credential is
    /// forgotten. Read at most once a minute (B39).
    func account(_ address: String) async -> ElumeAccountView? {
        guard let credential = credential(address), elumeIsLive(credentialJson: credential, nowMs: clock()),
              let object = try? CoreJSON.object(credential),
              let clientId = object["client_id"] as? String
        else { return nil }
        let key = "\(site)|\(address.lowercased())|\(clientId)"
        if let recent = accountRead[key], clock() >= recent.at, clock() - recent.at < Self.accountReuseMs {
            return recent.view
        }
        guard case .success(let json) = ElumeAnswer.read(elumeAccountRequest(credentialJson: credential)),
              let request = ElumeAnswer.decode(ElumeHttp.self, json),
              let answer = try? await transport(request)
        else { return nil }
        switch ElumeAnswer.read(elumeAccount(status: answer.status, body: answer.body)) {
        case .success(let viewJson):
            guard let view = ElumeAnswer.decode(ElumeAccountView.self, viewJson) else { return nil }
            accountRead[key] = (clock(), view)
            used(credential)
            return view
        case .failure(let problem):
            if problem.kind == "sign_in" { forget(address) }
            return nil
        }
    }

    /// Elume's account page (plans, clients).
    var accountUrl: URL? { URL(string: elumeAccountUrl(site: site)) }

    // MARK: HTTP

    /// One request, exactly as the core wrote it: no cookies, no cache, no
    /// redirect followed.
    static func send(_ request: ElumeHttp) async throws -> (status: UInt16, body: String) {
        guard let url = URL(string: request.url) else { throw URLError(.badURL) }
        var http = URLRequest(url: url)
        http.httpMethod = request.method
        http.cachePolicy = .reloadIgnoringLocalCacheData
        http.httpShouldHandleCookies = false
        if let body = request.body {
            http.httpBody = Data(body.utf8)
            http.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let bearer = request.bearer { http.setValue("Bearer \(bearer)", forHTTPHeaderField: "Authorization") }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieStorage = nil
        configuration.urlCache = nil
        configuration.timeoutIntervalForRequest = ElumeExplain.explainSeconds
        let session = URLSession(configuration: configuration, delegate: NoRedirect(), delegateQueue: nil)
        defer { session.finishTasksAndInvalidate() }
        let (data, response) = try await session.data(for: http)
        let status = UInt16(clamping: (response as? HTTPURLResponse)?.statusCode ?? 0)
        return (status, String(decoding: data, as: UTF8.self))
    }

    private final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(
            _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
            newRequest request: URLRequest
        ) async -> URLRequest? { nil }
    }
}
