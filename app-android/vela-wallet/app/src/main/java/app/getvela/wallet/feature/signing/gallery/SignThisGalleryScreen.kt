package app.getvela.wallet.feature.signing.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaSizing
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.i18n.LocalVelaStrings
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.flows.FlowBase
import app.getvela.wallet.feature.flows.FlowFixtures
import app.getvela.wallet.feature.flows.FlowState
import app.getvela.wallet.feature.flows.SendConfirmBody
import app.getvela.wallet.feature.signing.SigningFixtures
import app.getvela.wallet.feature.signing.SigningLive
import app.getvela.wallet.feature.signing.SigningScreenState
import app.getvela.wallet.feature.signing.SigningSheetContent
import app.getvela.wallet.feature.signing.signthis.RecoveryModeMark
import app.getvela.wallet.feature.signing.signthis.RecoveryModeScreen
import app.getvela.wallet.feature.signing.signthis.SignThisCard
import app.getvela.wallet.feature.signing.signthis.SignThisChecks
import app.getvela.wallet.feature.signing.signthis.SignThisEnd
import app.getvela.wallet.feature.signing.signthis.SignThisGateModel
import app.getvela.wallet.feature.signing.signthis.SignThisSigner
import app.getvela.wallet.feature.signing.signthis.ByHandActions
import app.getvela.wallet.feature.signing.signthis.FilmBoard
import app.getvela.wallet.feature.signing.signthis.SignThisCodeScreen
import app.getvela.wallet.feature.signing.signthis.SignThisFilmScreen
import app.getvela.wallet.feature.signing.signthis.SignThisPasteCard
import uniffi.vela_core_uniffi.LumenReading
import uniffi.vela_core_uniffi.LumenSender
import uniffi.vela_core_uniffi.LumenSpeed
import uniffi.vela_core_uniffi.SignThisReminder
import uniffi.vela_core_uniffi.SignerIntegrityLine
import uniffi.vela_core_uniffi.SignerIntegrityState

/**
 * DEBUG ONLY. Spec 110's boards on Android: every screen this step added or
 * changed, drawn by the same composables the live app mounts, offline, for a
 * reviewer's screenshot. Reached by the debug-build extras:
 *
 * ```
 * adb shell am start -n app.getvela.wallet/.MainActivity \
 *   --es vela.startDestination signthis-gallery --es vela.signthisBoard short-sheet-site-message
 * ```
 */
@Composable
fun SignThisGalleryScreen(board: String?) {
    val strings = LocalVelaStrings.current
    val colors = VelaTheme.colors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.bgRaised)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Box(modifier = Modifier.weight(1f).padding(top = VelaSpacing.lg)) {
            Board(board ?: BOARDS.first(), strings)
        }
    }
}

/** Every board, by the name its screenshot carries. */
val BOARDS = listOf(
    "short-sheet-site-transaction", "short-sheet-site-message", "short-sheet-held-by-warning",
    "short-sheet-page-checking", "page-check-failed-not-accepted", "page-check-timed-out",
    "failure-with-recovery-reminder", "too-large-for-address", "waiting-for-signthis",
    "full-sheet-in-recovery", "signthis-is-back-sheet", "short-sheet-send",
    "ceremony-create-card", "ceremony-signin-card", "ceremony-waiting", "ceremony-check-failed-reminder",
    "code-too-large", "short-sheet-show-code", "short-sheet-send-show-code",
    "phone-code", "phone-film", "phone-film-reading", "phone-film-not-answer", "phone-film-other-request",
    "phone-film-camera-refused", "phone-paste", "phone-paste-copied", "phone-paste-not-answer",
    "recovery-confirm-screen-off", "recovery-refused-rpid", "recovery-on-screen",
    "standing-mark", "standing-mark-signthis-back",
    // Spec 110 step 7: Elume.
    "elume-sheet-offer", "elume-sheet-offer-failed", "elume-sheet-armed", "elume-sheet-signing-in",
    "elume-wait-reading", "elume-wait-shown", "elume-wait-more", "elume-wait-watch", "elume-wait-nothing",
    "elume-wait-no-plan", "elume-wait-signed-out", "elume-wait-read-only",
    "elume-send-offer", "elume-send-wait-shown", "elume-code-shown",
    "elume-settings-row", "elume-settings-disconnected",
) + app.getvela.wallet.feature.multisig.AIRKEYS_BOARDS

