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
    /// Over 64 KiB: too large to show as a code (B12's reason), and the
    /// person did not send it to the web page.
    case codeTooLarge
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
        case .codeTooLarge: "componentsUi.signing.signthis.codeTooLarge"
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
        case .tooLarge, .notOpened, .codeTooLarge, .unavailable: "not_opened"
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

/// How one request is handed over (spec 110, "Channels, by shell" and "A phone
/// and the extension"). Each way is a request of its own, with its own id: a
/// way chosen on a wait ends that wait (a late answer is dropped) and builds a
/// new request. Nothing chooses a way but the account's setting and the
/// person's press.
enum SignThisWay: Equatable {
    /// The web deployment, by the URL channel in the in-app browser.
    case web
    /// Given by hand: shown as a Lumen Code for SignThis on a computer; the
    /// answer filmed.
    case camera
    /// Given by hand: copied as text; the answer pasted (the last resort).
    case paste
}

/// The wait of one hand-over: the answer, a way chosen instead, or its end
/// (Cancel, the page closed, the time limit). Settled once; anything after
/// that is dropped.
@MainActor
final class SignThisHandWait {
    enum Ending: Equatable {
        case answer(String)
        case switched(SignThisWay)
        case ended(SignThisEnd)
    }

    let id: String
    private var settled: Ending?
    private var continuation: CheckedContinuation<Ending, Never>?
    private var timer: Task<Void, Never>?

    /// `deadline`: the one wait of the request (five minutes from the first
    /// time it was shown); then nothing is taken.
    init(id: String, deadline: Date) {
        self.id = id
        let left = max(0, deadline.timeIntervalSinceNow)
        timer = Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(left * 1_000_000_000))
            guard !Task.isCancelled else { return }
            self?.settle(.ended(.closed))
        }
    }

    var isSettled: Bool { settled != nil }

    func settle(_ ending: Ending) {
        guard settled == nil else { return }
        settled = ending
        timer?.cancel()
        let waiting = continuation
        continuation = nil
        waiting?.resume(returning: ending)
    }

    func value() async -> Ending {
        if let settled { return settled }
        return await withCheckedContinuation { continuation = $0 }
    }
}

@MainActor
final class SignThisSigner: NSObject, SignThisPort, ASWebAuthenticationPresentationContextProviding {

    enum Signed {
        case accepted(credentialIdHex: String, assertion: WebAuthnAssertion)
        case failed(SignThisEnd)
    }

    /// How long a request is waited on (the page's own ceremony included):
    /// one wait from the first time the request is shown, whichever ways it
    /// is handed over in.
    static let timeoutSeconds: UInt64 = 5 * 60

    /// A request given to the person (spec 110, "Requests given by hand"):
    /// its answer is held to the pinned deployment its signed origin names
    /// (B24). The core's word.
    static let byHand = "hand"

    static let waitingKey = "componentsUi.signing.signthis.waiting"
    static let confirmKey = "componentsUi.signing.signthis.ceremonyConfirm"
    static let showCodeKey = "componentsUi.signing.signthis.showCode"
    static let codeTitleKey = "componentsUi.signing.signthis.codeTitle"
    static let pasteTitleKey = "componentsUi.signing.signthis.pasteTitle"
    static let notTheAnswerKey = "componentsUi.signing.signthis.filmNotAnswer"
    static let otherRequestKey = "componentsUi.signing.signthis.pasteOtherRequest"
    static let pasteNotAnswerKey = "componentsUi.signing.signthis.pasteNotAnswer"
    static let pasteUnreadableKey = "componentsUi.signing.signthis.pasteUnreadable"
    static let useComputerKey = "componentsUi.signing.signthis.useComputer"

    private let loc: Loc
    private let checks: SignThisChecks
    private let answers: SignThisAnswers
    /// `false` (the tests): nothing is put on screen; the card's model moves
    /// exactly as it would.
    private let presents: Bool
    /// The camera the answer is filmed with: the app's one scanner
    /// (`AppGraph.camera`), never a second. `nil`: the filming screen says
    /// the camera cannot be used.
    var camera: CameraScanner?
    private var session: ASWebAuthenticationSession?
    /// The controller the card is drawn in, and whether it covers the screen
    /// (the code, the camera) or is a sheet (a ceremony's card, paste).
    private var card: UIViewController?
    private var cardFull = false
    /// The one card SignThis puts up: a ceremony's, or — for any request —
    /// the code, the camera, the paste card and the too-large card.
    private(set) var cardModel: SignThisCardModel?
    /// The hand-over waited on now.
    private var wait: SignThisHandWait?
    private var busy = false

