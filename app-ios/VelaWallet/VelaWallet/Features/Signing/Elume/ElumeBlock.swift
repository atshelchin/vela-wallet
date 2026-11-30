//
//  ElumeBlock.swift
//  VelaWallet
//
//  Spec 110 I2: the explained block — what it draws, from where it stands
//  (pure, `ElumeBlockModel.of`), and its views. Elume's words are drawn as
//  Elume's (a quoted block under "Elume says", each line with Elume's own
//  grade), never as the wallet's. It decides nothing and holds nothing: no
//  button waits for it, and what Elume says to watch is a line of its own.
//
//  **Folded so the short sheet stays short (B34).** Before the press, at
//  most one quiet line: the offer to sign in ("Explain with Elume", with the
//  one-line notice of what Elume will see), or, once, that Elume will explain
//  the request when SignThis opens. Elume's words: its plain paragraph open,
//  its other lines (at most three) behind one closed "More from Elume", then
//  "Read it on Elume".
//
//  **Where iOS draws the words.** The in-app browser covers the app while
//  SignThis is open, so the web wallet's place for them — the waiting status
//  beside SignThis's window — is not one a person sees here. The words are
//  drawn where the person is when they look:
//
//  - the sheet they come back to — the waiting status, and the form again
//    when SignThis closed without a signature (they read the words, and press
//    again);
//  - the result — the signing sheet's ending and the send's receipt, which
//    stay up while Elume is still reading or has words (the person closes
//    them; nothing waits for them);
//  - the code's screen, for an account that signs on a computer: one line
//    under the code (its room kept from the first frame, so the code never
//    changes size), which opens the block in a sheet of its own.
//

import SwiftUI
import VelaCore

/// The words of the block and of an account's Elume row
/// (`componentsUi.signing.elume.*`).
struct ElumeWords: Equatable {
    var explain, privacy, signingIn, signInFailed, armed, waiting, says, more, read: String
    var nothing, noPlan, noPoints, signedOut, watch: String
    var gradeFact, gradeSimulation, gradeInference, gradeClaim, gradeInconclusive: String
    var settingsTitle, settingsOn, settingsPlan, settingsNoPlan, settingsPoints: String
    var settingsManage, settingsDisconnect, settingsDisconnected: String

    @MainActor
    static func of(_ loc: Loc) -> ElumeWords {
        func w(_ leaf: String) -> String { loc.t("componentsUi.signing.elume.\(leaf)") }
        return ElumeWords(
            explain: w("explain"), privacy: w("privacy"), signingIn: w("signingIn"),
            signInFailed: w("signInFailed"), armed: w("armed"), waiting: w("waiting"), says: w("says"),
            more: w("more"), read: w("read"), nothing: w("nothing"), noPlan: w("noPlan"),
            noPoints: w("noPoints"), signedOut: w("signedOut"), watch: w("watch"),
            gradeFact: w("gradeFact"), gradeSimulation: w("gradeSimulation"),
            gradeInference: w("gradeInference"), gradeClaim: w("gradeClaim"),
            gradeInconclusive: w("gradeInconclusive"), settingsTitle: w("settingsTitle"),
            settingsOn: w("settingsOn"), settingsPlan: w("settingsPlan"), settingsNoPlan: w("settingsNoPlan"),
            settingsPoints: w("settingsPoints"), settingsManage: w("settingsManage"),
            settingsDisconnect: w("settingsDisconnect"), settingsDisconnected: w("settingsDisconnected")
        )
    }

    func grade(_ grade: ElumeGrade) -> String {
        switch grade {
        case .fact: gradeFact
        case .simulation: gradeSimulation
        case .inference: gradeInference
        case .claim: gradeClaim
        case .inconclusive: gradeInconclusive
        }
    }
}

/// One of Elume's lines as drawn: its words and its grade's label.
struct ElumeViewLine: Equatable {
    let text: String
    let grade: ElumeGrade
    let gradeLabel: String
}

