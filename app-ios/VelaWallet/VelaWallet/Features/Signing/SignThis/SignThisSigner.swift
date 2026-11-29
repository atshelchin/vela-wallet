//
//  SignThisSigner.swift
//  VelaWallet
//
//  Spec 110 I1 on the phone: every signature and every passkey ceremony of a
//  `getvela.app` account goes to SignThis's web deployment
//  (`https://signthis.getvela.app`, the version the core pins) by the URL
//  channel (SignThis CHANNELS §1), in the system's in-app browser
//  (`ASWebAuthenticationSession`), and the answer comes back on
//  `signthis-vela://sign-result?r=…`. A custom scheme needs no domain bound to
//  the app (D2).
//
//  What is the core's, and only the core's (`signthis_bridge.rs`):
//
//  - the request — `signthisSignatureRequest`, `signthisApprovalRequest`,
//    `signthisCeremonyRequest`: the recipe and its `expect`; a request whose
//    `expect` is not the digest this app signs with the answer is never built;
//  - the page's check — this file fetches `b/<H>/sign.html` and hashes it;
//    whether the hash opens is `signthisWebAdmit`'s;
//  - the address — `signthisLaunch`: the checked page with the request in its
//    fragment, or why not (not admitted; too large for an address, B12, which
//    ends in a sentence and nothing else);
//  - the answer — `signthisReadAnswerLink` reads the link, and
//    `signthisAccept` / `…AcceptDiscovery` / `…AcceptCreate` /
//    `…AcceptMemberProof` rule on it against the request this app kept.
//
//  What is left here: a fetch, a clock, the pending requests by id, and the
//  in-app browser. Nothing falls back to the app's own passkey call.
//
//  **Recovery (D14).** Every check of the page is reported to the core's log
//  (`signthisTryReport`, in memory), which alone decides whether the failure
//  line may remind the person that Recovery mode exists. The log never routes
//  anything: the route is the core's from the stored setting. "Another host
//  the wallet already talks to" is the RPC pool (B16), never the relay or the
//  registry.
//

import AuthenticationServices
import Foundation
import Observation
import SwiftUI
import UIKit
import VelaCore

// MARK: - The page's check (B13)

/// The phone's check of SignThis's web deployment: fetch `b/<H>/sign.html`,
/// hash it, let the core rule. One for the app, so the sheet that shows the
/// button and the signer that opens the page read the same ruling.
@MainActor
@Observable
final class SignThisChecks {
    static let shared = SignThisChecks()

    /// B13: a passed check opens the page in the same press for this long.
    /// The web wallet's `CHECK_REUSE_MS` and the desktop's `CHECK_FRESH`.
    static let reuseMs: UInt64 = 60_000

    /// How long a check may take before it counts as no answer.
    static let budgetSeconds: TimeInterval = 10

    /// One check, as the core read it.
    struct Checked: Equatable {
        /// SHA-256 hex of what came back; `nil` for nothing.
        let observed: String?
        /// The fetch ended before its time limit.
        let ended: Bool
        let atMs: UInt64
        let line: SignerIntegrityLine
    }

    /// One GET of the page: the body on 200, and whether the fetch ended
    /// before its time limit. Injected by tests.
    typealias Fetch = @MainActor (URL) async -> (body: Data?, ended: Bool)

    @ObservationIgnored private let fetch: Fetch
    @ObservationIgnored private let clock: () -> UInt64
    /// Did a host the wallet already talks to (the RPC pool, B16) answer just
    /// now? Set by the app; `false` until then (a try then never counts).
    @ObservationIgnored var otherHostAnswered: @MainActor () async -> Bool = { false }

    private(set) var last: Checked?
    private(set) var checking = false
    /// What the core said of the tries so far (D14): the reminder, and
    /// whether SignThis answers again.
    private(set) var reminder = SignThisReminder(due: false, signthisAnswers: false)
    @ObservationIgnored private var running: Task<Checked, Never>?

    init(fetch: Fetch? = nil, clock: @escaping () -> UInt64 = { UInt64(Date().timeIntervalSince1970 * 1000) }) {
        self.fetch = fetch ?? { url in await SignThisChecks.get(url) }
        self.clock = clock
    }