    init(loc: Loc, checks: SignThisChecks = .shared, answers: SignThisAnswers = .shared, presents: Bool = true) {
        self.loc = loc
        self.checks = checks
        self.answers = answers
        self.presents = presents
        super.init()
    }

    // MARK: The person's presses

    /// "Use a computer instead", "Use the web page this time", "Copy and
    /// paste instead": the card's question answered that way, or the wait it
    /// was chosen from ended for a new request given that way.
    func use(_ way: SignThisWay) {
        if let model = cardModel, model.asking {
            model.choose(way)
            return
        }
        wait?.settle(.switched(way))
    }

    /// Cancel (or ✕) on any of SignThis's cards: the question answered no,
    /// or the wait given up — a late answer is dropped.
    func cancel() {
        if let model = cardModel, model.asking {
            model.choose(nil)
            return
        }
        wait?.settle(.ended(.closed))
    }

    /// "Scan the answer": the camera's screen (it opens the camera, B28).
    func scanAnswer() {
        guard let model = cardModel, model.stage == .showCode else { return }
        model.said = nil
        model.stage = .film
    }

    /// "Show the code again": the camera closes, the code is back.
    func showCodeAgain() {
        guard let model = cardModel, model.stage == .film else { return }
        model.said = nil
        model.stage = .showCode
    }

    /// A file the camera read whole (CHANNELS §3.3): the answer to the
    /// request on screen is taken; anything else is said in one line and the
    /// camera keeps filming.
    func filmed(name: String, bytes: Data) {
        guard let wait else { return }
        switch signthisReadCameraAnswer(name: name, bytes: bytes) {
        case .answer(let id, let answer):
            if id == wait.id {
                wait.settle(.answer(answer))
            } else {
                SignThisDebug.log("a filmed answer for another request: dropped")
                say(Self.otherRequestKey)
            }
        case .dropped(let reason):
            SignThisDebug.log("a filmed file that is not the answer (\(reason)): dropped")
            say(Self.notTheAnswerKey)
        }
    }

    /// "Paste the answer", with what the pasteboard held at that press.
    func pasted(_ text: String?) {
        guard let wait else { return }
        switch signthisReadPasteAnswer(text: text ?? "") {
        case .answer(let id, let answer):
            if id == wait.id {
                wait.settle(.answer(answer))
            } else {
                SignThisDebug.log("a pasted answer for another request: dropped")
                say(Self.otherRequestKey)
            }
        case .notAnAnswer:
            say(Self.pasteNotAnswerKey)
        case .unreadable:
            say(Self.pasteUnreadableKey)
        }
    }

    /// "Copy the request" was pressed (the screen wrote the pasteboard).
    func copied() {
        cardModel?.copied = true
        cardModel?.said = nil
    }

    private func say(_ key: String) {
        guard let model = cardModel, model.byHand else { return }
        model.said = key
    }

    // MARK: Signatures

    func sign(
        input: TrustedSignerInput, draft: UserOpDraft?, digest: Data, keys: [WalletKeyRecord], channel: String
    ) async -> Signed {
        await signature(channel: channel) { id, channel in
            let kept = try signthisSignatureRequest(input: input, draft: draft, id: id, digest: digest, channel: channel)
            // Spec 110 I2: the request about to go to SignThis is the one
            // Elume explains, when the sheet's press asked for it — beside the
            // hand-off, which nothing here waits on.
            Self.handed?(input.account, kept.request)
            return kept
        } accept: { kept, answer in
            signthisAccept(kept: kept, answer: answer, keys: keys, digest: digest)
        }
    }

    /// Spec 110 I2: told the exact bytes of each signature request the core
    /// built, for `account`, as it is handed over (`ElumeExplain.handed`).
    /// It returns at once and never stands in the signature's way. Set by the
    /// app.
    static var handed: ((_ account: String, _ request: String) -> Void)?

