//
//  SignThisGalleryScreen.swift
//  VelaWallet
//
//  Dev-only boards for spec 110 on the phone, reached with
//  `VELA_PAGE=signthis` and `VELA_STATE=<board>`. Every board is drawn by the
//  production views — the signing sheet, the send confirm, the SignThis card,
//  the Recovery mode screen, row, mark and link, the key-place rows — over
//  fixture data. Nothing here is checked, signed or opened.
//
//  - `tx`, `message`, `warning` — the short sheet (B11) for a site's
//    transaction, a site's message, and one a warning holds;
//  - `checking`, `failed`, `reminder`, `slow` — the page's check running, not
//    passed ("not a version this wallet accepts"), unreachable with the
//    reminder (D14), timed out;
//  - `waiting` — SignThis has the request; `too-large` — B12's sentence on
//    the sheet after it;
//  - `send` — the send confirm as the short sheet;
//  - `card`, `card-waiting`, `card-failed`, `extension` — a ceremony's card
//    (creating a passkey), waiting, its check failed, and an account set to
//    the extension (refused, "Use the web page this time");
//  - `recovery`, `back` — the full sheet in Recovery mode, and SignThis back;
//  - `mode-off`, `mode-on`, `mode-refused` — the setting's screen;
//  - `mode-row` — the settings row, off and on;
//  - `mark`, `mark-back` — the standing mark;
//  - `picker` — the key places in Recovery mode ("This device" refused);
//  - `welcome` — the first screen's link, with the mode on.
//

#if DEBUG

import SwiftUI
import VelaCore

struct SignThisGalleryScreen: View {
    let loc: Loc
    let state: String

    /// A store of the board's own: the person's setting is never touched.
    private static let onMode: RecoveryMode = {
        let defaults = UserDefaults(suiteName: "vela.signthis.board.on") ?? .standard
        let mode = RecoveryMode(store: VelaStore(defaults: defaults))
        mode.turnOn("getvela.app")
        return mode
    }()

    private static let offMode: RecoveryMode = {
        let defaults = UserDefaults(suiteName: "vela.signthis.board.off") ?? .standard
        let mode = RecoveryMode(store: VelaStore(defaults: defaults))
        mode.turnOff()
        return mode
    }()

    private static let answers: SignThisChecks = {
        let checks = SignThisChecks()
        checks.setForBoard(nil, reminder: SignThisReminder(due: false, signthisAnswers: true))
        return checks
    }()

    var body: some View {
        switch state {
        case "send":
            FlowHost(model: sendModel, sendCtaDisabled: !gate.opens)
        case "card", "card-waiting", "card-failed", "extension":
            SignThisCard(loc: loc, model: cardModel, checks: cardChecks, onRecoveryMode: {})
        case "mode-off":
            RecoveryModeScreen(loc: loc, mode: Self.offMode, onClose: {})
        case "mode-refused":
            RecoveryModeScreen(loc: loc, mode: Self.offMode, typed: "https://my-domain.example/sign",
                               refusal: "componentsUi.signing.signthis.modeRpInvalid", onClose: {})
        case "mode-on":
            RecoveryModeScreen(loc: loc, mode: Self.onMode, onClose: {})
        case "mode-row":
            VStack(alignment: .leading, spacing: Tokens.Space.s16) {
                RecoveryModeRow(loc: loc, mode: Self.offMode) {}
                RecoveryModeRow(loc: loc, mode: Self.onMode) {}
                Spacer()
            }
            .padding(Tokens.Layout.screenPaddingX)
        case "mark", "mark-back":
            VStack(spacing: 0) {
                RecoveryModeMark(loc: loc, mode: Self.onMode,
                                 checks: state == "mark-back" ? Self.answers : SignThisChecks()) {}
                Spacer()
            }
        case "picker":
            VStack(alignment: .leading, spacing: Tokens.Space.s16) {
                Text(loc.t(I18nKeys.Login.header)).typeRole(Typography.title)
                KeyMethodRows(loc: loc, chooser: .signIn, recovery: Self.onMode) { _ in }
                Spacer()
            }
            .padding(Tokens.Layout.screenPaddingX)
            .padding(.top, Tokens.Space.s32)
        default:
            SigningSheet(model: sheetModel)
        }
    }

    // MARK: - The check

    private static var nowMs: UInt64 { UInt64(Date().timeIntervalSince1970 * 1000) }

