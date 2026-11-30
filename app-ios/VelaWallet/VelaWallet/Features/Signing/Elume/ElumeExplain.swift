//
//  ElumeExplain.swift
//  VelaWallet
//
//  Spec 110 I2 on the phone: what Elume says of the request the wallet hands
//  to SignThis.
//
//  - **What is sent, and when**: only for an account signed in to Elume (the
//    person asked, once, on that account), and only the request the sheet's
//    press hands to SignThis — the moment the core has built it
//    (`handed`, from `SignThisSigner.sign`), so the explanation is of exactly
//    the bytes about to be signed. The core strips what an explanation does
//    not need (the claims, the passkeys' ids, the route hints) and asks
//    `fields: "gist"`, `explain: true` and the person's locale.
//  - **It never holds the signature back**: it is asked beside the hand-off
//    and nothing waits for it.
//  - **What is shown**: only an answer whose `signthis` block is over the
//    challenge the core computed (B5: `elumeExplainAccept` answers
//    `mismatch` otherwise, and nothing is drawn); Elume's words as Elume's,
//    each line with its grade; `sign_in` and `payment_required` as the two
//    offers (the credential is forgotten on `sign_in`); every other answer
//    ends the wait and the block says nothing.
//  - **Signed out**: "Read it on Elume", the hand-off link that runs in the
//    browser, free; nothing is sent.
//

import Foundation
import Observation
import VelaCore

/// Elume's grade of a line, kept on every line.
enum ElumeGrade: String, Decodable, Equatable, Sendable {
    case fact, simulation, inference, claim, inconclusive
}

/// One of Elume's lines: its own words, its grade.
struct ElumeLine: Decodable, Equatable, Sendable {
    let text: String
    let grade: ElumeGrade
}

/// What the block shows of Elume's answer (`elume_link::Explained`), or that
/// the account has no live credential (`signedOut`).
enum ElumeOutcome: Equatable, Sendable {
    case shown(plain: ElumeLine?, lines: [ElumeLine], warnings: Int, handoff: String)
    case nothing(handoff: String)
    case mismatch
    case signIn(handoff: String)
    case payment(reason: String, handoff: String)
    case quiet
    case signedOut(handoff: String)

    /// The core's `Explained`, read; anything unreadable is `quiet`.
    static func of(json: String) -> ElumeOutcome {
        guard case .success(let ok) = ElumeAnswer.read(json),
              let object = try? CoreJSON.object(ok),
              let kind = object["kind"] as? String
        else { return .quiet }
        let handoff = object["handoff"] as? String ?? ""
        func line(_ value: Any?) -> ElumeLine? {
            guard let line = value as? [String: Any], let text = line["text"] as? String,
                  let grade = (line["grade"] as? String).flatMap(ElumeGrade.init(rawValue:))
            else { return nil }
            return ElumeLine(text: text, grade: grade)
        }
        switch kind {
        case "shown":
            let lines = (object["lines"] as? [Any] ?? []).compactMap(line)
            let warnings = (object["warnings"] as? NSNumber)?.intValue ?? 0
            return .shown(plain: line(object["plain"]), lines: lines, warnings: warnings, handoff: handoff)
        case "nothing": return .nothing(handoff: handoff)
        case "mismatch": return .mismatch
        case "sign_in": return .signIn(handoff: handoff)
        case "payment": return .payment(reason: object["reason"] as? String ?? "", handoff: handoff)
        default: return .quiet
        }
    }

    /// Elume's words are on screen (a reason to keep a result up).
    var hasWords: Bool {
        if case .shown = self { return true }
        return false
    }
}

@MainActor
@Observable
final class ElumeExplain {
    static let shared = ElumeExplain()

    /// Longer than any run Elume makes (45 s) and its explanation after it.
    nonisolated static let explainSeconds: TimeInterval = 100

    /// The sheet's request this block is for (a site's request id, or
    /// `send:<review>` for the wallet's own send).
    private(set) var requestId: String?
    /// Asked, and not answered yet.
    private(set) var waiting = false
    private(set) var outcome: ElumeOutcome?
    /// The press that hands the request over, for this account and request.
    @ObservationIgnored private(set) var armed: (account: String, requestId: String)?
    @ObservationIgnored private var running: Task<Void, Never>?
    @ObservationIgnored private var ticket = 0

    @ObservationIgnored var link: ElumeLink = .shared
    /// The person's language (`zh` gets Elume's Chinese). Set by the app.
    @ObservationIgnored var locale: () -> String = { "en" }

    /// A new request on the sheet (or none): the last one's block goes.
    func reset(_ requestId: String?) {
        guard requestId != self.requestId || requestId == nil else { return }
        running?.cancel()
        running = nil
        ticket += 1
        armed = nil
        self.requestId = requestId
        waiting = false
        outcome = nil
        link.justSignedIn = nil
        link.failedFor = nil
    }

