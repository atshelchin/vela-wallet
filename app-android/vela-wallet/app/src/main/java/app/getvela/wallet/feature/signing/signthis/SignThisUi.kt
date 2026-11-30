package app.getvela.wallet.feature.signing.signthis

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.getvela.wallet.core.designsystem.components.VelaDangerButton
import app.getvela.wallet.core.designsystem.components.VelaIcons
import app.getvela.wallet.core.designsystem.components.VelaModalSheet
import app.getvela.wallet.core.designsystem.components.VelaPrimaryButton
import app.getvela.wallet.core.designsystem.components.VelaSecondaryButton
import app.getvela.wallet.core.designsystem.components.VelaValueButton
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaFontWeight
import app.getvela.wallet.core.designsystem.tokens.VelaMonoFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaSizing
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.designsystem.tokens.VelaTextSize
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.settings.RecoveryMode
import app.getvela.wallet.feature.settings.components.VelaUrlField
import app.getvela.wallet.feature.settings.SettingsTone
import kotlinx.coroutines.launch

/*
 * Spec 110's screens on Android — each one point, few words: the failure that
 * stands in the SignThis button's place, a ceremony's short sheet and its
 * wait, a request too large for a code, and Recovery mode's one screen, its
 * standing mark and the first screen's quiet link (D14, D15, B15). The code,
 * the camera and paste are SignThisByHand.kt's.
 */

/**
 * What the page's check found, in place of SignThis's one button, with "Try
 * again"; and, when the core says SignThis has really failed (D14), the line
 * and the way to the setting. Shared by the signing sheet, the send confirm
 * and a ceremony's card.
 */
@Composable
fun SignThisGateFailed(
    model: SignThisGateModel,
    modifier: Modifier = Modifier,
    onRetry: () -> Unit = { SignThisChecks.recheck() },
    onRecoveryMode: () -> Unit = { RecoveryMode.open() },
) {
    val colors = VelaTheme.colors
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(VelaSpacing.lg)) {
        Text(
            text = model.failed.orEmpty(),
            color = colors.fgBase,
            fontFamily = VelaFontFamily,
            fontSize = VelaTextSize.base,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().testTag("signthis.checkFailed"),
        )
        VelaSecondaryButton(model.retry, onRetry, Modifier.fillMaxWidth().testTag("signthis.retry"))
        model.reminder?.let { reminder ->
            Text(
                text = reminder,
                color = colors.fgMuted,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.sm,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().testTag("signthis.reminder"),
            )
            VelaSecondaryButton(model.modeTitle, onRecoveryMode, Modifier.fillMaxWidth().testTag("signthis.reminder.open"))
        }
    }
}

/**
 * The one card SignThis puts up on its own: a ceremony's short sheet (its
 * line and "Continue in SignThis", the check in the button's place while it
 * has not passed), the wait while the page has the request — each with a
 * quiet "Use a computer instead" — and a request too large to show as a code,
 * with "Use the web page this time".
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SignThisCardSheet(
    card: SignThisSigner.Card,
    gate: SignThisGateModel,
    strings: VelaStrings,
    onAnswer: (Boolean) -> Unit,
    onReopen: () -> Unit,
    onUse: (SignThisWay) -> Unit = {},
    /** Spec 110 I2: what Elume says of a signature's request on its wait (the send's). */
    elume: app.getvela.wallet.feature.elume.ElumeBlockView? = null,
) {
    VelaModalSheet(
        onDismissRequest = { onAnswer(false) },
        containerColor = VelaTheme.colors.bgRaised,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        dismissible = false,
    ) {
        SignThisCard(card, gate, strings, onAnswer, onReopen, onUse = onUse, elume = elume)
    }
}