private fun line(state: SignerIntegrityState, opens: Boolean, key: String = "") =
    SignerIntegrityLine(state = state, version = "", checkedAtMs = null, key = key, opens = opens)

private fun gate(
    strings: VelaStrings,
    line: SignerIntegrityLine?,
    checking: Boolean = false,
    ended: Boolean = true,
    reminder: Boolean = false,
): SignThisGateModel = SignThisGateModel.of(
    SignThisChecks.State(
        last = line?.let { SignThisChecks.Checked(observed = null, ended = ended, atMs = System.currentTimeMillis(), line = it) },
        checking = checking,
        reminder = SignThisReminder(due = reminder, signthisAnswers = false),
    ),
    strings,
)

@Composable
private fun Board(name: String, strings: VelaStrings) {
    val passed = gate(strings, line(SignerIntegrityState.MATCHES, opens = true))
    val sheet = { state: SigningScreenState -> SigningFixtures.build(state, strings) }
    when (name) {
        "short-sheet-site-transaction" -> Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), passed, strings))
        "short-sheet-site-message" -> Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS19), passed, strings))
        // The core's friction on a danger (R22): the button is held (hold to
        // confirm, danger style), as on the full sheet.
        "short-sheet-held-by-warning" -> Sheet(
            SigningLive.shortSheetBoard(sheet(SigningScreenState.CS5).copy(confirmDanger = true, confirmHoldMs = 1500), passed, strings),
        )
        "short-sheet-page-checking" -> Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), gate(strings, null, checking = true), strings))
        "page-check-failed-not-accepted" ->
            Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), gate(strings, line(SignerIntegrityState.MISMATCH, false)), strings))
        "page-check-timed-out" ->
            Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), gate(strings, line(SignerIntegrityState.COULD_NOT_CHECK, false), ended = false), strings))
        "failure-with-recovery-reminder" ->
            Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), gate(strings, line(SignerIntegrityState.COULD_NOT_CHECK, false), reminder = true), strings))
        "too-large-for-address" -> Sheet(
            SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), passed, strings)
                .copy(trustedSignerNotice = strings.t(SignThisEnd.TooLarge.key)),
        )
        "waiting-for-signthis" -> {
            val ctx = SigningLive.Context(
                strings = strings, chainName = "", chainDot = androidx.compose.ui.graphics.Color.Unspecified,
                nativeSymbol = "", walletName = "", walletAddress = "", signthis = true, trustedSignerWaiting = true,
            )
            Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), passed, strings).copy(trustedSignerWait = SigningLive.signthisWait(ctx, true)))
        }
        "full-sheet-in-recovery" -> Sheet(SigningLive.recoveryBoard(sheet(SigningScreenState.CS1), back = false, strings))
        "signthis-is-back-sheet" -> Sheet(SigningLive.recoveryBoard(sheet(SigningScreenState.CS1), back = true, strings))
        "short-sheet-send" -> {
            val model = (FlowFixtures.build(FlowState.SD3, strings).base as? FlowBase.SendConfirm)?.model
            if (model != null) {
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = VelaSizing.screenPaddingX)) {
                    SendConfirmBody(model = model, signthis = passed)
                }
            }
        }
        "ceremony-create-card" -> Card(SignThisSigner.Card(SignThisSigner.Card.Stage.Ready, "componentsUi.signing.signthis.ceremonyCreate"), passed, strings)
        "ceremony-signin-card" -> Card(SignThisSigner.Card(SignThisSigner.Card.Stage.Ready, "componentsUi.signing.signthis.ceremonySignIn"), passed, strings)
        "ceremony-waiting" -> Card(SignThisSigner.Card(SignThisSigner.Card.Stage.Waiting, "componentsUi.signing.signthis.ceremonyCreate"), passed, strings)
        "ceremony-check-failed-reminder" -> Card(
            SignThisSigner.Card(SignThisSigner.Card.Stage.Ready, "componentsUi.signing.signthis.ceremonySignIn"),
            gate(strings, line(SignerIntegrityState.COULD_NOT_CHECK, false), reminder = true),
            strings,
        )
        "code-too-large" -> Card(SignThisSigner.Card(SignThisSigner.Card.Stage.CodeTooLarge, SignThisEnd.CodeTooLarge.key), passed, strings)
        // Spec 110, "A phone and the extension": an account set to the extension.
        "short-sheet-show-code" -> Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS19), extension(strings), strings))
        "short-sheet-send-show-code" -> {
            val model = (FlowFixtures.build(FlowState.SD3, strings).base as? FlowBase.SendConfirm)?.model
            if (model != null) {
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = VelaSizing.screenPaddingX)) {
                    SendConfirmBody(model = model, signthis = extension(strings))
                }
            }
        }
        "phone-code" -> SignThisCodeScreen(remember { byHand(SignThisSigner.Card.Stage.ShowCode) }, strings, NO_ACTIONS)
        "phone-film" -> SignThisFilmScreen(remember { byHand(SignThisSigner.Card.Stage.Film) }, strings, NO_ACTIONS, FilmBoard())
        "phone-film-reading" -> SignThisFilmScreen(
            remember { byHand(SignThisSigner.Card.Stage.Film) }, strings, NO_ACTIONS,
            FilmBoard(reading = LumenReading(located = true, corners = emptyList(), received = 9u, needed = 22u, refused = false, tip = null, file = null)),
        )
        "phone-film-not-answer" -> SignThisFilmScreen(remember { byHand(SignThisSigner.Card.Stage.Film, said = SignThisSigner.NOT_THE_ANSWER) }, strings, NO_ACTIONS, FilmBoard())
        "phone-film-other-request" -> SignThisFilmScreen(remember { byHand(SignThisSigner.Card.Stage.Film, said = SignThisSigner.OTHER_REQUEST) }, strings, NO_ACTIONS, FilmBoard())
        "phone-film-camera-refused" -> SignThisFilmScreen(remember { byHand(SignThisSigner.Card.Stage.Film) }, strings, NO_ACTIONS, FilmBoard(refused = true))
        "phone-paste" -> Bottom { SignThisPasteCard(remember { byHand(SignThisSigner.Card.Stage.Paste) }, strings, NO_ACTIONS) }
        "phone-paste-copied" -> Bottom { SignThisPasteCard(remember { byHand(SignThisSigner.Card.Stage.Paste) }.copy(copied = true), strings, NO_ACTIONS) }
        "phone-paste-not-answer" -> Bottom {
            SignThisPasteCard(remember { byHand(SignThisSigner.Card.Stage.Paste, said = "componentsUi.signing.signthis.pasteNotAnswer") }.copy(copied = true), strings, NO_ACTIONS)
        }
        "recovery-confirm-screen-off" -> Bottom { RecoveryModeScreen(strings, rpId = null, onClose = {}) }
        "recovery-refused-rpid" -> Bottom {
            RecoveryModeScreen(strings, rpId = null, onClose = {}, typed = "https://example.org/x", refusal = app.getvela.wallet.feature.settings.RecoveryMode.INVALID)
        }
        "recovery-on-screen" -> Bottom { RecoveryModeScreen(strings, rpId = "getvela.app", onClose = {}) }
        "standing-mark" -> Column { RecoveryModeMark(strings, "getvela.app", back = false, topInset = false, onOpen = {}) }
        "standing-mark-signthis-back" -> Column { RecoveryModeMark(strings, "getvela.app", back = true, topInset = false, onOpen = {}) }
        // Spec 110 I4: an AirKeys owner, by Lumen Code.
        else -> if (name.startsWith("airkeys-")) app.getvela.wallet.feature.multisig.AirKeysBoard(name, strings) else if (name.startsWith("elume-")) ElumeBoard(name, strings, passed) else Sheet(SigningLive.shortSheetBoard(sheet(SigningScreenState.CS1), passed, strings))
    }
}