    var nowMs: UInt64 { clock() }

    /// The line the sheet draws now: "checking" while a check runs or before
    /// any, else the last ruling's.
    var line: SignerIntegrityLine {
        if checking || last == nil { return SignerPageChecks.checking }
        return last?.line ?? SignerPageChecks.checking
    }

    /// The last check, when it passed and is young enough to open on (B13).
    var passed: Checked? {
        guard let last, last.line.opens, nowMs >= last.atMs, nowMs - last.atMs < Self.reuseMs else { return nil }
        return last
    }

    /// The page may open now (its last check passed).
    var opensNow: Bool { line.opens }

    /// The last try found an accepted SignThis (D14: "SignThis is back").
    var answersAgain: Bool { reminder.signthisAnswers }

    /// The last check timed out (said "took too long", not "can't reach").
    var slow: Bool { !(last?.ended ?? true) && !(last?.line.opens ?? false) }

    /// Spec 110: "The fetch-and-hash check of the page starts when the sheet
    /// opens." A fresh passed check is not made again; a failed one is (this
    /// is the next sheet, B13).
    func prime() {
        guard passed == nil else { return }
        Task { _ = await self.check() }
    }

    /// "Try again" on a failed check.
    func recheck() {
        Task { _ = await self.check() }
    }

    /// The ruling a hand-over opens on: a passed one young enough, else a
    /// check made now.
    func ensure() async -> Checked {
        if let passed { return passed }
        return await check()
    }

    /// Check now — one at a time; a second asker shares the first's fetch.
    @discardableResult
    func check() async -> Checked {
        if let running { return await running.value }
        let task = Task { @MainActor [fetch, clock] () -> Checked in
            guard let url = URL(string: signthisWebCheckUrl()) else {
                let at = clock()
                return Checked(observed: nil, ended: true, atMs: at, line: signthisWebAdmit(observed: nil, nowMs: at))
            }
            let (body, ended) = await fetch(url)
            let at = clock()
            let observed = body.map { signerPageHash(bytes: $0) }
            let line = signthisWebAdmit(observed: observed, nowMs: at)
            // Another host is asked only when the page could not be had: a
            // served page needs no alibi for the network.
            let other = line.opens ? false : await self.otherHostAnswered()
            self.reminder = signthisTryReport(
                observation: SignThisObservation(web: observed, ended: ended, otherHost: other), nowMs: at
            )
            return Checked(observed: observed, ended: ended, atMs: at, line: line)
        }
        running = task
        checking = true
        let checked = await task.value
        running = nil
        checking = false
        last = checked
        SignThisDebug.log("page check: \(checked.line.opens ? "accepted" : checked.line.key)")
        return checked
    }

    /// The reminder as it stands now (it goes stale by itself).
    func reminderNow() -> SignThisReminder {
        reminder = signthisReminder(nowMs: nowMs)
        return reminder
    }

    #if DEBUG
    /// A gallery's board: a ruling as if a check had run.
    func setForBoard(_ checked: Checked?, reminder: SignThisReminder = SignThisReminder(due: false, signthisAnswers: false)) {
        last = checked
        checking = false
        self.reminder = reminder
    }
    #endif

    /// One plain GET with the core's check headers (a browser's navigation
    /// `Accept`): ephemeral, no redirect followed, bounded in time and size.
    nonisolated static func get(_ url: URL) async -> (body: Data?, ended: Bool) {
        let request = SignerPageChecks.request(url, headers: signerPageCheckHeaders())
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = budgetSeconds
        configuration.timeoutIntervalForResource = budgetSeconds + 5
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        let session = URLSession(configuration: configuration, delegate: NoRedirect(), delegateQueue: nil)
        defer { session.finishTasksAndInvalidate() }
        do {
            let (data, response) = try await session.data(for: request)
            guard (response as? HTTPURLResponse)?.statusCode == 200, data.count <= 1024 * 1024 else {
                return (nil, true)
            }
            return (data, true)
        } catch let error as URLError where error.code == .timedOut {
            return (nil, false)
        } catch {
            return (nil, true)
        }
    }

