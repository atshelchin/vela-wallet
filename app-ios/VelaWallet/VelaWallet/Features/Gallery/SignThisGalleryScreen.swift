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
//  - `card`, `card-waiting`, `card-failed` — a ceremony's card (creating a
//    passkey, with "Use a computer instead"), waiting, its check failed;
//  - spec 110, "A phone and the extension": `show-code` (the short sheet of
//    an account set to the extension), `code`, `film`, `film-start`,
//    `film-dropped`, `film-refused`, `paste`, `paste-said`, `code-too-large`
//    and `settings-switch` (Security's switch, off and on);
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
        case "card", "card-waiting", "card-failed", "code-too-large":
            SignThisCard(loc: loc, model: cardModel, checks: cardChecks, onRecoveryMode: {})
        case "code":
            SignThisCodeScreen(loc: loc, model: handModel(.showCode), actions: SignThisByHandActions())
        case "film", "film-start", "film-dropped", "film-refused":
            SignThisFilmScreen(loc: loc, model: handModel(.film), camera: nil, actions: SignThisByHandActions(),
                               board: filmBoard)
        case "paste", "paste-said":
            SignThisPasteCard(loc: loc, model: handModel(.paste), actions: SignThisByHandActions())
        case "settings-switch":
            VStack(alignment: .leading, spacing: Tokens.Space.s16) {
                SettingsSwitchRow(title: loc.t("componentsUi.signing.signthis.phoneExtensionSwitch"),
                                  detail: loc.t("componentsUi.signing.signthis.extensionSwitchOff"), isOn: false)
                SettingsSwitchRow(title: loc.t("componentsUi.signing.signthis.phoneExtensionSwitch"),
                                  detail: loc.t("componentsUi.signing.signthis.phoneExtensionOn"), isOn: true)
                Spacer()
            }
            .padding(Tokens.Layout.screenPaddingX)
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
        case let board where board.hasPrefix("elume-"):
            elumeBoard
        default:
            SigningSheet(model: sheetModel)
        }
    }

    // MARK: - Elume (spec 110 I2, I3)

    /// The block's words in the board's language: Elume writes in English
    /// and Simplified Chinese. Sample text, nothing Elume said.
    private var elumeSample: (plain: String, lines: [String]) {
        if loc.resolvedLanguage.hasPrefix("zh") {
            return ("这笔交易从你的账户向 0xab…abab 转出 25 USDC，网络费用由你的账户支付。",
                    ["接收地址此前没有和这个账户往来过。", "模拟显示余额变化与请求一致。"])
        }
        return ("This sends 25 USDC from your account to 0xab…abab; your account pays the network fee.",
                ["The recipient has not received from this account before.",
                 "The simulation shows the balance change the request describes."])
    }

    private var elumeOutcome: ElumeOutcome? {
        let sample = elumeSample
        let handoff = "https://elume.dev/inspect#r=board"
        switch state {
        case "elume-shown", "elume-shown-more", "elume-ending", "elume-send-receipt", "elume-code", "elume-code-sheet":
            return .shown(plain: ElumeLine(text: sample.plain, grade: .simulation),
                          lines: [ElumeLine(text: sample.lines[0], grade: .fact),
                                  ElumeLine(text: sample.lines[1], grade: .inference)],
                          warnings: 0, handoff: handoff)
        case "elume-watch":
            return .shown(plain: ElumeLine(text: sample.plain, grade: .simulation),
                          lines: [ElumeLine(text: sample.lines[0], grade: .claim)], warnings: 1, handoff: handoff)
        case "elume-payment": return .payment(reason: "no_plan", handoff: handoff)
        case "elume-no-points": return .payment(reason: "no_points", handoff: handoff)
        case "elume-signed-out": return .signIn(handoff: handoff)
        case "elume-nothing": return .nothing(handoff: handoff)
        default: return nil
        }
    }

    private func elumeModel(_ surface: ElumeBlockModel.Surface) -> ElumeBlockModel? {
        let signedIn = !["elume-offer", "elume-signing-in", "elume-failed", "elume-send"].contains(state)
        return ElumeBlockModel.of(
            .init(surface: surface, account: "0xboard", signedIn: signedIn,
                  signingIn: state == "elume-signing-in", failed: state == "elume-failed",
                  justSignedIn: state == "elume-armed",
                  waiting: state == "elume-waiting" || state == "elume-code-waiting", outcome: elumeOutcome),
            ElumeWords.of(loc)
        )
    }

    /// A link of the board's own: one credential, live for ninety days, and an
    /// Elume that answers the plan — the row is drawn by its production view.
    private static let boardLink: ElumeLink = {
        let link = ElumeLink(vault: MemoryTokenVault(), shelf: VelaStore(defaults: UserDefaults(suiteName: "vela.elume.board") ?? .standard))
        let now = UInt64(Date().timeIntervalSince1970 * 1000)
        let credential = CoreJSON.string([
            "site": elumeDefaultSite(), "address": "0x00000000000000000000000000000000000000b0",
            "client_id": "cl_board", "client_token": "elume_ct_board", "installation": "board-installation-0000",
            "expires_at_ms": now + 90 * 24 * 3600 * 1000,
        ])
        link.adoptForBoard(credential)
        link.transport = { _ in
            (200, CoreJSON.string([
                "address": "0x00000000000000000000000000000000000000b0",
                "membership": ["active": true, "tier": "pro", "level": 1, "end": 1_797_757_045],
                "points": ["left": 299, "plan": ["left": 299, "used": 1, "quota": 300, "ends": 1_797_757_045],
                           "pack": 0, "frozen": 0],
                "purchase": NSNull(), "billing": "sandbox", "pending": false,
            ]))
        }
        return link
    }()

    @ViewBuilder
    private var elumeBoard: some View {
        switch state {
        case "elume-send":
            FlowHost(model: elumeSendModel, sendCtaDisabled: false)
        case "elume-send-receipt":
            FlowHost(model: elumeReceiptModel)
        case "elume-code", "elume-code-waiting", "elume-code-open":
            SignThisCodeScreen(loc: loc, model: elumeCodeModel, actions: SignThisByHandActions())
                .onAppear {
                    ElumeExplain.shared.setForBoard(requestId: "board", waiting: state == "elume-code-waiting",
                                                    outcome: elumeOutcome)
                }
        case "elume-settings":
            VStack(alignment: .leading, spacing: Tokens.Space.s16) {
                ElumeSettingsRow(address: "0x00000000000000000000000000000000000000b0", loc: loc, link: Self.boardLink)
                Spacer()
            }
            .padding(Tokens.Layout.screenPaddingX)
        case "elume-code-sheet":
            SignThisCodeScreen(loc: loc, model: elumeCodeModel, actions: SignThisByHandActions())
                .sheet(isPresented: .constant(true)) {
                    ScrollView {
                        if let block = elumeModel(.result) {
                            ElumeBlockView(model: block).padding(Tokens.Layout.screenPaddingX)
                        }
                    }
                    .presentationDetents([.medium, .large])
                    .presentationDragIndicator(.visible)
                }
        case "elume-ending":
            SigningSheet(model: elumeEndingModel, elume: elumeModel(.result))
        default:
            SigningSheet(model: elumeSheetModel, elume: elumeModel(state == "elume-waiting" ? .status : .form))
                .environment(\.elumeMoreOpen, state == "elume-shown-more")
        }
    }

    private var elumeSheetModel: SigningModel {
        var model = sheetModel
        if state == "elume-waiting" {
            model = SigningModel(
                id: model.id, dapp: model.dapp, network: model.network,
                blocks: [.sentence(text: loc.t("componentsUi.signing.signthis.waiting"), tone: .caution)] + model.blocks,
                tech: model.tech, techOpen: false, fee: model.fee, signer: model.signer,
                confirm: (action: model.confirm?.action ?? "", enabled: false), panelTitle: model.panelTitle
            )
            model.closeLabel = loc.t("onboarding.common.close")
            model.signthis = true
            model.signthisGate = gate
            model.confirmAsButton = true
            model.confirmButtonLabel = gate.open
            model.signthisAlternative = loc.t(SignThisSigner.useComputerKey)
        }
        return model
    }

    private var elumeEndingModel: SigningModel {
        var model = sheetModel
        if case .sendReceipt(let receipt) = WalletFlowFixtures.build(.sd4c, loc: loc).base {
            model.receipt = receipt
        }
        return model
    }

    private var elumeSendModel: FlowScreenModel {
        var model = WalletFlowFixtures.build(.sd3, loc: loc)
        if case .sendConfirm(var confirm) = model.base {
            confirm.signthisGate = gate
            confirm.cta = loc.t("componentsUi.signing.signthis.open")
            confirm.elume = elumeModel(.form)
            model.base = .sendConfirm(confirm)
        }
        return model
    }

    private var elumeReceiptModel: FlowScreenModel {
        var model = WalletFlowFixtures.build(.sd4c, loc: loc)
        if case .sendReceipt(var receipt) = model.base {
            receipt.elume = elumeModel(.result)
            model.base = .sendReceipt(receipt)
        }
        return model
    }

    private var elumeCodeModel: SignThisCardModel {
        let model = handModel(.showCode)
        model.forSignature = true
        return model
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
        case "code-too-large":
            return SignThisCardModel(stage: .codeTooLarge, line: SignThisEnd.codeTooLarge.key)
        default:
            return SignThisCardModel(stage: .ready, line: "componentsUi.signing.signthis.ceremonyCreate")
        }
    }

    // MARK: - By hand (spec 110, "A phone and the extension")

    /// A real request, as the core builds it for a passkey created by hand,
    /// shown as the code a phone shows.
    private static let boardCode: LumenSender? = {
        let operation = CoreJSON.string([
            "type": "register_passkey", "name": "Gallery", "method": "platform", "exclude_credential_ids": [String](),
        ])
        guard var kept = try? signthisCeremonyRequest(
            operationJson: operation, walletName: "Gallery", registry: "", deployment: nil, memberChallenge: nil,
            nowMs: 1_800_000_000_000, nonce: Data(count: 8), id: Data(repeating: 7, count: 16)
        ) else { return nil }
        kept.channel = SignThisSigner.byHand
        if case .show(let sender) = signthisCameraSender(kept: kept, seed: 7) { return sender }
        return nil
    }()

    private func handModel(_ stage: SignThisCardModel.Stage) -> SignThisCardModel {
        let model = SignThisCardModel(stage: stage, line: SignThisSigner.codeTitleKey)
        model.code = Self.boardCode
        model.text = "-----BEGIN SIGNTHIS REQUEST-----"
        switch state {
        case "film-dropped": model.said = SignThisSigner.otherRequestKey
        case "paste-said":
            model.copied = true
            model.said = SignThisSigner.pasteNotAnswerKey
        default: break
        }
        return model
    }

    private var filmBoard: SignThisFilmBoard {
        switch state {
        case "film": SignThisFilmBoard(progress: .init(received: 41, needed: 96))
        case "film-refused": SignThisFilmBoard(refused: .denied)
        default: SignThisFilmBoard()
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
        let gate = state == "show-code" ? SignThisGateModel.of(SignThisChecks(), loc: loc, channel: "extension") : self.gate
        if state == "too-large" {
            lead.append(.warning(tone: .danger, text: loc.t("componentsUi.signing.signthis.tooLarge")))
        }
        let held = state == "warning"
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
        model.confirmButtonLabel = gate.open
        if state == "waiting" { model.signthisAlternative = loc.t(SignThisSigner.useComputerKey) }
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