/// What the block draws.
enum ElumeBlockModel: Equatable {
    /// Before the press, signed out: the one offer, and what Elume will see.
    /// Its press signs `account` in.
    case offer(action: String, note: String, busy: Bool, failed: String?, account: String)
    /// Before the press, just signed in: one quiet line.
    case note(String)
    /// Asked, not answered.
    case waiting(String)
    /// Elume's words, Elume's grades.
    case shown(says: String, plain: ElumeViewLine?, lines: [ElumeViewLine], more: String,
               warning: String?, caution: Bool, readLabel: String, readUrl: String)
    /// No words: a line, and the free link out.
    case link(text: String?, readLabel: String, readUrl: String)

    /// Where the block stands.
    enum Surface: Equatable {
        /// The sheet's form, before the press (and again after SignThis
        /// closed without a signature).
        case form
        /// The sheet's waiting status: SignThis has the request.
        case status
        /// A result (the sheet's ending, the send's receipt) or the code's
        /// screen: Elume's answer for a signed-in account, never the
        /// signed-out link (the form offered to sign in already).
        case result
    }

    struct Input: Equatable {
        var surface: Surface
        var account: String
        var signedIn: Bool
        var signingIn: Bool
        var failed: Bool
        var justSignedIn: Bool
        var waiting: Bool
        var outcome: ElumeOutcome?
    }

    /// The block, or nothing.
    static func of(_ input: Input, _ w: ElumeWords) -> ElumeBlockModel? {
        if input.surface == .form {
            if input.signingIn {
                return .offer(action: w.signingIn, note: w.privacy, busy: true, failed: nil, account: input.account)
            }
            if !input.signedIn {
                return .offer(action: w.explain, note: w.privacy, busy: false,
                              failed: input.failed ? w.signInFailed : nil, account: input.account)
            }
            // iOS: SignThis closed without a signature and the person is
            // back on the form — Elume's answer for the request just shown is
            // drawn here, where they see it.
            if input.waiting || input.outcome.map({ drawn($0) }) == true {
                return answer(input, w, surface: .status)
            }
            return input.justSignedIn ? .note(w.armed) : nil
        }
        return answer(input, w, surface: input.surface)
    }

    /// An outcome the form draws once the person is back on it.
    private static func drawn(_ outcome: ElumeOutcome) -> Bool {
        switch outcome {
        case .shown, .nothing, .payment, .signIn: true
        case .mismatch, .quiet, .signedOut: false
        }
    }

    private static func answer(_ input: Input, _ w: ElumeWords, surface: Surface) -> ElumeBlockModel? {
        if input.waiting { return .waiting(w.waiting) }
        guard let outcome = input.outcome else { return nil }
        switch outcome {
        case .shown(let plain, let lines, let warnings, let handoff):
            let line = { (l: ElumeLine) in ElumeViewLine(text: l.text, grade: l.grade, gradeLabel: w.grade(l.grade)) }
            let risk = elumeExplainedRisk(coreRisk: "normal", warnings: UInt32(max(0, warnings)))
            return .shown(says: w.says, plain: plain.map(line), lines: lines.map(line), more: w.more,
                          warning: warnings > 0 ? w.watch : nil,
                          caution: risk == "caution" || risk == "danger",
                          readLabel: w.read, readUrl: handoff)
        case .nothing(let handoff):
            return .link(text: w.nothing, readLabel: w.read, readUrl: handoff)
        case .payment(let reason, let handoff):
            return .link(text: reason == "no_points" ? w.noPoints : w.noPlan, readLabel: w.read, readUrl: handoff)
        case .signIn(let handoff):
            return .link(text: w.signedOut, readLabel: w.read, readUrl: handoff)
        case .signedOut(let handoff):
            return surface == .result ? nil : .link(text: nil, readLabel: w.read, readUrl: handoff)
        case .mismatch, .quiet:
            // A fingerprint that does not match, and every quiet ending: nothing.
            return nil
        }
    }