    /// The page that is fetched is the page that is opened: a redirect is
    /// another page, and is not followed.
    private final class NoRedirect: NSObject, URLSessionTaskDelegate {
        func urlSession(
            _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
            newRequest request: URLRequest
        ) async -> URLRequest? { nil }
    }
}

extension SignerIntegrityLine {
    /// The words SignThis's check is said with on the phone: checking, can't
    /// reach, took too long, not a version this wallet accepts.
    func signthisText(_ loc: Loc, slow: Bool) -> String {
        switch state {
        case .checking: loc.t("componentsUi.signing.signthis.checking")
        case .matches, .trustedHere: loc.t("componentsUi.signing.signthis.open")
        case .mismatch, .blocked, .allBlocked, .noVersion, .unchecked, .askToTrust:
            loc.t("componentsUi.signing.signthis.notAccepted")
        case .couldNotCheck:
            slow ? loc.t("componentsUi.signing.signthis.slow") : loc.t("componentsUi.signing.signthis.unreachable")
        }
    }
}

// MARK: - How a hand-over ended

/// Why SignThis did not sign — each said in one sentence of its own.
enum SignThisEnd: Equatable {
    /// The person declined on the page.
    case declined
    /// The page's own rules said no.
    case refused
    /// An answer the core would not take: another request, another version,
    /// another origin, another key, no user verification.
    case unverified
    /// The window was closed, or nothing answered in time.
    case closed
    /// B12: too large for an address.
    case tooLarge
    /// The page's check did not admit it; it never opened.
    case notOpened(SignerIntegrityLine)
    /// The account is set to the SignThis extension, which a phone cannot
    /// reach yet (step 6, camera).
    case extensionOnPhone
    /// Nothing could be put on screen, or the core built no request.
    case unavailable

    var key: String {
        switch self {
        case .declined: "componentsUi.signing.signthis.declined"
        case .refused: "componentsUi.signing.signthis.refused"
        case .unverified: "componentsUi.signing.signthis.unverified"
        case .closed: "componentsUi.signing.signthis.closed"
        case .tooLarge: "componentsUi.signing.signthis.tooLarge"
        case .notOpened: "componentsUi.signing.signthis.notOpened"
        case .extensionOnPhone: "componentsUi.signing.signthis.extensionPhone"
        case .unavailable: "componentsUi.signing.signthis.notOpened"
        }
    }

    /// The core's page-failure word (`PageFailure`) for the site and the
    /// sheet; `nil` is the person's own no.
    var pageFailure: String? {
        switch self {
        case .declined, .closed: nil
        case .refused: "refused"
        case .unverified: "mismatch"
        case .tooLarge, .notOpened, .extensionOnPhone, .unavailable: "not_opened"
        }
    }

    /// The core's refusal of an answer, as the sheet says it.
    init(refusal: SignThisRefusal) {
        switch refusal.code {
        case "declined": self = .declined
        case "refused": self = .refused
        default: self = .unverified
        }
    }
}

// MARK: - The answers (CHANNELS §1, back)

/// The requests this app handed over and waits on, by id. An answer link is
/// an EVENT for one of them, never a navigation: an answer for no request
/// this app is waiting on — or one the core cannot read — is dropped in
/// silence (CHANNELS §1). Whether it is the answer is decided later, by the
/// core, against the request it names.
@MainActor
final class SignThisAnswers {
    static let shared = SignThisAnswers()

    private var waiting: [String: CheckedContinuation<String?, Never>] = [:]

    /// A link the system handed the app. `true` when it was this app's answer
    /// link (handled, whether or not anyone waited for it).
    @discardableResult
    func deliver(_ url: URL) -> Bool {
        let text = url.absoluteString
        guard signthisIsAnswerLink(url: text) else { return false }
        guard let read = signthisReadAnswerLink(url: text), let id = read.id else {
            SignThisDebug.log("an answer link that does not read: dropped")
            return true
        }
        guard let continuation = waiting.removeValue(forKey: id) else {
            SignThisDebug.log("an answer for a request not waited on: dropped")
            return true
        }
        continuation.resume(returning: read.answer)
        return true
    }

