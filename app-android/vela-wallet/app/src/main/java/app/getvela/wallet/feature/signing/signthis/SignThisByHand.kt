package app.getvela.wallet.feature.signing.signthis

import android.Manifest
import android.content.pm.PackageManager
import android.view.WindowManager
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import app.getvela.wallet.core.designsystem.components.VelaIcons
import app.getvela.wallet.core.designsystem.components.VelaModalSheet
import app.getvela.wallet.core.designsystem.components.VelaPrimaryButton
import app.getvela.wallet.core.designsystem.components.VelaSecondaryButton
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaFontWeight
import app.getvela.wallet.core.designsystem.tokens.VelaRadius
import app.getvela.wallet.core.designsystem.tokens.VelaSizing
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.designsystem.tokens.VelaTextSize
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.core.platform.AppSettings
import app.getvela.wallet.feature.scan.CameraRefusal
import app.getvela.wallet.feature.scan.GrantAction
import app.getvela.wallet.feature.scan.LumenCameraView
import app.getvela.wallet.feature.scan.LumenCodeView
import app.getvela.wallet.feature.scan.ScanCamera
import kotlinx.coroutines.launch
import uniffi.vela_core_uniffi.LumenReading
import uniffi.vela_core_uniffi.LumenTip
import uniffi.vela_core_uniffi.lumenCameraAbilitiesUnknown
import uniffi.vela_core_uniffi.signthisCameraReceiver

/*
 * Spec 110, "A phone and the extension": the request given by hand, each
 * screen one point, few words.
 *
 * - **The code** ([SignThisCodeScreen]): one line, the code over the rest of
 *   the screen (kept on, at full brightness), "Scan the answer", then the
 *   quiet ways out: the web page this time, paste.
 * - **Filming the answer** ([SignThisFilmScreen]): the camera, one line, how
 *   much is read, "Show the code again". The camera runs only while this
 *   screen is up (B28).
 * - **Paste** ([SignThisPasteSheet]): the desktop's card without "Open
 *   SignThis"; the clipboard touched only on the two presses (B26).
 */

/** What a by-hand screen does: the signer's own actions. */
class ByHandActions(
    val onCancel: () -> Unit,
    val onScanAnswer: () -> Unit,
    val onShowCodeAgain: () -> Unit,
    val onUse: (SignThisWay) -> Unit,
    val onFilmed: (String, ByteArray) -> Unit,
    val onCopied: () -> Unit,
    val onPasted: (String?) -> Unit,
    /** The camera permission, asked through the activity's launcher. */
    val requestPermission: suspend () -> Boolean,
) {
    companion object {
        fun of(signer: SignThisSigner, requestPermission: suspend () -> Boolean) = ByHandActions(
            onCancel = signer::cancel,
            onScanAnswer = signer::scanAnswer,
            onShowCodeAgain = signer::showCodeAgain,
            onUse = signer::use,
            onFilmed = signer::filmed,
            onCopied = signer::copied,
            onPasted = signer::pasted,
            requestPermission = requestPermission,
        )
    }
}

/** The card's by-hand stage, over everything: the code and the camera full screen, paste as a sheet. */
@Composable
fun SignThisByHand(
    card: SignThisSigner.Card,
    strings: VelaStrings,
    actions: ByHandActions,
    /** Spec 110 I2: what Elume says of the request on screen, for an account that signs on a computer. */
    elume: app.getvela.wallet.feature.elume.ElumeBlockView? = null,
) {
    when (card.stage) {
        SignThisSigner.Card.Stage.ShowCode, SignThisSigner.Card.Stage.Film -> Dialog(
            onDismissRequest = {
                if (card.stage == SignThisSigner.Card.Stage.Film) actions.onShowCodeAgain() else actions.onCancel()
            },
            properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
        ) {
            if (card.stage == SignThisSigner.Card.Stage.ShowCode) {
                SignThisCodeScreen(card, strings, actions, elume)
            } else {
                SignThisFilmScreen(card, strings, actions)
            }
        }
        SignThisSigner.Card.Stage.Paste -> SignThisPasteSheet(card, strings, actions)
        else -> Unit
    }
}