// ---------------------------------------------------------------------------
// Spec 110 step 7: Elume's boards
// ---------------------------------------------------------------------------

/** Elume's words as it writes them: in English, or in Chinese for a Chinese page (Elume writes in these two). */
private fun elumeSample(strings: VelaStrings, warnings: Int = 0): app.getvela.wallet.feature.elume.ElumeOutcome.Shown {
    val zh = strings.language.startsWith("zh")
    return app.getvela.wallet.feature.elume.ElumeOutcome.Shown(
        plain = app.getvela.wallet.feature.elume.ElumeLine(
            if (zh) "你在给 app.example 签一条登录消息，不会转出任何资产。" else "You are signing a sign-in message for app.example. Nothing leaves your account.",
            "inference",
        ),
        lines = listOf(
            app.getvela.wallet.feature.elume.ElumeLine(
                if (zh) "签名者是你的账户 0x72b2…75e2。" else "The signer is your account 0x72b2…75e2.",
                "fact",
            ),
            app.getvela.wallet.feature.elume.ElumeLine(
                if (zh) "这条消息 10 分钟后失效。" else "The message expires in 10 minutes.",
                "claim",
            ),
        ),
        warnings = warnings,
        handoff = "https://elume.dev/inspect#r=…",
    )
}

private fun elumeStatus(strings: VelaStrings, outcome: app.getvela.wallet.feature.elume.ElumeOutcome?, waiting: Boolean = false, signingIn: Boolean = false) =
    app.getvela.wallet.feature.elume.ElumeBlocks.view(
        app.getvela.wallet.feature.elume.ElumeBlocks.Input(
            surface = app.getvela.wallet.feature.elume.ElumeBlocks.Surface.Status,
            signedIn = true, signingIn = signingIn, waiting = waiting, outcome = outcome,
        ),
        strings,
    )

