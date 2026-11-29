//
//  RecoveryMode.swift
//  VelaWallet
//
//  Spec 110 D14, D15: Recovery mode — a setting of this installation, off by
//  default, turned on by hand, with one rpId (`getvela.app` unless the person
//  sets another). While it is on, everything the app does with a passkey for
//  that rpId it does itself, through the core's own authenticator (a phone by
//  hybrid, a security key over USB-C), never through the system's passkey
//  API, and never through SignThis.
//
//  What is the core's: what the stored value means (`recoveryMode`: only a
//  domain as the core writes it turns it on), whether a typed rpId is one
//  (`recoveryRpId`), and where each signature goes (`signingRouteNative`,
//  `ceremonyRouteNative`). What is here: the stored value, the screens, and
//  the standing mark. Nothing but the person's own switch writes it: no count,
//  no failure, no request.
//

import Observation
import UIKit
import SwiftUI
import VelaCore

@MainActor
@Observable
final class RecoveryMode {
    static let shared = RecoveryMode()

    @ObservationIgnored private let store: VelaStore
    /// The rpId the mode signs for, or `nil` while it is off.
    private(set) var rpId: String?

    init(store: VelaStore = VelaStore()) {
        self.store = store
        rpId = recoveryMode(stored: store.readString(recoveryModeKey()))
    }

    /// The stored value, as the core's routes read it.
    var stored: String? { store.readString(recoveryModeKey()) }

    var isOn: Bool { rpId != nil }

    /// Turn it on for `typed` — the core says whether it is a domain. `nil`
    /// when stored; else the refusal's corpus key.
    @discardableResult
    func turnOn(_ typed: String) -> String? {
        let read = recoveryRpId(typed: typed)
        guard let rpId = read.rpId else { return "componentsUi.signing.signthis.modeRpInvalid" }
        store.writeString(recoveryModeKey(), rpId)
        self.rpId = recoveryMode(stored: rpId)
        return nil
    }

    func turnOff() {
        store.remove(recoveryModeKey())
        rpId = nil
    }

    /// Re-read what is stored (another screen wrote it).
    func reload() {
        rpId = recoveryMode(stored: store.readString(recoveryModeKey()))
    }
}

// MARK: - The settings row and its screen

/// Settings → Recovery mode: "Off" / "On · getvela.app".
struct RecoveryModeRow: View {
    let loc: Loc
    var mode: RecoveryMode = .shared
    let onOpen: () -> Void

    var body: some View {
        SettingsRow(
            row: SettingsRowModel(
                id: "recovery-mode",
                title: loc.t("componentsUi.signing.signthis.modeTitle"),
                icon: .shieldCheck,
                subtitle: mode.rpId.map { "\(loc.t("componentsUi.signing.signthis.modeOn")) · \($0)" }
                    ?? loc.t("componentsUi.signing.signthis.modeRowBody")
            ),
            divider: false,
            onTap: { _ in onOpen() }
        )
        .accessibilityIdentifier("settings.recoveryMode")
    }
}