/**
 * The screen of a by-hand stage: dark, the ✕ and one line at the top. Also
 * the AirKeys screens' (spec 110 I4), under their own [tag].
 */
@Composable
internal fun ByHandFrame(
    title: String,
    closeLabel: String,
    onClose: () -> Unit,
    tag: String = "signthis.hand",
    content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit,
) {
    val colors = VelaTheme.colors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.bgBase)
            .systemBarsPadding()
            .padding(horizontal = VelaSizing.screenPaddingX)
            .padding(bottom = VelaSpacing.lg),
        verticalArrangement = Arrangement.spacedBy(VelaSpacing.lg),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().padding(top = VelaSpacing.md)) {
            Icon(
                imageVector = VelaIcons.Close,
                contentDescription = closeLabel,
                tint = colors.fgBase,
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(VelaRadius.md))
                    .clickable(onClick = onClose)
                    .padding(VelaSpacing.md)
                    .testTag("$tag.close"),
            )
        }
        Text(
            text = title,
            color = colors.fgBase,
            fontFamily = VelaFontFamily,
            fontWeight = VelaFontWeight.semibold,
            fontSize = VelaTextSize.lg,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().testTag("$tag.title"),
        )
        content()
    }
}

/** The code, while it is up: the screen kept on and as bright as it goes (also the AirKeys code's). */
@Composable
internal fun KeepBright() {
    val view = LocalView.current
    DisposableEffect(view) {
        val window = (view.parent as? DialogWindowProvider)?.window
        val before = window?.attributes?.screenBrightness
        window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window?.attributes = window?.attributes?.apply { screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL }
        onDispose {
            window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            if (before != null) window.attributes = window.attributes.apply { screenBrightness = before }
        }
    }
}

@Composable
fun SignThisCodeScreen(
    card: SignThisSigner.Card,
    strings: VelaStrings,
    actions: ByHandActions,
    elume: app.getvela.wallet.feature.elume.ElumeBlockView? = null,
) {
    KeepBright()
    ByHandFrame(strings.t(SignThisSigner.CODE_TITLE), strings.t("common.cancel"), actions.onCancel) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(VelaRadius.lg))
                .semantics { contentDescription = strings.t(SignThisSigner.CODE_TITLE) }
                .testTag("signthis.hand.code"),
        ) {
            card.code?.let { LumenCodeView(it, Modifier.fillMaxSize()) }
        }
        // Spec 110 I2: the phone is beside the computer SignThis runs on — what
        // Elume says of this request, under the code, in a room of its own so
        // the code keeps the room it is filmed in. It holds nothing.
        elume?.let { app.getvela.wallet.feature.elume.ElumeBlock(it, Modifier.testTag("elume.status"), maxHeight = 148.dp) }
        VelaPrimaryButton(strings.t(SCAN_ANSWER), actions.onScanAnswer, Modifier.fillMaxWidth().testTag("signthis.hand.scanAnswer"))
        Column {
            QuietLine(strings.t("componentsUi.signing.signthis.useWebOnce"), "signthis.hand.useWeb") { actions.onUse(SignThisWay.Web) }
            QuietLine(strings.t("componentsUi.signing.signthis.pasteInstead"), "signthis.hand.paste") { actions.onUse(SignThisWay.Paste) }
        }
    }
}

/** A gallery board's: what the filming screen shows without a camera. Debug builds only. */
data class FilmBoard(val reading: LumenReading? = null, val refused: Boolean = false)