private fun elumeForm(strings: VelaStrings, signedIn: Boolean = false, signingIn: Boolean = false, failed: Boolean = false, just: Boolean = false) =
    app.getvela.wallet.feature.elume.ElumeBlocks.view(
        app.getvela.wallet.feature.elume.ElumeBlocks.Input(
            surface = app.getvela.wallet.feature.elume.ElumeBlocks.Surface.Form,
            signedIn = signedIn, signingIn = signingIn, failed = failed, justSignedIn = just,
        ),
        strings,
    )

@Composable
private fun ElumeBoard(name: String, strings: VelaStrings, passed: SignThisGateModel) {
    val sheet = { state: SigningScreenState -> SigningFixtures.build(state, strings) }
    val short = SigningLive.shortSheetBoard(sheet(SigningScreenState.CS19), passed, strings)
    val waitCtx = SigningLive.Context(
        strings = strings, chainName = "", chainDot = androidx.compose.ui.graphics.Color.Unspecified,
        nativeSymbol = "", walletName = "", walletAddress = "", signthis = true, trustedSignerWaiting = true,
    )
    val wait: @Composable (app.getvela.wallet.feature.elume.ElumeBlockView?) -> Unit = { elume ->
        Sheet(short.copy(trustedSignerWait = SigningLive.signthisWait(waitCtx, true)?.copy(elume = elume)))
    }
    val sendModel = (FlowFixtures.build(FlowState.SD3, strings).base as? FlowBase.SendConfirm)?.model
    when (name) {
        "elume-sheet-offer" -> Sheet(short.copy(elume = elumeForm(strings)))
        "elume-sheet-offer-failed" -> Sheet(short.copy(elume = elumeForm(strings, failed = true)))
        "elume-sheet-armed" -> Sheet(short.copy(elume = elumeForm(strings, signedIn = true, just = true)))
        "elume-sheet-signing-in" -> wait(elumeStatus(strings, null, signingIn = true))
        "elume-wait-reading" -> wait(elumeStatus(strings, null, waiting = true))
        "elume-wait-shown" -> wait(elumeStatus(strings, elumeSample(strings)))
        "elume-wait-more" -> androidx.compose.runtime.CompositionLocalProvider(app.getvela.wallet.feature.elume.LocalElumeMoreOpen provides true) {
            wait(elumeStatus(strings, elumeSample(strings)))
        }
        "elume-wait-watch" -> wait(elumeStatus(strings, elumeSample(strings, warnings = 1)))
        "elume-wait-nothing" -> wait(elumeStatus(strings, app.getvela.wallet.feature.elume.ElumeOutcome.Nothing("https://elume.dev/inspect#r=…")))
        "elume-wait-no-plan" -> wait(elumeStatus(strings, app.getvela.wallet.feature.elume.ElumeOutcome.Payment("no_plan", "https://elume.dev/inspect#r=…")))
        "elume-wait-signed-out" -> wait(elumeStatus(strings, app.getvela.wallet.feature.elume.ElumeOutcome.SignIn("client_unknown", "https://elume.dev/inspect#r=…")))
        "elume-wait-read-only" -> wait(elumeStatus(strings, app.getvela.wallet.feature.elume.ElumeOutcome.SignedOut("https://elume.dev/inspect#r=…")))
        "elume-send-offer" -> if (sendModel != null) {
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = VelaSizing.screenPaddingX)) {
                SendConfirmBody(model = sendModel, signthis = passed, elume = elumeForm(strings))
            }
        }
        "elume-send-wait-shown" -> Bottom {
            SignThisCard(
                SignThisSigner.Card(SignThisSigner.Card.Stage.Waiting, SignThisSigner.WAITING, forSignature = true),
                passed, strings, onAnswer = {}, onReopen = {}, elume = elumeStatus(strings, elumeSample(strings)),
            )
        }
        "elume-code-shown" -> SignThisCodeScreen(
            remember { byHand(SignThisSigner.Card.Stage.ShowCode) }, strings, NO_ACTIONS, elume = elumeStatus(strings, elumeSample(strings)),
        )
        "elume-settings-row", "elume-settings-disconnected" -> {
            val on = name == "elume-settings-row"
            val t = { leaf: String -> strings.t(app.getvela.wallet.feature.elume.ElumeBlocks.key(leaf)) }
            Column(Modifier.fillMaxSize().padding(horizontal = VelaSizing.screenPaddingX)) {
                app.getvela.wallet.feature.elume.ElumeSettingsRow(
                    app.getvela.wallet.feature.elume.ElumeRowModel(
                        title = t("settingsTitle"),
                        summary = app.getvela.wallet.feature.elume.ElumeBlocks.summary(
                            signedIn = on, disconnected = !on,
                            account = app.getvela.wallet.feature.elume.ElumeAccountView(plan = "pro", pointsLeft = 299, billing = "sandbox"),
                            s = strings,
                        ),
                        manage = t("settingsManage").takeIf { on },
                        disconnect = t("settingsDisconnect").takeIf { on },
                    ),
                    onManage = {}, onDisconnect = {},
                )
            }
        }
        else -> Sheet(short)
    }
}