    /// Wait for the answer to `id`; `nil` when the wait ends without one.
    func wait(for id: String) async -> String? {
        await withCheckedContinuation { continuation in
            if let earlier = waiting.removeValue(forKey: id) { earlier.resume(returning: nil) }
            waiting[id] = continuation
        }
    }

    /// The wait for `id` is over without an answer; a later answer is dropped.
    func end(_ id: String) {
        waiting.removeValue(forKey: id)?.resume(returning: nil)
    }

    func isWaiting(for id: String) -> Bool { waiting[id] != nil }
}

// MARK: - The signer

/// SignThis as the spine and the machines reach it — a port, so the money
/// path can be tested without a browser.
@MainActor
protocol SignThisPort: AnyObject {
    /// A transaction, a batch, a site's message or typed data, a multisig
    /// execution or an owner's proof, over exactly `digest`, by one of `keys`.
    func sign(
        input: TrustedSignerInput, draft: UserOpDraft?, digest: Data, keys: [WalletKeyRecord], channel: String
    ) async -> SignThisSigner.Signed

    /// A multisig member's approval over exactly `digest`.
    func approve(
        input: TrustedSignerApprovalInput, digest: Data, keys: [WalletKeyRecord], channel: String
    ) async -> SignThisSigner.Signed

    /// A key ceremony the machine asked for (`operationJson`).
    func ceremony(
        operationJson: String, walletName: String, registry: String,
        deployment: SignerRegistryDeployment?, memberChallenge: Data?, memberKey: WalletKeyRecord?
    ) async -> TrustedSignerCeremonyStep
}

@MainActor
final class SignThisSigner: NSObject, SignThisPort, ASWebAuthenticationPresentationContextProviding {

    enum Signed {
        case accepted(credentialIdHex: String, assertion: WebAuthnAssertion)
        case failed(SignThisEnd)
    }

    /// How long a request is waited on (the page's own ceremony included).
    static let timeoutSeconds: UInt64 = 5 * 60

    private let loc: Loc
    private let checks: SignThisChecks
    private let answers: SignThisAnswers
    private var session: ASWebAuthenticationSession?
    /// The card a ceremony (and an extension's refusal) is said on.
    private var card: UIViewController?
    private var cardModel: SignThisCardModel?
    private var busy = false

    init(loc: Loc, checks: SignThisChecks = .shared, answers: SignThisAnswers = .shared) {
        self.loc = loc
        self.checks = checks
        self.answers = answers
        super.init()
    }

    // MARK: Signatures

    func sign(
        input: TrustedSignerInput, draft: UserOpDraft?, digest: Data, keys: [WalletKeyRecord], channel: String
    ) async -> Signed {
        await signature(channel: channel) { id, channel in
            try signthisSignatureRequest(input: input, draft: draft, id: id, digest: digest, channel: channel)
        } accept: { kept, answer in
            signthisAccept(kept: kept, answer: answer, keys: keys, digest: digest)
        }
    }

    func approve(
        input: TrustedSignerApprovalInput, digest: Data, keys: [WalletKeyRecord], channel: String
    ) async -> Signed {
        await signature(channel: channel) { id, channel in
            try signthisApprovalRequest(input: input, id: id, digest: digest, channel: channel)
        } accept: { kept, answer in
            signthisAccept(kept: kept, answer: answer, keys: keys, digest: digest)
        }
    }

    /// One signature: a request with a fresh id, handed to the web
    /// deployment, its answer taken only by `accept`. An account set to the
    /// extension is refused with a sentence and offered the web page this
    /// time — a NEW request with its own id; nothing else moves a request.
    private func signature(
        channel: String,
        build: (Data, String) throws -> SignThisKept,
        accept: (SignThisKept, String) -> SignThisOutcome
    ) async -> Signed {
        guard !busy else { return .failed(.unavailable) }
        busy = true
        defer { busy = false }
        if channel == "extension" {
            // Step 6 (camera) is not built: a phone cannot reach the
            // extension, and signs nowhere else by itself.
            guard await askWebOnce() else { return .failed(.extensionOnPhone) }
        }
        let kept: SignThisKept
        do {
            kept = try build(PasskeyExecutor.random(16), "web")
        } catch {
            SignThisDebug.log("no request built: \(error)")
            return .failed(.unavailable)
        }
        switch await handOver(kept, waitingCard: false) {
        case .answer(let answer):
            switch accept(kept, answer) {
            case .accepted(let credentialIdHex, let assertion):
                return .accepted(credentialIdHex: credentialIdHex, assertion: assertion)
            case .refused(let refusal):
                SignThisDebug.log("answer not taken: \(refusal.code) \(refusal.pageCode ?? "")")
                return .failed(SignThisEnd(refusal: refusal))
            }
        case .ended(let end):
            return .failed(end)
        }
    }