    private var gate: SignThisGateModel {
        let checks = SignThisChecks()
        switch state {
        case "checking":
            checks.setForBoard(nil)
            return SignThisGateModel.of(checks, loc: loc).checkingBoard
        case "failed":
            checks.setForBoard(.init(observed: String(repeating: "ab", count: 32), ended: true, atMs: Self.nowMs,
                                     line: signthisWebAdmit(observed: String(repeating: "ab", count: 32), nowMs: Self.nowMs)))
        case "reminder", "card-failed":
            checks.setForBoard(.init(observed: nil, ended: true, atMs: Self.nowMs,
                                     line: signthisWebAdmit(observed: nil, nowMs: Self.nowMs)),
                               reminder: SignThisReminder(due: true, signthisAnswers: false))
        case "slow":
            checks.setForBoard(.init(observed: nil, ended: false, atMs: Self.nowMs,
                                     line: signthisWebAdmit(observed: nil, nowMs: Self.nowMs)))
        default:
            checks.setForBoard(.init(observed: nil, ended: true, atMs: Self.nowMs,
                                     line: SignerIntegrityLine(state: .matches, version: "d405c34", checkedAtMs: Self.nowMs,
                                                               key: "componentsUi.signing.integrity.matches", opens: true)))
        }
        return SignThisGateModel.of(checks, loc: loc)
    }

    private var cardChecks: SignThisChecks {
        let checks = SignThisChecks()
        if state == "card-failed" {
            checks.setForBoard(.init(observed: nil, ended: true, atMs: Self.nowMs,
                                     line: signthisWebAdmit(observed: nil, nowMs: Self.nowMs)),
                               reminder: SignThisReminder(due: true, signthisAnswers: false))
        } else {
            checks.setForBoard(.init(observed: nil, ended: true, atMs: Self.nowMs,
                                     line: SignerIntegrityLine(state: .matches, version: "d405c34", checkedAtMs: Self.nowMs,
                                                               key: "componentsUi.signing.integrity.matches", opens: true)))
        }
        return checks
    }

    private var cardModel: SignThisCardModel {
        switch state {
        case "card-waiting":
            let model = SignThisCardModel(stage: .waiting, line: "componentsUi.signing.signthis.ceremonyCreate")
            model.reopen = {}
            return model
        case "extension":
            return SignThisCardModel(stage: .extensionOnPhone, line: SignThisEnd.extensionOnPhone.key)
        default:
            return SignThisCardModel(stage: .ready, line: "componentsUi.signing.signthis.ceremonyCreate")
        }
    }

    // MARK: - The sheets

    private var fixture: SigningStateId {
        switch state {
        case "message": .cs19
        case "warning": .cs20
        default: .cs1
        }
    }

    private var sheetModel: SigningModel {
        let full = SigningFixtures.build(fixture, loc: loc)
        let recovery = state == "recovery" || state == "back"
        var lead: [SigningBlock] = []
        if recovery {
            lead.append(.warning(tone: .caution, text: loc.t("componentsUi.signing.signthis.recoveryOn")))
            if state == "back" { lead.append(.positive(loc.t("componentsUi.signing.signthis.modeBack"))) }
            var model = SigningModel(
                id: full.id, dapp: full.dapp, network: full.network, blocks: lead + full.blocks,
                tech: full.tech, techOpen: false, fee: full.fee, signer: full.signer,
                confirm: full.confirm, panelTitle: full.panelTitle
            )
            model.closeLabel = loc.t("onboarding.common.close")
            return model
        }
        if state == "waiting" {
            lead.append(.sentence(text: loc.t("componentsUi.signing.signthis.waiting"), tone: .caution))
        }
        if state == "too-large" {
            lead.append(.warning(tone: .danger, text: loc.t("componentsUi.signing.signthis.tooLarge")))
        }
        let held = state == "warning"
        let gate = self.gate
        var model = SigningModel(
            id: full.id, dapp: full.dapp, network: full.network,
            blocks: lead + full.blocks.filter(SigningLive.shortSheetKeeps),
            tech: full.tech, techOpen: false, fee: full.fee, signer: full.signer,
            confirm: (action: full.confirm?.action ?? "", enabled: gate.opens && state != "waiting"),
            panelTitle: full.panelTitle
        )
        model.closeLabel = loc.t("onboarding.common.close")
        model.signthis = true
        model.signthisGate = gate
        model.confirmAsButton = true
        model.confirmButtonLabel = loc.t("componentsUi.signing.signthis.open")
        if held {
            // A warning holds the button (B11): the danger style, held to press.
            model.confirmPress = ConfirmPress(danger: true, holdMs: 1500,
                                              holdHint: loc.t("componentsUi.signing.holdToConfirm"),
                                              confirmAgain: loc.t("componentsUi.signing.confirmAgain"))
        } else if gate.checking {
            model.confirmBlockLine = loc.t("componentsUi.signing.signthis.checking")
        }
        return model
    }

    private var sendModel: FlowScreenModel {
        var model = WalletFlowFixtures.build(.sd3, loc: loc)
        if case .sendConfirm(var confirm) = model.base {
            confirm.signthisGate = gate
            confirm.cta = loc.t("componentsUi.signing.signthis.open")
            model.base = .sendConfirm(confirm)
        }
        return model
    }
}

private extension SignThisGateModel {
    /// A board's "checking": the button busy, the line under it.
    var checkingBoard: SignThisGateModel {
        var model = self
        model.checking = true
        model.opens = false
        model.failed = nil
        return model
    }
}

#endif