@Composable
fun SignThisFilmScreen(card: SignThisSigner.Card, strings: VelaStrings, actions: ByHandActions, board: FilmBoard? = null) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val fixture = ScanCamera.fixtureOnly(inspection = LocalInspectionMode.current)
    var granted by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    var asked by remember { mutableStateOf(false) }
    var refusedFor by remember { mutableStateOf(0) }
    var cameraDead by remember { mutableStateOf(false) }
    var reading by remember { mutableStateOf(board?.reading) }
    // One reader for as long as this screen is up: a file it drops does not end it.
    val receiver = remember { signthisCameraReceiver(lumenCameraAbilitiesUnknown()) }
    LaunchedEffect(Unit) {
        if (!fixture && !granted && !asked) {
            asked = true
            granted = actions.requestPermission()
            refusedFor += 1
        }
    }
    LifecycleResumeEffect(Unit) {
        if (!fixture && !granted) {
            granted = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
            refusedFor += 1
        }
        onPauseOrDispose {}
    }
    val grantAction = remember(asked, granted, refusedFor) {
        val rationale = AppSettings.activityOf(context)?.let { ActivityCompat.shouldShowRequestPermissionRationale(it, Manifest.permission.CAMERA) } ?: true
        CameraRefusal.grantAction(askedBefore = asked, showRationale = rationale)
    }
    val colors = VelaTheme.colors
    val blocked = board?.refused ?: (!fixture && (!granted || cameraDead))
    ByHandFrame(strings.t(FILM_TITLE), strings.t("common.cancel"), actions.onCancel) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(VelaRadius.lg))
                .background(colors.bgSunken)
                .testTag("signthis.hand.camera"),
            contentAlignment = Alignment.Center,
        ) {
            if (!blocked) {
                LumenCameraView(
                    receiver = receiver,
                    onReading = { r ->
                        reading = r
                        r.file?.let { file -> actions.onFilmed(file.name, file.bytes) }
                    },
                    onUnavailable = { cameraDead = true },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(VelaSpacing.lg),
                    modifier = Modifier.padding(VelaSpacing.xl),
                ) {
                    Text(
                        text = strings.t(if (cameraDead) I18nKeys.Flows.SCAN_CAMERA_UNAVAILABLE else CAMERA_NEEDED),
                        color = colors.fgBase,
                        fontFamily = VelaFontFamily,
                        fontSize = VelaTextSize.base,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.testTag("signthis.hand.cameraNeeded"),
                    )
                    if (!granted || board?.refused == true) {
                        VelaPrimaryButton(
                            CameraRefusal.label(grantAction, strings.t(I18nKeys.Flows.SCAN_GRANT), strings.t(I18nKeys.Flows.SCAN_OPEN_SETTINGS)),
                            {
                                when (grantAction) {
                                    GrantAction.Ask -> scope.launch {
                                        asked = true
                                        granted = actions.requestPermission()
                                        refusedFor += 1
                                    }
                                    GrantAction.OpenSettings -> AppSettings.open(context)
                                }
                            },
                            Modifier.testTag("signthis.hand.grant"),
                        )
                    }
                }
            }
        }
        FilmStatus(card, reading, strings)
        VelaSecondaryButton(strings.t(SHOW_CODE_AGAIN), actions.onShowCodeAgain, Modifier.fillMaxWidth().testTag("signthis.hand.showCode"))
        if (blocked) {
            QuietLine(strings.t("componentsUi.signing.signthis.pasteInstead"), "signthis.hand.paste") { actions.onUse(SignThisWay.Paste) }
        }
    }
}