    // MARK: Ceremonies

    func ceremony(
        operationJson: String, walletName: String, registry: String,
        deployment: SignerRegistryDeployment?, memberChallenge: Data?, memberKey: WalletKeyRecord?
    ) async -> TrustedSignerCeremonyStep {
        guard !busy else {
            SignThisDebug.log("a ceremony while another runs: refused")
            return .failed(kind: .other, message: loc.t(SignThisEnd.unavailable.key))
        }
        busy = true
        defer { busy = false }
        let lineKey = signthisCeremonyLineKey(operationJson: operationJson)
            ?? "componentsUi.signing.signthis.ceremonyConfirm"
        let kept: SignThisKept
        do {
            var nonce = PasskeyExecutor.random(8)
            if nonce.count != 8 { nonce = Data(count: 8) }
            kept = try signthisCeremonyRequest(
                operationJson: operationJson, walletName: walletName, registry: registry,
                deployment: deployment, memberChallenge: memberChallenge,
                nowMs: UInt64(Date().timeIntervalSince1970 * 1000), nonce: nonce, id: PasskeyExecutor.random(16)
            )
        } catch {
            SignThisDebug.log("no ceremony request built: \(error)")
            return .failed(kind: .other, message: loc.t(SignThisEnd.unavailable.key))
        }
        // The ceremony's short sheet: its line and the one button, the check
        // shown in place of the button while it has not passed.
        let model = SignThisCardModel(stage: .ready, line: lineKey)
        guard presentCard(model) else {
            SignThisDebug.log("no screen to put the ceremony's card on")
            return .failed(kind: .other, message: loc.t(SignThisEnd.unavailable.key))
        }
        defer { dismissCard() }
        checks.prime()
        #if DEBUG
        // The live proof's harness cannot tap (`SignThisProbe`).
        let pressed = ProcessInfo.processInfo.environment["VELA_SIGNTHIS_PROBE"] != nil
            ? true : await model.waitForContinue()
        #else
        let pressed = await model.waitForContinue()
        #endif
        guard pressed else { return .failed(kind: .cancelled, message: nil) }
        let ended = await handOver(kept, waitingCard: true)
        let outcome: SignThisCeremonyOutcome
        switch ended {
        case .ended(let end):
            if end == .closed || end == .declined { return .failed(kind: .cancelled, message: nil) }
            return .failed(kind: .other, message: loc.t(end.key))
        case .answer(let answer):
            switch kept.kind {
            case "create_passkey": outcome = signthisAcceptCreate(kept: kept, answer: answer)
            case "member_proof":
                guard let memberKey, let memberChallenge else {
                    return .failed(kind: .other, message: loc.t(SignThisEnd.unverified.key))
                }
                outcome = signthisAcceptMemberProof(
                    kept: kept, answer: answer, key: memberKey, memberChallenge: memberChallenge
                )
            default: outcome = signthisAcceptDiscovery(kept: kept, answer: answer)
            }
        }
        switch outcome {
        case .registered(let json):
            VelaHaptic.success.play()
            return .registered(json)
        case .asserted(let json):
            VelaHaptic.success.play()
            return .asserted(json)
        case .refused(let refusal):
            SignThisDebug.log("ceremony answer not taken: \(refusal.code) \(refusal.pageCode ?? "")")
            let end = SignThisEnd(refusal: refusal)
            return end == .declined
                ? .failed(kind: .cancelled, message: nil)
                : .failed(kind: .other, message: loc.t(end.key))
        }
    }

    // MARK: One hand-over

    private enum Handed {
        case answer(String)
        case ended(SignThisEnd)
    }