/// The setting's own screen: off — what it means, the rpId, "Turn on" (the
/// one screen that asks once); on — that it is on and for which rpId, and
/// "Turn off".
struct RecoveryModeScreen: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    var mode: RecoveryMode = .shared
    /// The rpId the field starts with (a board's; the default otherwise).
    var typed: String = recoveryRpIdDefault()
    /// A refusal to start with (a board's).
    var refusal: String?
    let onClose: () -> Void

    @State private var text: String?
    @State private var said: String?

    var body: some View {
        VStack(alignment: .leading, spacing: Tokens.Space.s16) {
            Text(verbatim: mode.isOn
                 ? loc.t("componentsUi.signing.signthis.modeOnTitle")
                 : loc.t("componentsUi.signing.signthis.modeConfirmTitle"))
                .typeRole(Typography.title)
                .foregroundStyle(theme.fgBase)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("recoveryMode.title")
            if let rpId = mode.rpId {
                VStack(alignment: .leading, spacing: Tokens.Space.s8) {
                    Text(verbatim: loc.t("componentsUi.signing.signthis.modeRpLabel"))
                        .typeRole(Typography.fieldLabel)
                        .foregroundStyle(theme.fgMuted)
                    Text(verbatim: rpId)
                        .font(.body.monospaced())
                        .foregroundStyle(theme.fgBase)
                        .accessibilityIdentifier("recoveryMode.rpIdOn")
                }
                Spacer(minLength: Tokens.Space.s8)
                VelaButton(title: loc.t("componentsUi.signing.signthis.modeTurnOff"), kind: .primary) {
                    mode.turnOff()
                    onClose()
                }
                .accessibilityIdentifier("recoveryMode.turnOff")
            } else {
                Text(verbatim: loc.t("componentsUi.signing.signthis.modeConfirmBody"))
                    .typeRole(Typography.body)
                    .foregroundStyle(theme.fgMuted)
                    .fixedSize(horizontal: false, vertical: true)
                VStack(alignment: .leading, spacing: Tokens.Space.s8) {
                    Text(verbatim: loc.t("componentsUi.signing.signthis.modeRpLabel"))
                        .typeRole(Typography.fieldLabel)
                        .foregroundStyle(theme.fgMuted)
                    TextField("", text: Binding(get: { text ?? typed }, set: { text = $0; said = nil }))
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                        .font(.body.monospaced())
                        .padding(Tokens.Space.s12)
                        .background(theme.bgSunken, in: RoundedRectangle(cornerRadius: 10))
                        .accessibilityIdentifier("recoveryMode.rpId")
                    if let key = said ?? refusal {
                        Text(verbatim: loc.t(key))
                            .typeRole(Typography.rowSub)
                            .foregroundStyle(theme.errorBase)
                            .accessibilityIdentifier("recoveryMode.refused")
                    }
                }
                Spacer(minLength: Tokens.Space.s8)
                VelaButton(title: loc.t("componentsUi.signing.signthis.modeTurnOn"), kind: .danger) {
                    if let refused = mode.turnOn(text ?? typed) {
                        said = refused
                    } else {
                        onClose()
                    }
                }
                .accessibilityIdentifier("recoveryMode.turnOn")
            }
            VelaButton(title: loc.t("componentsUi.signing.signthis.modeCancel"), kind: .secondary, action: onClose)
                .accessibilityIdentifier("recoveryMode.cancel")
        }
        .padding(Tokens.Space.s24)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(theme.bgBase.ignoresSafeArea())
    }
}

// MARK: - The standing mark

/// While Recovery mode is on, a line at the top of the wallet says so — and,
/// once an accepted SignThis answers again, that SignThis is back and the
/// mode can be turned off. Tapping it opens the setting.
struct RecoveryModeMark: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    var mode: RecoveryMode = .shared
    var checks: SignThisChecks = .shared
    let onOpen: () -> Void

    var body: some View {
        if let rpId = mode.rpId {
            Button(action: onOpen) {
                HStack(spacing: Tokens.Space.s8) {
                    Image(systemName: back ? "checkmark.circle" : "exclamationmark.shield")
                        .foregroundStyle(back ? theme.successBase : theme.warningBase)
                    Text(verbatim: back
                         ? loc.t("componentsUi.signing.signthis.modeBack")
                         : loc.t("componentsUi.signing.signthis.modeMark", vars: ["rpId": rpId]))
                        .typeRole(Typography.rowSub)
                        .foregroundStyle(theme.fgBase)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, Tokens.Space.s16)
                .padding(.vertical, Tokens.Space.s8)
                .background(back ? theme.successSoft : theme.warningSoft)
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier(back ? "recoveryMode.back" : "recoveryMode.mark")
        }
    }

    /// An accepted SignThis answered on the last try.
    private var back: Bool { checks.reminder.signthisAnswers }
}

/// The first screen's quiet link to the same setting (B15).
struct RecoveryModeLink: View {
    @Environment(\.theme) private var theme
    let loc: Loc
    var mode: RecoveryMode = .shared
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
            Text(verbatim: mode.isOn
                 ? "\(loc.t("componentsUi.signing.signthis.modeTitle")) · \(loc.t("componentsUi.signing.signthis.modeOn"))"
                 : loc.t("componentsUi.signing.signthis.modeTitle"))
                .typeRole(Typography.rowSub)
                .foregroundStyle(mode.isOn ? theme.warningBase : theme.fgMuted)
                .frame(maxWidth: .infinity)
                .padding(.vertical, Tokens.Space.s8)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("welcome.recoveryMode")
    }
}

// MARK: - The way to the setting from anywhere

/// Puts the setting's screen over whatever is up — Settings, the first
/// screen (B15), a signing sheet's failure line (the reminder), a ceremony's
/// card. One screen, one setting.
@MainActor
enum RecoveryModePresenter {
    static func present(loc: Loc, mode: RecoveryMode = .shared) {
        guard let presenter = SignThisScreen.topmost else { return }
        let scheme: ColorScheme = presenter.traitCollection.userInterfaceStyle == .dark ? .dark : .light
        weak var shown: UIViewController?
        let host = UIHostingController(rootView: RecoveryModeScreen(loc: loc, mode: mode) {
            shown?.presentingViewController?.dismiss(animated: true)
        }.themed(scheme))
        shown = host
        host.modalPresentationStyle = .pageSheet
        host.sheetPresentationController?.detents = [.medium(), .large()]
        presenter.present(host, animated: true)
    }
}