@Composable
fun SignThisCard(
    card: SignThisSigner.Card,
    gate: SignThisGateModel,
    strings: VelaStrings,
    onAnswer: (Boolean) -> Unit,
    onReopen: () -> Unit,
    modifier: Modifier = Modifier,
    onUse: (SignThisWay) -> Unit = {},
    elume: app.getvela.wallet.feature.elume.ElumeBlockView? = null,
) {
    val colors = VelaTheme.colors
    val waiting = card.stage == SignThisSigner.Card.Stage.Waiting
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = VelaSizing.screenPaddingX)
            .padding(bottom = VelaSpacing.xl3),
        verticalArrangement = Arrangement.spacedBy(VelaSpacing.xl),
    ) {
        Text("SignThis", color = colors.fgMuted, fontFamily = VelaFontFamily, fontSize = VelaTextSize.sm)
        Text(
            text = strings.t(if (waiting) SignThisSigner.WAITING else card.line),
            color = colors.fgBase,
            fontFamily = VelaFontFamily,
            fontWeight = VelaFontWeight.semibold,
            fontSize = VelaTextSize.xl,
            modifier = Modifier.testTag("signthis.card.title"),
        )
        if (waiting) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(VelaSpacing.lg)) {
                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = colors.fgMuted)
                Text(
                    strings.t("componentsUi.signing.signthis.waitingHint"),
                    color = colors.fgMuted,
                    fontFamily = VelaFontFamily,
                    fontSize = VelaTextSize.base,
                )
            }
        }
        when (card.stage) {
            SignThisSigner.Card.Stage.Ready -> {
                if (gate.failed != null) {
                    SignThisGateFailed(gate)
                } else {
                    VelaValueButton(
                        text = gate.open,
                        onClick = { onAnswer(true) },
                        enabled = gate.opens,
                        loading = gate.checking,
                        modifier = Modifier.fillMaxWidth().testTag("signthis.continue"),
                    )
                    if (gate.checking) Note(gate.checkingText)
                }
                VelaSecondaryButton(strings.t("common.cancel"), { onAnswer(false) }, Modifier.fillMaxWidth().testTag("signthis.card.cancel"))
                QuietLine(strings.t(USE_COMPUTER), "signthis.card.useComputer") { onUse(SignThisWay.Camera) }
            }
            SignThisSigner.Card.Stage.Waiting -> {
                // Spec 110 I2: read here on coming back from SignThis's tab; it holds nothing.
                elume?.let { app.getvela.wallet.feature.elume.ElumeBlock(it, Modifier.testTag("elume.status")) }
                VelaSecondaryButton(strings.t("componentsUi.signing.signthis.ceremonyOpen"), onReopen, Modifier.fillMaxWidth().testTag("signthis.card.reopen"))
                VelaSecondaryButton(strings.t("common.cancel"), { onAnswer(false) }, Modifier.fillMaxWidth().testTag("signthis.card.cancel"))
                QuietLine(strings.t(USE_COMPUTER), "signthis.card.useComputer") { onUse(SignThisWay.Camera) }
            }
            SignThisSigner.Card.Stage.CodeTooLarge -> {
                VelaPrimaryButton(
                    strings.t("componentsUi.signing.signthis.useWebOnce"),
                    { onAnswer(true) },
                    Modifier.fillMaxWidth().testTag("signthis.card.useWebOnce"),
                )
                VelaSecondaryButton(strings.t("common.cancel"), { onAnswer(false) }, Modifier.fillMaxWidth().testTag("signthis.card.cancel"))
            }
            // drawn by their own screens (SignThisByHand.kt)
            SignThisSigner.Card.Stage.ShowCode, SignThisSigner.Card.Stage.Film, SignThisSigner.Card.Stage.Paste -> Unit
        }
    }
}

/**
 * A way out offered last, as one quiet line under a card's buttons (spec 110:
 * "Use a computer instead", "Use the web page this time", "Copy and paste
 * instead"). Never a button beside the one that signs.
 */
@Composable
fun QuietLine(text: String, tag: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Text(
        text = text,
        color = VelaTheme.colors.fgMuted,
        fontFamily = VelaFontFamily,
        fontSize = VelaTextSize.sm,
        textAlign = TextAlign.Center,
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(vertical = VelaSpacing.sm)
            .testTag(tag),
    )
}

/** "Use a computer instead": the request, by hand, as a code for SignThis on a computer. */
const val USE_COMPUTER = "componentsUi.signing.signthis.useComputer"

@Composable
private fun Note(text: String) {
    Text(
        text = text,
        color = VelaTheme.colors.fgMuted,
        fontFamily = VelaFontFamily,
        fontSize = VelaTextSize.sm,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth(),
    )
}

// ---------------------------------------------------------------------------
// Recovery mode (D14, D15)
// ---------------------------------------------------------------------------