/** The gate of an account set to the extension: "Show the code", no page to check. */
private fun extension(strings: VelaStrings): SignThisGateModel = SignThisGateModel.of(SignThisChecks.State(), strings, "extension")

/** A sample request as a phone shows it: a site's message, its JSON as the core writes one. */
private val SAMPLE_REQUEST: ByteArray = (
    """{"v":1,"id":"0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60","method":"get","rpId":"getvela.app","challenge":{"op":"eip712",""" +
        """"domain":{"chainId":1,"verifyingContract":"0xd6d9f0252714a4b2b76c148c9b7a46ff1d5504df"},"note":"Hello from the gallery"}}"""
    ).toByteArray()

private fun byHand(stage: SignThisSigner.Card.Stage, said: String? = null) = SignThisSigner.Card(
    stage = stage,
    line = SignThisSigner.CODE_TITLE,
    code = if (stage == SignThisSigner.Card.Stage.Paste) null else LumenSender("signthis-request.json", SAMPLE_REQUEST, LumenSpeed.SLOW, 7u),
    text = "-----BEGIN SIGNTHIS REQUEST-----\newogICJ2IjogMSwKICAiaWQiOiAiMHg1YzFm…\n-----END SIGNTHIS REQUEST-----",
    said = said,
)

private val NO_ACTIONS = ByHandActions(
    onCancel = {}, onScanAnswer = {}, onShowCodeAgain = {}, onUse = {}, onFilmed = { _, _ -> }, onCopied = {}, onPasted = {},
    requestPermission = { false },
)

@Composable
private fun Sheet(model: app.getvela.wallet.feature.signing.SigningScreenModel) {
    SigningSheetContent(model = model, onConfirm = {}, onClose = {}, onRetry = {})
}

@Composable
private fun Card(card: SignThisSigner.Card, gate: SignThisGateModel, strings: VelaStrings) {
    Bottom { SignThisCard(card, gate, strings, onAnswer = {}, onReopen = {}) }
}

/** A sheet's content as it sits at the bottom of the screen. */
@Composable
private fun Bottom(content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Bottom) {
        Column(Modifier.fillMaxWidth().background(VelaTheme.colors.bgRaised).padding(top = VelaSpacing.xl3)) {
            content()
        }
        Spacer(Modifier.height(VelaSpacing.md))
    }
}