    /// Open the checked page with `kept` in its address and wait for the
    /// answer to its id. The page opened is the page that was checked — the
    /// core builds the address over the hash this phone observed; nothing
    /// opens when the check did not admit it, and nothing opens for a request
    /// too large for an address.
    private func handOver(_ kept: SignThisKept, waitingCard: Bool) async -> Handed {
        let checked = await checks.ensure()
        let address: String
        switch signthisLaunch(kept: kept, observed: checked.observed, checkedAtMs: checked.atMs) {
        case .open(let url):
            address = url
        case .notAdmitted(let line):
            return .ended(.notOpened(line))
        case .tooLarge(let bytes):
            SignThisDebug.log("request \(kept.kind) too large for an address (\(bytes) bytes)")
            return .ended(.tooLarge)
        }
        guard let url = URL(string: address) else { return .ended(.unavailable) }
        SignThisDebug.opened(address)
        if waitingCard { cardModel?.stage = .waiting }
        let waiting = Task { await answers.wait(for: kept.id) }
        let timeout = Task { [answers] in
            try? await Task.sleep(nanoseconds: Self.timeoutSeconds * 1_000_000_000)
            if !Task.isCancelled { answers.end(kept.id) }
        }
        cardModel?.reopen = { [weak self] in self?.open(url, id: kept.id) }
        cardModel?.cancel = { [answers] in answers.end(kept.id) }
        open(url, id: kept.id)
        let answer = await waiting.value
        timeout.cancel()
        closeSession()
        guard let answer else { return .ended(.closed) }
        return .answer(answer)
    }

    /// The page in the system's in-app browser. Its completion is the answer
    /// link (handed to the same door the system's own delivery ends in), or
    /// the person closing it.
    private func open(_ url: URL, id: String) {
        #if DEBUG
        // A harness hands the answer link in itself (`simctl openurl`), with
        // the page left to the desktop browser that signs it.
        if ProcessInfo.processInfo.environment["VELA_SIGNTHIS_NO_BROWSER"] == "1" { return }
        #endif
        closeSession()
        let completion: ASWebAuthenticationSession.CompletionHandler = { [weak self] callback, error in
            Task { @MainActor in
                guard let self else { return }
                if let callback, self.answers.deliver(callback) { return }
                if error != nil, self.answers.isWaiting(for: id) {
                    // Closed: nothing was sent (CHANNELS §1).
                    self.answers.end(id)
                }
            }
        }
        let session = ASWebAuthenticationSession(
            url: url, callback: .customScheme(signthisAnswerScheme()), completionHandler: completion
        )
        session.presentationContextProvider = self
        // A signing page keeps nothing between visits, and an ephemeral
        // session asks no "wants to use … to sign in" question the person
        // would have to answer before a signing page they did not log in to.
        session.prefersEphemeralWebBrowserSession = true
        self.session = session
        if !session.start() {
            SignThisDebug.log("the in-app browser did not start")
            answers.end(id)
        }
    }

    private func closeSession() {
        session?.cancel()
        session = nil
    }

    // MARK: The extension's refusal

    /// The account is set to the extension: say so, and offer the web page
    /// this time. `true` when the person took it.
    private func askWebOnce() async -> Bool {
        let model = SignThisCardModel(stage: .extensionOnPhone, line: SignThisEnd.extensionOnPhone.key)
        guard presentCard(model) else { return false }
        defer { dismissCard() }
        return await model.waitForContinue()
    }

    // MARK: Presentation

    private func presentCard(_ model: SignThisCardModel) -> Bool {
        guard let presenter = Self.presenter else { return false }
        let scheme: ColorScheme = presenter.traitCollection.userInterfaceStyle == .dark ? .dark : .light
        let host = UIHostingController(
            rootView: SignThisCard(loc: loc, model: model, checks: checks).themed(scheme)
        )
        host.modalPresentationStyle = .pageSheet
        host.sheetPresentationController?.detents = [.medium()]
        host.isModalInPresentation = true
        card = host
        cardModel = model
        presenter.present(host, animated: false)
        return true
    }

    private func dismissCard() {
        guard let card else { return }
        self.card = nil
        cardModel = nil
        card.presentingViewController?.dismiss(animated: true)
    }

    nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        MainActor.assumeIsolated {
            // The key window of the active scene; while no scene is active (a
            // simulator without its window) a window of the browser's own,
            // which the session presents from — an inactive scene's window
            // makes `start()` refuse.
            if let window = Self.presenter?.view.window, window.windowScene?.activationState == .foregroundActive {
                return window
            }
            return ASPresentationAnchor()
        }
    }

    private static var presenter: UIViewController? {
        SignThisScreen.topmost
    }
}

// MARK: - The card (a ceremony's short sheet; the extension's refusal)

@MainActor
@Observable
final class SignThisCardModel {
    enum Stage: Equatable {
        /// A ceremony's line and "Continue in SignThis".
        case ready
        /// The page has the request.
        case waiting
        /// The account is set to the extension.
        case extensionOnPhone
    }

    var stage: Stage
    /// The corpus key of the card's line.
    var line: String
    var reopen: (() -> Void)?
    var cancel: () -> Void = {}
    @ObservationIgnored private var answer: CheckedContinuation<Bool, Never>?

    init(stage: Stage, line: String) {
        self.stage = stage
        self.line = line
    }

    func waitForContinue() async -> Bool {
        await withCheckedContinuation { continuation in
            answer = continuation
        }
    }

    func answered(_ yes: Bool) {
        let waiting = answer
        answer = nil
        waiting?.resume(returning: yes)
        if !yes { cancel() }
    }
}

struct SignThisCard: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    @Bindable var model: SignThisCardModel
    let checks: SignThisChecks
    /// Recovery mode's setting, from the failure's reminder. `nil`: none here.
    var onRecoveryMode: (() -> Void)? = SignThisRecoveryDoor.open

    var body: some View {
        VStack(alignment: .leading, spacing: Tokens.Space.s16) {
            Text(verbatim: "SignThis")
                .typeRole(Typography.label)
                .foregroundStyle(theme.fgMuted)
            Text(verbatim: title)
                .typeRole(Typography.title)
                .foregroundStyle(theme.fgBase)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("signthis.card.title")
            if model.stage == .waiting {
                Text(verbatim: loc.t("componentsUi.signing.signthis.waitingHint"))
                    .typeRole(Typography.body)
                    .foregroundStyle(theme.fgMuted)
                ProgressView().frame(maxWidth: .infinity)
            }
            Spacer(minLength: Tokens.Space.s8)
            buttons
        }
        .padding(Tokens.Space.s24)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(theme.bgBase.ignoresSafeArea())
    }

    private var title: String {
        model.stage == .waiting ? loc.t("componentsUi.signing.signthis.waiting") : loc.t(model.line)
    }

    @ViewBuilder
    private var buttons: some View {
        switch model.stage {
        case .ready:
            SignThisGate(model: .of(checks, loc: loc), onRecheck: { checks.recheck() },
                         onRecoveryMode: onRecoveryMode) {
                model.answered(true)
            }
            VelaButton(title: loc.t("common.cancel"), kind: .secondary) { model.answered(false) }
                .accessibilityIdentifier("signthis.card.cancel")
        case .waiting:
            if let reopen = model.reopen {
                VelaButton(title: loc.t("componentsUi.signing.signthis.ceremonyOpen"), kind: .secondary, action: reopen)
                    .accessibilityIdentifier("signthis.card.reopen")
            }
            VelaButton(title: loc.t("common.cancel"), kind: .secondary) { model.cancel() }
                .accessibilityIdentifier("signthis.card.cancel")
        case .extensionOnPhone:
            VelaButton(title: loc.t("componentsUi.signing.signthis.useWebOnce"), kind: .primary) {
                model.answered(true)
            }
            .accessibilityIdentifier("signthis.card.useWebOnce")
            VelaButton(title: loc.t("common.cancel"), kind: .secondary) { model.answered(false) }
                .accessibilityIdentifier("signthis.card.cancel")
        }
    }
}

/// The words and state of a SignThis short sheet's one button, read from the
/// page's check (`SignThisChecks`) and the core's reminder.
struct SignThisGateModel: Equatable {
    var opens: Bool
    var checking: Bool
    var open: String
    var checkingText: String
    /// What the check found, in place of the button; `nil` while it opens or
    /// runs.
    var failed: String?
    var retry: String
    /// D14: the reminder line, when the core says it is due.
    var reminder: String?
    var modeTitle: String