    /// The block for the account and request on screen, from the live state.
    @MainActor
    static func live(surface: Surface, account: String, requestId: String?, loc: Loc,
                     link: ElumeLink? = nil, explain: ElumeExplain? = nil) -> ElumeBlockModel? {
        guard !account.isEmpty else { return nil }
        let link = link ?? .shared
        let explain = explain ?? .shared
        _ = link.version
        let same = { (a: String?) in a?.caseInsensitiveCompare(account) == .orderedSame }
        let state = explain.state(for: requestId)
        return of(Input(surface: surface, account: account, signedIn: link.signedIn(account),
                        signingIn: same(link.signingIn), failed: same(link.failedFor),
                        justSignedIn: same(link.justSignedIn), waiting: state.waiting, outcome: state.outcome),
                  ElumeWords.of(loc))
    }
}

// MARK: - The block

struct ElumeBlockView: View {
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL
    let model: ElumeBlockModel
    /// The offer's press: sign in, in this press. Default: the app's link.
    var onExplain: ((String) -> Void)?

    @State private var moreOpen = false
    /// A gallery board's: "More from Elume" drawn open.
    @Environment(\.elumeMoreOpen) private var startsOpen

    var body: some View {
        content
            .onAppear { if startsOpen { moreOpen = true } }
    }

    @ViewBuilder
    private var content: some View {
        switch model {
        case .offer(let action, let note, let busy, let failed, let account):
            VStack(spacing: Tokens.Space.s4) {
                Button {
                    VelaHaptic.press.play()
                    if let onExplain { onExplain(account) } else { ElumeLink.shared.signInInPress(account) }
                } label: {
                    Text(verbatim: action)
                        .typeRole(Typography.actionLabel)
                        .foregroundStyle(busy ? theme.fgMuted : theme.fgBase)
                        .underline(!busy)
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, Tokens.Space.s4)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(busy)
                .accessibilityIdentifier("elume.explain")
                quiet(note, id: "elume.privacy")
                if let failed {
                    Text(verbatim: failed)
                        .typeRole(Typography.rowSub)
                        .foregroundStyle(theme.fgBase)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity)
                        .accessibilityIdentifier("elume.failed")
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("elume.offer")
        case .note(let text):
            quiet(text, id: "elume.note")
        case .waiting(let text):
            quiet(text, id: "elume.waiting")
        case .shown(let says, let plain, let lines, let more, let warning, let caution, let readLabel, let readUrl):
            HStack(spacing: Tokens.Space.s0) {
                // Elume's words, quoted: never drawn as the wallet's.
                RoundedRectangle(cornerRadius: Tokens.Radius.full)
                    .fill(caution ? theme.warningBase : theme.borderStrong)
                    .frame(width: Tokens.BorderWidth.emphasis * 2)
                VStack(alignment: .leading, spacing: Tokens.Space.s8) {
                    Text(verbatim: says)
                        .typeRole(Typography.label)
                        .foregroundStyle(theme.fgMuted)
                    if let warning {
                        Text(verbatim: warning)
                            .typeRole(Typography.rowSub)
                            .foregroundStyle(theme.fgBase)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.horizontal, Tokens.Space.s8)
                            .padding(.vertical, Tokens.Space.s4)
                            .background(theme.warningSoft, in: RoundedRectangle(cornerRadius: Tokens.Radius.r4))
                            .accessibilityIdentifier("elume.watch")
                    }
                    if let plain {
                        graded(plain, id: "elume.plain")
                    }
                    if !lines.isEmpty {
                        if plain != nil {
                            Button {
                                withAnimation(.easeOut(duration: Self.foldSeconds)) { moreOpen.toggle() }
                            } label: {
                                HStack(spacing: Tokens.Space.s4) {
                                    Text(verbatim: more)
                                        .typeRole(Typography.rowSub)
                                        .foregroundStyle(theme.fgMuted)
                                    LucideIcon(.chevronDown, size: LucideIconSize.smallChevron)
                                        .foregroundStyle(theme.fgMuted)
                                        .rotationEffect(.degrees(moreOpen ? 180 : 0))
                                }
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .accessibilityIdentifier("elume.more")
                            if moreOpen {
                                ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
                                    graded(line, id: "elume.line")
                                }
                            }
                        } else {
                            ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
                                graded(line, id: "elume.line")
                            }
                        }
                    }
                    read(readLabel, readUrl)
                }
                .padding(.horizontal, Tokens.Space.s12)
                .padding(.vertical, Tokens.Space.s12)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(theme.bgSunken, in: RoundedRectangle(cornerRadius: Tokens.Radius.r12))
            .clipShape(RoundedRectangle(cornerRadius: Tokens.Radius.r12))
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("elume.block")
        case .link(let text, let readLabel, let readUrl):
            VStack(spacing: Tokens.Space.s4) {
                if let text { quiet(text, id: "elume.linkText") }
                read(readLabel, readUrl)
                    .frame(maxWidth: .infinity)
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("elume.link")
        }
    }

    static let foldSeconds = 0.2

    private func quiet(_ text: String, id: String) -> some View {
        Text(verbatim: text)
            .typeRole(Typography.rowSub)
            .foregroundStyle(theme.fgMuted)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity)
            .accessibilityIdentifier(id)
    }