/**
 * Recovery mode's one screen, over whatever is up — Settings, the first
 * screen (B15), a failure's reminder. Off: what it means, the rpId (default
 * `getvela.app`, the core says whether a typed one is a domain), "Turn on" —
 * the one screen that asks once. On: that it is on and for which rpId, and
 * "Turn off".
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RecoveryModeSheet(strings: VelaStrings, rpId: String?, onClose: () -> Unit) {
    VelaModalSheet(
        onDismissRequest = onClose,
        containerColor = VelaTheme.colors.bgRaised,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
    ) {
        RecoveryModeScreen(strings, rpId, onClose)
    }
}

@Composable
fun RecoveryModeScreen(
    strings: VelaStrings,
    rpId: String?,
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
    /** A board's: the field's text and a refusal to start with. */
    typed: String = uniffi.vela_core_uniffi.recoveryRpIdDefault(),
    refusal: String? = null,
) {
    val colors = VelaTheme.colors
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf(typed) }
    var said by remember { mutableStateOf(refusal) }
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = VelaSizing.screenPaddingX)
            .padding(bottom = VelaSpacing.xl3),
        verticalArrangement = Arrangement.spacedBy(VelaSpacing.xl),
    ) {
        Text(
            text = strings.t(if (rpId != null) "componentsUi.signing.signthis.modeOnTitle" else "componentsUi.signing.signthis.modeConfirmTitle"),
            color = colors.fgBase,
            fontFamily = VelaFontFamily,
            fontWeight = VelaFontWeight.semibold,
            fontSize = VelaTextSize.xl,
            modifier = Modifier.testTag("recoveryMode.title"),
        )
        if (rpId != null) {
            Column(verticalArrangement = Arrangement.spacedBy(VelaSpacing.sm)) {
                Text(strings.t("componentsUi.signing.signthis.modeRpLabel"), color = colors.fgMuted, fontFamily = VelaFontFamily, fontSize = VelaTextSize.sm)
                Text(rpId, color = colors.fgBase, fontFamily = VelaMonoFontFamily, fontSize = VelaTextSize.lg, modifier = Modifier.testTag("recoveryMode.rpIdOn"))
            }
            VelaPrimaryButton(
                strings.t("componentsUi.signing.signthis.modeTurnOff"),
                { scope.launch { RecoveryMode.turnOff(); onClose() } },
                Modifier.fillMaxWidth().testTag("recoveryMode.turnOff"),
            )
        } else {
            Text(
                strings.t("componentsUi.signing.signthis.modeConfirmBody"),
                color = colors.fgMuted,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.base,
            )
            VelaUrlField(
                label = strings.t("componentsUi.signing.signthis.modeRpLabel"),
                value = text,
                hint = said?.let(strings::t),
                tone = if (said != null) SettingsTone.Error else null,
                onValueChange = { text = it; said = null },
                modifier = Modifier.testTag("recoveryMode.rpId"),
            )
            VelaDangerButton(
                strings.t("componentsUi.signing.signthis.modeTurnOn"),
                {
                    scope.launch {
                        val refused = RecoveryMode.turnOn(text)
                        if (refused != null) said = refused else onClose()
                    }
                },
                Modifier.fillMaxWidth().testTag("recoveryMode.turnOn"),
            )
        }
        VelaSecondaryButton(strings.t("componentsUi.signing.signthis.modeCancel"), onClose, Modifier.fillMaxWidth().testTag("recoveryMode.cancel"))
    }
}

/**
 * While Recovery mode is on, a line at the top of the wallet says so — and,
 * once an accepted SignThis answers again, that SignThis is back and the mode
 * can be turned off. Tapping it opens the setting.
 */
@Composable
fun RecoveryModeMark(
    strings: VelaStrings,
    rpId: String?,
    back: Boolean,
    /** The first bar at the top takes the status bar's inset. */
    topInset: Boolean = true,
    onOpen: () -> Unit = { RecoveryMode.open() },
) {
    rpId ?: return
    val colors = VelaTheme.colors
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .background(if (back) colors.successSoft else colors.warningSoft)
            .then(if (topInset) Modifier.statusBarsPadding() else Modifier)
            .clickable(onClick = onOpen)
            .padding(horizontal = VelaSpacing.xl, vertical = VelaSpacing.md)
            .testTag(if (back) "recoveryMode.back" else "recoveryMode.mark"),
    ) {
        Icon(
            imageVector = VelaIcons.ShieldCheck,
            contentDescription = null,
            tint = if (back) colors.successBase else colors.warningBase,
            modifier = Modifier.size(16.dp),
        )
        Spacer(Modifier.width(VelaSpacing.md))
        Text(
            text = if (back) {
                strings.t("componentsUi.signing.signthis.modeBack")
            } else {
                strings.t("componentsUi.signing.signthis.modeMark", mapOf("rpId" to rpId))
            },
            color = colors.fgBase,
            fontFamily = VelaFontFamily,
            fontSize = VelaTextSize.sm,
        )
    }
}

/** The first screen's quiet link to the same setting (B15): finding an account is allowed in recovery. */
@Composable
fun RecoveryModeLink(strings: VelaStrings, on: Boolean, onOpen: () -> Unit = { RecoveryMode.open() }) {
    val colors = VelaTheme.colors
    val title = strings.t("componentsUi.signing.signthis.modeTitle")
    Text(
        text = if (on) "$title · ${strings.t("componentsUi.signing.signthis.modeOn")}" else title,
        color = if (on) colors.warningBase else colors.fgMuted,
        fontFamily = VelaFontFamily,
        fontSize = VelaTextSize.sm,
        textAlign = TextAlign.Center,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onOpen)
            .padding(vertical = VelaSpacing.md)
            .testTag("welcome.recoveryMode"),
    )
}