    @MainActor
    static func of(_ checks: SignThisChecks, loc: Loc) -> SignThisGateModel {
        let line = checks.line
        let checking = line.state == .checking
        return SignThisGateModel(
            opens: line.opens, checking: checking,
            open: loc.t("componentsUi.signing.signthis.open"),
            checkingText: loc.t("componentsUi.signing.signthis.checking"),
            failed: line.opens || checking ? nil : line.signthisText(loc, slow: checks.slow),
            retry: loc.t("componentsUi.signing.signthis.retry"),
            reminder: checks.reminder.due ? loc.t("componentsUi.signing.signthis.reminder") : nil,
            modeTitle: loc.t("componentsUi.signing.signthis.modeTitle")
        )
    }
}

/// The one button of a SignThis short sheet, or — while the page's check has
/// not passed — what the check found in its place, with "Try again"; and,
/// when the core says SignThis has really failed (D14), the line and the way
/// to the setting. Shared by the signing sheet's footer and the ceremony card.
struct SignThisGate: View {
    @Environment(\.theme) private var theme
    let model: SignThisGateModel
    /// The core's gate on the sheet (choices, warnings): the button waits on
    /// it as on the check.
    var enabled = true
    var danger = false
    var onRecheck: () -> Void = { SignThisChecks.shared.recheck() }
    var onRecoveryMode: (() -> Void)?
    let onContinue: () -> Void

    var body: some View {
        VStack(spacing: Tokens.Space.s8) {
            if let failed = model.failed {
                Text(verbatim: failed)
                    .typeRole(Typography.body)
                    .foregroundStyle(theme.fgBase)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity)
                    .accessibilityIdentifier("signthis.checkFailed")
                VelaButton(title: model.retry, kind: .secondary, action: onRecheck)
                    .accessibilityIdentifier("signthis.retry")
                if let reminder = model.reminder, let onRecoveryMode {
                    note(reminder)
                        .accessibilityIdentifier("signthis.reminder")
                    VelaButton(title: model.modeTitle, kind: .secondary, action: onRecoveryMode)
                        .accessibilityIdentifier("signthis.reminder.open")
                }
            } else {
                VelaButton(title: model.open, kind: danger ? .danger : .primary,
                           enabled: enabled && model.opens, loading: model.checking,
                           haptic: .press, action: onContinue)
                    .accessibilityIdentifier("signthis.continue")
                if model.checking {
                    note(model.checkingText)
                }
            }
        }
    }

    private func note(_ text: String) -> some View {
        Text(verbatim: text)
            .typeRole(Typography.rowSub)
            .foregroundStyle(theme.fgMuted)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity)
    }
}

/// The controller a SignThis card, the in-app browser or a recovery prompt is
/// put over: the key window's topmost, in the active scene — or, while the
/// scene is not active yet (a launch, a simulator without its window), the
/// first scene that has one.
@MainActor
enum SignThisScreen {
    static var topmost: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.activationState == .foregroundActive }
            ?? scenes.first { $0.activationState == .foregroundInactive }
            ?? scenes.first
        let window = scene?.windows.first { $0.isKeyWindow } ?? scene?.windows.first
        return window?.rootViewController?.topmost
    }
}

/// Where "Recovery mode" on a failure line leads: the setting. Set by the
/// app (`RootView`); nothing until then.
@MainActor
enum SignThisRecoveryDoor {
    static var open: (() -> Void)?
}

// MARK: - Debug

/// A debug build's trail of what SignThis was handed: the exact address it
/// opened, for a harness to load in a desktop browser. Nothing in a release
/// build.
enum SignThisDebug {
    @MainActor
    static func opened(_ address: String) {
        #if DEBUG
        print("[vela-signthis] open \(address)")
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            try? Data((address + "\n").utf8).write(to: dir.appendingPathComponent("signthis-last-url.txt"))
        }
        #endif
    }

    static func log(_ line: String) {
        #if DEBUG
        NSLog("[vela-signthis] %@", line)
        #endif
    }
}