    private func graded(_ line: ElumeViewLine, id: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Tokens.Space.s8) {
            Text(verbatim: line.text)
                .typeRole(Typography.body)
                .foregroundStyle(theme.fgBase)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(verbatim: line.gradeLabel)
                .typeRole(Typography.caption)
                .foregroundStyle(theme.fgMuted)
                .lineLimit(1)
                .fixedSize()
                .padding(.horizontal, Tokens.Space.s8)
                .padding(.vertical, Tokens.Space.s2)
                .overlay(Capsule().stroke(theme.borderBase, lineWidth: Tokens.BorderWidth.hairline))
                .accessibilityIdentifier("elume.grade")
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier(id)
    }

    private func read(_ label: String, _ url: String) -> some View {
        Button {
            if let target = URL(string: url) { openURL(target) }
        } label: {
            Text(verbatim: label)
                .typeRole(Typography.rowSub)
                .foregroundStyle(theme.fgBase)
                .underline()
                .padding(.vertical, Tokens.Space.s4)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(.isLink)
        .accessibilityIdentifier("elume.read")
    }
}

private struct ElumeMoreOpenKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    /// A gallery board's: the block's "More from Elume" starts open.
    var elumeMoreOpen: Bool {
        get { self[ElumeMoreOpenKey.self] }
        set { self[ElumeMoreOpenKey.self] = newValue }
    }
}

// MARK: - The code's screen