    /// The sheet's press is about to hand `requestId`'s signature for
    /// `account` to SignThis: the request the core builds next is the one to
    /// explain.
    func arm(account: String, requestId: String) {
        if self.requestId != requestId { reset(requestId) }
        armed = (account.lowercased(), requestId)
    }

    /// Nothing armed is left to catch a request it was not meant for (the
    /// sign-in's own, a press that built nothing).
    func disarm() { armed = nil }

    /// What the block holds for `requestId`: waiting, or its outcome.
    func state(for requestId: String?) -> (waiting: Bool, outcome: ElumeOutcome?) {
        guard let requestId, requestId == self.requestId else { return (false, nil) }
        return (waiting, outcome)
    }

    /// Something of Elume's is on screen or on its way for `requestId`: the
    /// result the person came back to stays up for it.
    func holds(_ requestId: String?) -> Bool {
        let state = state(for: requestId)
        return state.waiting || (state.outcome?.hasWords ?? false)
    }

    /// Anything to draw now, whichever request (the code's screen, which
    /// belongs to the sheet's request on screen).
    var active: Bool { waiting || outcome != nil }

    /// The core built `request` (its exact bytes) for `account`'s signature
    /// on SignThis. When the sheet's press armed this account, Elume is asked
    /// — beside the hand-off, never before it, never holding it. Returns at
    /// once.
    func handed(account: String, request: String) {
        guard let armed, armed.account == account.lowercased() else { return }
        self.armed = nil
        let requestId = armed.requestId
        let credential = link.credential(account)
        let asked = ElumeAnswer.read(elumeExplainRequest(
            credentialJson: credential ?? "null", request: request, locale: locale(), nowMs: link.clock()
        ))
        let explainingJson: String
        switch asked {
        case .success(let json):
            explainingJson = json
        case .failure(let problem):
            // No live credential: the free hand-off only. A request Elume
            // explains nothing of (or one the core cannot read): nothing.
            outcome = problem.kind == "sign_in"
                ? .signedOut(handoff: elumeHandoffUrl(site: link.site, request: request)) : nil
            return
        }
        guard let explaining = try? CoreJSON.object(explainingJson),
              let http = explaining["request"] as? [String: Any],
              let data = try? JSONSerialization.data(withJSONObject: http),
              let send = try? CoreJSON.decoder.decode(ElumeHttp.self, from: data)
        else { return }
        running?.cancel()
        ticket += 1
        let mine = ticket
        waiting = true
        SignThisDebug.log("elume: asked about the request handed to SignThis")
        let transport = link.transport
        let work = Task { @MainActor in
            let answered: (status: UInt16, body: String)?
            do {
                answered = try await withThrowingTaskGroup(of: (status: UInt16, body: String)?.self) { group in
                    group.addTask { @MainActor in try await transport(send) }
                    group.addTask {
                        try await Task.sleep(nanoseconds: UInt64(Self.explainSeconds * 1_000_000_000))
                        return nil
                    }
                    let first = try await group.next() ?? nil
                    group.cancelAll()
                    return first
                }
            } catch {
                answered = nil
            }
            guard self.ticket == mine, self.requestId == requestId else { return }
            let outcome: ElumeOutcome
            if let answered {
                outcome = ElumeOutcome.of(json: elumeExplainAccept(
                    explainingJson: explainingJson, status: answered.status, body: answered.body
                ))
                if case .signIn = outcome {
                    // The credential is dead (expired, removed, replaced):
                    // forgotten, and the next sheet offers to sign in again.
                    self.link.forget(account)
                } else if outcome != .quiet, let credential {
                    self.link.used(credential)
                }
            } else {
                // Unreachable, cut off, out of time: the wait ends, nothing said.
                outcome = .quiet
            }
            SignThisDebug.log("elume: answered — \(Self.describe(outcome))")
            self.waiting = false
            self.outcome = outcome
            self.running = nil
        }
        running = work
    }

    /// A line for the debug trail, never the words themselves.
    static func describe(_ outcome: ElumeOutcome) -> String {
        switch outcome {
        case .shown(let plain, let lines, let warnings, _):
            "shown (plain \(plain == nil ? "none" : "1"), \(lines.count) lines, \(warnings) to watch)"
        case .nothing: "nothing to add"
        case .mismatch: "mismatch: not shown"
        case .signIn: "sign_in"
        case .payment(let reason, _): "payment_required (\(reason))"
        case .quiet: "quiet"
        case .signedOut: "signed out"
        }
    }

    #if DEBUG
    /// A gallery's board: a block as if Elume had answered.
    func setForBoard(requestId: String?, waiting: Bool, outcome: ElumeOutcome?) {
        running?.cancel()
        self.requestId = requestId
        self.waiting = waiting
        self.outcome = outcome
    }
    #endif
}