    func approve(
        input: TrustedSignerApprovalInput, digest: Data, keys: [WalletKeyRecord], channel: String
    ) async -> Signed {
        await signature(channel: channel) { id, channel in
            try signthisApprovalRequest(input: input, id: id, digest: digest, channel: channel)
        } accept: { kept, answer in
            signthisAccept(kept: kept, answer: answer, keys: keys, digest: digest)
        }
    }

    /// One signature: a request with a fresh id, handed over the account's
    /// way — the web deployment, or, for an account set to the extension, by
    /// hand as a code (B18) — its answer taken only by `accept`. A way chosen
    /// on a wait builds a NEW request with its own id; nothing else moves one.
    private func signature(
        channel: String,
        build: (Data, String) throws -> SignThisKept,
        accept: (SignThisKept, String) -> SignThisOutcome
    ) async -> Signed {
        guard !busy else { return .failed(.unavailable) }
        busy = true
        defer {
            busy = false
            endCard()
        }
        let deadline = Date().addingTimeInterval(TimeInterval(Self.timeoutSeconds))
        var way: SignThisWay = channel == "extension" ? .camera : .web
        while true {
            let kept: SignThisKept
            do {
                kept = try build(PasskeyExecutor.random(16), way == .web ? "web" : Self.byHand)
            } catch {
                SignThisDebug.log("no request built: \(error)")
                return .failed(.unavailable)
            }
            switch await handOver(kept, way: way, line: Self.waitingKey, forSignature: true, deadline: deadline) {
            case .switched(let to):
                way = to
            case .ended(let end):
                return .failed(end)
            case .answer(let answer):
                switch accept(kept, answer) {
                case .accepted(let credentialIdHex, let assertion):
                    return .accepted(credentialIdHex: credentialIdHex, assertion: assertion)
                case .refused(let refusal):
                    SignThisDebug.log("answer not taken: \(refusal.code) \(refusal.pageCode ?? "")")
                    return .failed(SignThisEnd(refusal: refusal))
                }
            }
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
        defer {
            busy = false
            endCard()
        }
        let lineKey = signthisCeremonyLineKey(operationJson: operationJson) ?? Self.confirmKey
        // The core builds it for the web deployment; given by hand, the same
        // request is marked so (its answer may come from either pinned
        // deployment, B24). Each way is a request of its own.
        let build = { (way: SignThisWay) throws -> SignThisKept in
            var nonce = PasskeyExecutor.random(8)
            if nonce.count != 8 { nonce = Data(count: 8) }
            var kept = try signthisCeremonyRequest(
                operationJson: operationJson, walletName: walletName, registry: registry,
                deployment: deployment, memberChallenge: memberChallenge,
                nowMs: UInt64(Date().timeIntervalSince1970 * 1000), nonce: nonce, id: PasskeyExecutor.random(16)
            )
            if way != .web { kept.channel = Self.byHand }
            return kept
        }
        var kept: SignThisKept
        do {
            kept = try build(.web)
        } catch {
            SignThisDebug.log("no ceremony request built: \(error)")
            return .failed(kind: .other, message: loc.t(SignThisEnd.unavailable.key))
        }
        // The ceremony's short sheet: its line and the one button, the check
        // shown in place of the button while it has not passed; a quiet "Use
        // a computer instead" under it.
        let model = SignThisCardModel(stage: .ready, line: lineKey)
        guard await show(model) else {
            SignThisDebug.log("no screen to put the ceremony's card on")
            return .failed(kind: .other, message: loc.t(SignThisEnd.unavailable.key))
        }
        checks.prime()
        var way: SignThisWay
        if let probed = Self.probeWay {
            way = probed
        } else {
            guard let chosen = await model.waitForChoice() else { return .failed(kind: .cancelled, message: nil) }
            way = chosen
        }
        let deadline = Date().addingTimeInterval(TimeInterval(Self.timeoutSeconds))
        var first = true
        let answer: String
        handing: while true {
            if !first || way != .web {
                do {
                    kept = try build(way)
                } catch {
                    return .failed(kind: .other, message: loc.t(SignThisEnd.unavailable.key))
                }
            }
            first = false
            switch await handOver(kept, way: way, line: lineKey, forSignature: false, deadline: deadline) {
            case .switched(let to):
                way = to
            case .ended(let end):
                if end == .closed || end == .declined { return .failed(kind: .cancelled, message: nil) }
                return .failed(kind: .other, message: loc.t(end.key))
            case .answer(let answered):
                answer = answered
                break handing
            }
        }
        let outcome: SignThisCeremonyOutcome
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

    /// DEBUG: the live proof's harness cannot tap (`SignThisProbe`): a
    /// ceremony's card answers itself — the web page, or, for `…:camera`,
    /// the code.
    private static var probeWay: SignThisWay? {
        #if DEBUG
        guard let probe = ProcessInfo.processInfo.environment["VELA_SIGNTHIS_PROBE"], !probe.isEmpty else { return nil }
        return probe.hasSuffix(":camera") ? .camera : .web
        #else
        return nil
        #endif
    }

    // MARK: One hand-over

    private func handOver(
        _ kept: SignThisKept, way: SignThisWay, line: String, forSignature: Bool, deadline: Date
    ) async -> SignThisHandWait.Ending {
        switch way {
        case .web: await byPage(kept, line: line, forSignature: forSignature, deadline: deadline)
        case .camera: await byCamera(kept, forSignature: forSignature, deadline: deadline)
        case .paste: await byPaste(kept, forSignature: forSignature, deadline: deadline)
        }
    }

    /// Open the checked page with `kept` in its address and wait for the
    /// answer to its id. The page opened is the page that was checked — the
    /// core builds the address over the hash this phone observed; nothing
    /// opens when the check did not admit it, and nothing opens for a request
    /// too large for an address.
    private func byPage(
        _ kept: SignThisKept, line: String, forSignature: Bool, deadline: Date
    ) async -> SignThisHandWait.Ending {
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
        SignThisDebug.log("request \(kept.kind) handed to the web page (id \(kept.id))")
        let w = SignThisHandWait(id: kept.id, deadline: deadline)
        wait = w
        defer { if wait === w { wait = nil } }
        // A signature's wait is drawn by the sheet that asked; a ceremony's
        // on its card, with "Open SignThis" again, Cancel and the quiet line.
        if forSignature {
            await dismissCard()
            cardModel = nil
        } else if let model = cardModel {
            model.stage = .waiting
            model.line = line
            model.reopen = { [weak self] in self?.open(url, id: kept.id) }
            _ = await show(model)
        }
        let linked = Task { [answers] in
            let answer = await answers.wait(for: kept.id)
            w.settle(answer.map { .answer($0) } ?? .ended(.closed))
        }
        open(url, id: kept.id)
        let ending = await w.value()
        // A late answer is dropped.
        answers.end(kept.id)
        linked.cancel()
        closeSession()
        cardModel?.reopen = nil
        return ending
    }

    /// The request as a code (CHANNELS §3.3: `signthis-request.json`, at
    /// Slow, B27), for SignThis on a computer to film; the answer filmed back
    /// (`filmed`). Over 64 KiB it is not shown: the card says so and offers
    /// the web page this time.
    private func byCamera(_ kept: SignThisKept, forSignature: Bool, deadline: Date) async -> SignThisHandWait.Ending {
        let code: LumenSender
        switch signthisCameraSender(kept: kept, seed: UInt32.random(in: UInt32.min...UInt32.max)) {
        case .show(let sender):
            code = sender
        case .tooLarge(let bytes):
            SignThisDebug.log("request \(kept.kind) too large for a code (\(bytes) bytes)")
            let model = cardModel ?? SignThisCardModel(stage: .codeTooLarge, line: SignThisEnd.codeTooLarge.key)
            model.stage = .codeTooLarge
            model.line = SignThisEnd.codeTooLarge.key
            model.forSignature = forSignature
            guard await show(model) else { return .ended(.unavailable) }
            return await model.waitForChoice() == .web ? .switched(.web) : .ended(.codeTooLarge)
        case .malformed:
            return .ended(.unavailable)
        }
        let w = SignThisHandWait(id: kept.id, deadline: deadline)
        wait = w
        defer { if wait === w { wait = nil } }
        let model = cardModel ?? SignThisCardModel(stage: .showCode, line: Self.codeTitleKey)
        model.forSignature = forSignature
        model.code = code
        model.text = nil
        model.said = nil
        model.line = Self.codeTitleKey
        model.stage = .showCode
        guard await show(model) else { return .ended(.unavailable) }
        SignThisDebug.log("request \(kept.kind) shown as a code (\(kept.request.utf8.count) bytes, id \(kept.id))")
        let ending = await w.value()
        model.code = nil
        return ending
    }

    /// The request as text to copy (CHANNELS §4), the answer pasted back
    /// (`pasted`). The pasteboard is touched only on the two presses (B26).
    private func byPaste(_ kept: SignThisKept, forSignature: Bool, deadline: Date) async -> SignThisHandWait.Ending {
        guard let text = signthisPasteRequestText(kept: kept) else { return .ended(.unavailable) }
        let w = SignThisHandWait(id: kept.id, deadline: deadline)
        wait = w
        defer { if wait === w { wait = nil } }
        let model = cardModel ?? SignThisCardModel(stage: .paste, line: Self.pasteTitleKey)
        model.forSignature = forSignature
        model.code = nil
        model.text = text
        model.copied = false
        model.said = nil
        model.line = Self.pasteTitleKey
        model.stage = .paste
        guard await show(model) else { return .ended(.unavailable) }
        SignThisDebug.log("request \(kept.kind) given as text (\(text.count) chars)")
        let ending = await w.value()
        model.text = nil
        return ending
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
        guard presents else { return }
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

    // MARK: Presentation

    /// Put `model`'s stage on screen: the code and the camera over the whole
    /// screen, the rest as a sheet. A stage of the same kind is drawn by the
    /// controller already up (it observes the model).
    private func show(_ model: SignThisCardModel) async -> Bool {
        cardModel = model
        model.use = { [weak self] way in self?.use(way) }
        model.cancel = { [weak self] in self?.cancel() }
        guard presents else { return true }
        let full = model.stage == .showCode || model.stage == .film
        if let card, card.presentingViewController != nil, cardFull == full { return true }
        await dismissCard()
        guard let presenter = Self.presenter else { return false }
        let scheme: ColorScheme = presenter.traitCollection.userInterfaceStyle == .dark ? .dark : .light
        let host = UIHostingController(
            rootView: SignThisCardHost(loc: loc, model: model, checks: checks, camera: camera,
                                       actions: .of(self)).themed(scheme)
        )
        if full {
            host.modalPresentationStyle = .fullScreen
        } else {
            host.modalPresentationStyle = .pageSheet
            host.sheetPresentationController?.detents = model.stage == .paste ? [.large()] : [.medium()]
        }
        host.isModalInPresentation = true
        card = host
        cardFull = full
        presenter.present(host, animated: !full)
        return true
    }

    private func dismissCard() async {
        guard let card else { return }
        self.card = nil
        guard let presenting = card.presentingViewController else { return }
        await withCheckedContinuation { continuation in
            presenting.dismiss(animated: false) { continuation.resume() }
        }
    }

    /// The request is over: whatever SignThis put up goes.
    private func endCard() {
        wait = nil
        cardModel = nil
        guard let card else { return }
        self.card = nil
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

/// Where a SignThis wait's quiet "Use a computer instead" leads, from a screen
/// that is not SignThis's own card (the signing sheet). Set by the app.
@MainActor
enum SignThisWayDoor {
    static var use: ((SignThisWay) -> Void)?
}

// MARK: - The card (a ceremony's short sheet, its wait, a request too large for a code)

@MainActor
@Observable
final class SignThisCardModel {
    enum Stage: Equatable {
        /// A ceremony's line and "Continue in SignThis".
        case ready
        /// The page has the request.
        case waiting
        /// A request too large to show as a code: "Use the web page this
        /// time" or Cancel.
        case codeTooLarge
        /// The request as a code, for SignThis on a computer to film.
        case showCode
        /// The camera, filming the answer on the computer.
        case film
        /// The request as text to copy, the answer to paste.
        case paste
    }

    var stage: Stage
    /// The corpus key of the card's line.
    var line: String
    /// A signature's (the sheet that asked draws its web wait).
    var forSignature = false
    /// `.showCode`, `.film`: the code on screen.
    var code: LumenSender?
    /// `.paste`: the request's text.
    var text: String?
    /// `.film`, `.paste`: what the last thing filmed or pasted was, as a
    /// corpus key.
    var said: String?
    /// `.paste`: the request was copied.
    var copied = false
    var reopen: (() -> Void)?
    /// The wait's Cancel, and a way chosen on it: the signer's.
    @ObservationIgnored var cancel: () -> Void = {}
    @ObservationIgnored var use: (SignThisWay) -> Void = { _ in }
    @ObservationIgnored private var answer: CheckedContinuation<SignThisWay?, Never>?

    init(stage: Stage, line: String) {
        self.stage = stage
        self.line = line
    }

    /// Given by hand: drawn over everything, whoever asked.
    var byHand: Bool { stage == .showCode || stage == .film || stage == .paste }

    /// The card asks a question (its one button, a way, or Cancel).
    var asking: Bool { answer != nil }

    /// The way the person chose on the card; `nil` for Cancel.
    func waitForChoice() async -> SignThisWay? {
        await withCheckedContinuation { continuation in
            answer = continuation
        }
    }

    func choose(_ way: SignThisWay?) {
        let waiting = answer
        answer = nil
        waiting?.resume(returning: way)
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
        model.stage == .waiting ? loc.t(SignThisSigner.waitingKey) : loc.t(model.line)
    }

    @ViewBuilder
    private var buttons: some View {
        switch model.stage {
        case .ready:
            SignThisGate(model: .of(checks, loc: loc), onRecheck: { checks.recheck() },
                         onRecoveryMode: onRecoveryMode) {
                model.choose(.web)
            }
            VelaButton(title: loc.t("common.cancel"), kind: .secondary) { model.choose(nil) }
                .accessibilityIdentifier("signthis.card.cancel")
            SignThisQuietLine(text: loc.t(SignThisSigner.useComputerKey), id: "signthis.card.useComputer") {
                model.choose(.camera)
            }
        case .waiting:
            if let reopen = model.reopen {
                VelaButton(title: loc.t("componentsUi.signing.signthis.ceremonyOpen"), kind: .secondary, action: reopen)
                    .accessibilityIdentifier("signthis.card.reopen")
            }
            VelaButton(title: loc.t("common.cancel"), kind: .secondary) { model.cancel() }
                .accessibilityIdentifier("signthis.card.cancel")
            SignThisQuietLine(text: loc.t(SignThisSigner.useComputerKey), id: "signthis.card.useComputer") {
                model.use(.camera)
            }
        case .codeTooLarge:
            VelaButton(title: loc.t("componentsUi.signing.signthis.useWebOnce"), kind: .primary) {
                model.choose(.web)
            }
            .accessibilityIdentifier("signthis.card.useWebOnce")
            VelaButton(title: loc.t("common.cancel"), kind: .secondary) { model.choose(nil) }
                .accessibilityIdentifier("signthis.card.cancel")
        case .showCode, .film, .paste:
            // Drawn by their own screens (SignThisByHand.swift).
            EmptyView()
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

    /// `channel` is the account's (`web` | `extension`). An account set to
    /// the extension shows its request as a code (spec 110, "A phone and the
    /// extension"): no page is opened, so its button, "Show the code", does
    /// not wait for the page's check.
    @MainActor
    static func of(_ checks: SignThisChecks, loc: Loc, channel: String? = nil) -> SignThisGateModel {
        if channel == "extension" {
            return SignThisGateModel(
                opens: true, checking: false,
                open: loc.t(SignThisSigner.showCodeKey),
                checkingText: loc.t("componentsUi.signing.signthis.checking"),
                failed: nil,
                retry: loc.t("componentsUi.signing.signthis.retry"),
                reminder: nil,
                modeTitle: loc.t("componentsUi.signing.signthis.modeTitle")
            )
        }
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
nonisolated enum SignThisDebug {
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
        // A harness reads what happened from the app's Documents.
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
            let file = dir.appendingPathComponent("signthis-log.txt")
            let entry = Data((line + "\n").utf8)
            if let handle = try? FileHandle(forWritingTo: file) {
                handle.seekToEndOfFile()
                handle.write(entry)
                try? handle.close()
            } else {
                try? entry.write(to: file)
            }
        }
        #endif
    }
}