/// Under the code (an account that signs on a computer): one line of
/// Elume's — reading, or "Elume says" and the start of its words, which
/// opens the whole block in a sheet. Its room (two lines) is there from the
/// code's first frame whenever the account is signed in to Elume, so the
/// code never changes size while a computer films it.
struct ElumeCodeLine: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    var explain: ElumeExplain = .shared
    var link: ElumeLink = .shared
    @State private var open = false

    /// The block, as a result: never the signed-out link.
    private var block: ElumeBlockModel? {
        guard link.signingIn == nil, explain.active else { return nil }
        let state = explain.state(for: explain.requestId)
        return ElumeBlockModel.of(
            .init(surface: .result, account: "", signedIn: true, signingIn: false, failed: false,
                  justSignedIn: false, waiting: state.waiting, outcome: state.outcome),
            ElumeWords.of(loc)
        )
    }

    /// Whether the line's room is kept: Elume was asked about this request.
    private var kept: Bool {
        guard link.signingIn == nil, explain.active else { return false }
        if case .signedOut? = explain.outcome { return false }
        return true
    }

    var body: some View {
        if kept {
            ZStack {
                // Two lines' room, always.
                Text(verbatim: "\n")
                    .typeRole(Typography.rowSub)
                    .hidden()
                    .accessibilityHidden(true)
                content
            }
            .frame(maxWidth: .infinity)
            .sheet(isPresented: $open) {
                ScrollView {
                    if let block { ElumeBlockView(model: block).padding(Tokens.Layout.screenPaddingX) }
                }
                .presentationDetents([.medium, .large])
                .presentationDragIndicator(.visible)
                .background(theme.bgRaised.ignoresSafeArea())
            }
        }
    }

    @ViewBuilder
    private var content: some View {
        switch block {
        case .shown(let says, let plain, let lines, _, _, _, _, _)?:
            Button { open = true } label: {
                Text(verbatim: [says, plain?.text ?? lines.first?.text].compactMap { $0 }.joined(separator: " · "))
                    .typeRole(Typography.rowSub)
                    .foregroundStyle(theme.fgBase)
                    .underline()
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("elume.code.open")
        case .link(let text, let readLabel, let readUrl)?:
            Button {
                if let url = URL(string: readUrl) { UIApplication.shared.open(url) }
            } label: {
                Text(verbatim: [text, readLabel].compactMap { $0 }.joined(separator: " "))
                    .typeRole(Typography.rowSub)
                    .foregroundStyle(theme.fgMuted)
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("elume.code.read")
        case .waiting(let text)?:
            Text(verbatim: text)
                .typeRole(Typography.rowSub)
                .foregroundStyle(theme.fgMuted)
                .lineLimit(2)
                .frame(maxWidth: .infinity)
                .accessibilityIdentifier("elume.code.waiting")
        default:
            Color.clear
        }
    }
}

// MARK: - Settings

/// Spec 110 B39: the account's Elume row in Settings — only once it is signed
/// in: the plan and points Elume reports (read from `/api/v1/account`, at
/// most once a minute), "Manage on Elume" (plans are bought there, through
/// sub3's checkout), and Disconnect: the credential is forgotten here first,
/// then Elume is asked to remove it. Signing in is not offered here.
struct ElumeSettingsRow: View {
    @Environment(\.theme) private var theme
    @Environment(\.openURL) private var openURL
    let address: String
    let loc: Loc
    var link: ElumeLink = .shared

    @State private var account: ElumeAccountView?
    @State private var disconnected = false
    @State private var busy = false

    private var signedIn: Bool {
        _ = link.version
        return link.signedIn(address)
    }

    var body: some View {
        let w = ElumeWords.of(loc)
        if signedIn || disconnected {
            VStack(spacing: Tokens.Space.s0) {
                HStack(spacing: Tokens.Space.s12) {
                    VStack(alignment: .leading, spacing: Tokens.Space.s2) {
                        Text(verbatim: w.settingsTitle)
                            .typeRole(Typography.fieldLabel)
                            .fontWeight(.semibold)
                            .foregroundStyle(theme.fgBase)
                        Text(verbatim: Self.summary(signedIn: signedIn, disconnected: disconnected,
                                                    account: account, w))
                            .typeRole(Typography.flowCaption)
                            .foregroundStyle(theme.fgSubtle)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityIdentifier("settings.elume.summary")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    if signedIn {
                        VelaButton(title: w.settingsDisconnect, kind: .secondary, enabled: !busy, loading: busy) {
                            disconnect()
                        }
                        .fixedSize()
                        .accessibilityIdentifier("settings.elume.disconnect")
                    }
                }
                .padding(.vertical, Tokens.Space.s12)
                if signedIn, let url = link.accountUrl {
                    Button { openURL(url) } label: {
                        Text(verbatim: w.settingsManage)
                            .typeRole(Typography.rowSub)
                            .foregroundStyle(theme.fgBase)
                            .underline()
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(.isLink)
                    .accessibilityIdentifier("settings.elume.manage")
                    .padding(.bottom, Tokens.Space.s12)
                }
                SettingsDivider()
            }
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("settings.elume")
            .task(id: "\(address)#\(signedIn)") {
                guard signedIn else { account = nil; return }
                disconnected = false
                account = await link.account(address)
            }
        }
    }

    /// The row's one line: signed in, its plan and points, or disconnected.
    static func summary(signedIn: Bool, disconnected: Bool, account: ElumeAccountView?, _ w: ElumeWords) -> String {
        if !signedIn { return disconnected ? w.settingsDisconnected : w.settingsOn }
        guard let account else { return w.settingsOn }
        let plan = account.plan.map { w.settingsPlan.replacingOccurrences(of: "{{plan}}", with: $0) }
            ?? w.settingsNoPlan
        guard let points = account.pointsLeft else { return plan }
        return "\(plan) · \(w.settingsPoints.replacingOccurrences(of: "{{points}}", with: String(points)))"
    }

    private func disconnect() {
        busy = true
        VelaHaptic.press.play()
        Task {
            await link.disconnect(address)
            busy = false
            disconnected = true
        }
    }
}