/** Under the picture, one line: what was dropped, how much is read, or what would help. */
@Composable
private fun FilmStatus(card: SignThisSigner.Card, reading: LumenReading?, strings: VelaStrings) {
    val colors = VelaTheme.colors
    val r = reading
    val share = if (r != null && r.needed > 0u) (r.received.toFloat() / r.needed.toFloat()).coerceIn(0f, 1f) else null
    val line: String? = when {
        card.said != null && (share == null || share == 0f) -> strings.t(card.said)
        r?.refused == true -> strings.t(SignThisSigner.NOT_THE_ANSWER)
        share != null -> strings.t(READING)
        else -> when (val tip = r?.tip) {
            is LumenTip.Cells -> strings.t(if (tip.closer || !tip.turn) TIP_CLOSER else TIP_TURN)
            is LumenTip.Slower -> strings.t(TIP_SLOWER)
            null -> null
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(VelaSpacing.sm), modifier = Modifier.fillMaxWidth().height(44.dp)) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(4.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(if (share != null) colors.bgSunken else colors.bgBase),
        ) {
            if (share != null) {
                Box(Modifier.fillMaxWidth(share).height(4.dp).background(colors.fgBase).testTag("signthis.hand.progress"))
            }
        }
        Text(
            text = line.orEmpty(),
            color = if (card.said != null && line == strings.t(card.said)) colors.fgBase else colors.fgMuted,
            fontFamily = VelaFontFamily,
            fontSize = VelaTextSize.sm,
            textAlign = TextAlign.Center,
            maxLines = 2,
            modifier = Modifier.fillMaxWidth().testTag("signthis.hand.status"),
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SignThisPasteSheet(card: SignThisSigner.Card, strings: VelaStrings, actions: ByHandActions) {
    VelaModalSheet(
        onDismissRequest = actions.onCancel,
        containerColor = VelaTheme.colors.bgRaised,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        dismissible = false,
    ) {
        SignThisPasteCard(card, strings, actions)
    }
}

@Composable
fun SignThisPasteCard(card: SignThisSigner.Card, strings: VelaStrings, actions: ByHandActions, modifier: Modifier = Modifier) {
    val colors = VelaTheme.colors
    val clipboard = LocalClipboardManager.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = VelaSizing.screenPaddingX)
            .padding(bottom = VelaSpacing.xl3),
        verticalArrangement = Arrangement.spacedBy(VelaSpacing.xl),
    ) {
        Text(
            strings.t(SignThisSigner.PASTE_TITLE),
            color = colors.fgBase,
            fontFamily = VelaFontFamily,
            fontWeight = VelaFontWeight.semibold,
            fontSize = VelaTextSize.xl,
            modifier = Modifier.testTag("signthis.paste.title"),
        )
        Text(strings.t("componentsUi.signing.signthis.pasteBody"), color = colors.fgMuted, fontFamily = VelaFontFamily, fontSize = VelaTextSize.base)
        // B26: the clipboard is written on this press, and read on the next one, and at no other time.
        VelaSecondaryButton(
            strings.t(if (card.copied) "componentsUi.signing.signthis.pasteCopied" else "componentsUi.signing.signthis.pasteCopy"),
            {
                card.text?.let { clipboard.setText(AnnotatedString(it)) }
                actions.onCopied()
            },
            Modifier.fillMaxWidth().testTag("signthis.paste.copy"),
        )
        VelaPrimaryButton(
            strings.t("componentsUi.signing.signthis.pasteAnswer"),
            { actions.onPasted(clipboard.getText()?.text) },
            Modifier.fillMaxWidth().testTag("signthis.paste.answer"),
        )
        card.said?.let { said ->
            Text(
                strings.t(said),
                color = colors.fgBase,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.sm,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().testTag("signthis.paste.said"),
            )
        }
        VelaSecondaryButton(strings.t("common.cancel"), actions.onCancel, Modifier.fillMaxWidth().testTag("signthis.paste.cancel"))
    }
    Spacer(Modifier.height(0.dp))
}

const val SCAN_ANSWER = "componentsUi.signing.signthis.scanAnswer"
const val SHOW_CODE_AGAIN = "componentsUi.signing.signthis.showCodeAgain"
const val FILM_TITLE = "componentsUi.signing.signthis.filmTitle"
const val CAMERA_NEEDED = "componentsUi.signing.signthis.cameraNeeded"
const val READING = "componentsUi.signing.signthis.filmReading"
const val TIP_CLOSER = "componentsUi.signing.signthis.tipCloser"
const val TIP_TURN = "componentsUi.signing.signthis.tipTurn"
const val TIP_SLOWER = "componentsUi.signing.signthis.tipSlower"
