package app.getvela.wallet.feature.multisig

import android.Manifest
import android.content.pm.PackageManager
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.getvela.wallet.core.designsystem.components.VelaPrimaryButton
import app.getvela.wallet.core.designsystem.components.VelaSecondaryButton
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaFontWeight
import app.getvela.wallet.core.designsystem.tokens.VelaRadius
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.designsystem.tokens.VelaTextSize
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.platform.AppSettings
import app.getvela.wallet.feature.multisig.core.AirKeysAccountsScan
import app.getvela.wallet.feature.multisig.core.AirKeysApproval
import app.getvela.wallet.feature.multisig.core.AirKeysOwners
import app.getvela.wallet.feature.multisig.core.AirKeysRequest
import app.getvela.wallet.feature.multisig.core.AirKeysSigning
import app.getvela.wallet.feature.scan.CameraRefusal
import app.getvela.wallet.feature.scan.GrantAction
import app.getvela.wallet.feature.scan.LumenCameraView
import app.getvela.wallet.feature.scan.LumenCodeView
import app.getvela.wallet.feature.scan.ScanCamera
import app.getvela.wallet.feature.signing.signthis.ByHandFrame
import app.getvela.wallet.feature.signing.signthis.KeepBright
import kotlinx.coroutines.launch
import uniffi.vela_core_uniffi.AirKeysAccount
import uniffi.vela_core_uniffi.LumenReading
import uniffi.vela_core_uniffi.LumenSpeed
import uniffi.vela_core_uniffi.LumenTip
import uniffi.vela_core_uniffi.airkeysReceiver
import uniffi.vela_core_uniffi.lumenCameraAbilitiesUnknown

/*
 * Spec 110 I4 on Android: the AirKeys screens, each one point, few words —
 * full screen over every sheet, as SignThis's code and camera are (the same
 * frame, the same code view, the same camera).
 *
 * - **The code** ([AirKeysApproveScreens]): who is asked ("Scan with AirKeys
 *   #0", the address under it), the code over the rest of the screen (kept
 *   on, as bright as it goes), the eight digits the phone shows, the three
 *   speeds, "Scan the answer". ✕ is Cancel.
 * - **The camera**: the picture, one line, how much is read or why the last
 *   file was dropped (filming goes on), "Show the code again". The camera runs
 *   only while this screen is up (B28).
 * - **Ended**: the wait is over (with "Start again"), too large, or not a
 *   request the core makes — one line and Close.
 * - **Scan AirKeys** ([AirKeysScanScreens]): the camera for the phone's
 *   accounts code, then — for several accounts — the pick screen.
 */

/** Where the AirKeys screens' words are (`home.multisig.airkeys`). */
private const val TAG = "multisig.airkeys"

/** "Approve with AirKeys": the request on screen until it is answered, cancelled or its wait ends. */
@Composable
fun AirKeysApproveScreens(
    request: AirKeysRequest,
    signing: AirKeysSigning,
    words: MultisigWords,
    requestPermission: suspend () -> Boolean,
) {
    val scope = rememberCoroutineScope()
    val model = remember(request) { AirKeysApproval(request, signing.owners, scope) }
    LaunchedEffect(model) { model.begin() }
    DisposableEffect(model) {
        signing.shown = model
        onDispose {
            if (signing.shown === model) signing.shown = null
            model.dispose()
        }
    }
    val state by model.state.collectAsStateWithLifecycle()
    Dialog(
        onDismissRequest = { if (state.stage == AirKeysApproval.Stage.Film) model.showCodeAgain() else model.cancel() },
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        when (state.stage) {
            AirKeysApproval.Stage.Code -> AirKeysCodeScreen(model, state, words)
            AirKeysApproval.Stage.Film -> AirKeysFilmScreen(model, state, words, requestPermission)
            else -> AirKeysEndedScreen(model, state.stage, words)
        }
    }
}

@Composable
internal fun AirKeysCodeScreen(model: AirKeysApproval, state: AirKeysApproval.State, words: MultisigWords) {
    KeepBright()
    val account = model.request.account
    val who = words.t("airkeys.account", "index" to account.index.toString())
    val colors = VelaTheme.colors
    ByHandFrame(words.t("airkeys.askLine", "account" to who), words.t("airkeys.cancel"), model::cancel, tag = TAG) {
        Text(
            text = account.address,
            color = colors.fgSubtle,
            fontFamily = app.getvela.wallet.core.designsystem.tokens.VelaMonoFontFamily,
            fontSize = VelaTextSize.sm,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().testTag("$TAG.address"),
        )
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(VelaRadius.lg))
                .semantics { contentDescription = words.t("airkeys.codeLabel") }
                .testTag("$TAG.code"),
        ) {
            state.code?.let { LumenCodeView(it, Modifier.fillMaxSize()) }
        }
        Row(
            modifier = Modifier.fillMaxWidth().testTag("$TAG.digits").semantics(mergeDescendants = true) {},
            horizontalArrangement = Arrangement.spacedBy(VelaSpacing.md, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(words.t("airkeys.digitsLabel"), color = colors.fgMuted, fontFamily = VelaFontFamily, fontSize = VelaTextSize.base)
            Text(
                state.pending?.digits.orEmpty(),
                color = colors.fgBase,
                fontFamily = app.getvela.wallet.core.designsystem.tokens.VelaMonoFontFamily,
                fontWeight = VelaFontWeight.semibold,
                fontSize = VelaTextSize.xl3,
                modifier = Modifier.testTag("$TAG.digitsValue"),
            )
        }
        SpeedChoice(state.speed, words, model::chooseSpeed)
        VelaPrimaryButton(words.t("airkeys.scanAnswer"), model::scanAnswer, Modifier.fillMaxWidth().testTag("$TAG.scanAnswer"))
    }
}

/** The three speeds, the one chosen filled (B45). */
@Composable
private fun SpeedChoice(speed: LumenSpeed, words: MultisigWords, onPick: (LumenSpeed) -> Unit) {
    val colors = VelaTheme.colors
    Row(
        modifier = Modifier.fillMaxWidth().testTag("$TAG.speeds").semantics { contentDescription = words.t("airkeys.speed") },
        horizontalArrangement = Arrangement.spacedBy(VelaSpacing.sm, Alignment.CenterHorizontally),
    ) {
        for ((s, key) in listOf(LumenSpeed.SLOW to "airkeys.slow", LumenSpeed.FAST to "airkeys.fast", LumenSpeed.ULTRA to "airkeys.ultra")) {
            val on = s == speed
            Box(
                modifier = Modifier
                    .defaultMinSize(minWidth = 76.dp, minHeight = 36.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .then(if (on) Modifier.background(colors.fgBase) else Modifier.border(1.dp, colors.borderBase, RoundedCornerShape(18.dp)))
                    .selectable(selected = on, role = Role.RadioButton) { onPick(s) }
                    .padding(horizontal = VelaSpacing.lg)
                    .testTag("$TAG.speed.${AirKeysOwners.nameOf(s)}"),
                contentAlignment = Alignment.Center,
            ) {
                Text(words.t(key), color = if (on) colors.bgBase else colors.fgMuted, fontFamily = VelaFontFamily, fontSize = VelaTextSize.sm)
            }
        }
    }
}

@Composable
internal fun AirKeysFilmScreen(
    model: AirKeysApproval,
    state: AirKeysApproval.State,
    words: MultisigWords,
    requestPermission: suspend () -> Boolean,
    board: AirKeysCameraBoard? = null,
) {
    ByHandFrame(words.t("airkeys.filmLine"), words.t("airkeys.cancel"), model::cancel, tag = TAG) {
        AirKeysCamera(
            words = words,
            refusedKey = "airkeys.cameraAnswer",
            dropped = state.dropped?.let { words.t(AirKeysApproval.dropKey(it)) },
            requestPermission = requestPermission,
            onFile = model::filmed,
            board = board,
        )
        VelaSecondaryButton(words.t("airkeys.showCode"), model::showCodeAgain, Modifier.fillMaxWidth().testTag("$TAG.showCode"))
    }
}

@Composable
internal fun AirKeysEndedScreen(model: AirKeysApproval, stage: AirKeysApproval.Stage, words: MultisigWords) {
    ByHandFrame(words.t("airkeys.approve"), words.t("airkeys.close"), model::cancel, tag = TAG) {
        Spacer(Modifier.weight(1f))
        Text(
            text = words.t(
                when (stage) {
                    AirKeysApproval.Stage.TimedOut -> "airkeys.timedOut"
                    AirKeysApproval.Stage.TooLarge -> "airkeys.tooLarge"
                    else -> "airkeys.cannot"
                },
            ),
            color = VelaTheme.colors.fgBase,
            fontFamily = VelaFontFamily,
            fontSize = VelaTextSize.lg,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().testTag("$TAG.ended"),
        )
        Spacer(Modifier.weight(1f))
        if (stage == AirKeysApproval.Stage.TimedOut) {
            VelaPrimaryButton(words.t("airkeys.startAgain"), model::startAgain, Modifier.fillMaxWidth().testTag("$TAG.startAgain"))
        }
        VelaSecondaryButton(words.t("airkeys.close"), model::cancel, Modifier.fillMaxWidth().testTag("$TAG.closeEnded"))
    }
}

/**
 * The picture and the line under it: how much of a code is read, why the
 * last file was dropped, or a refused camera with the way back (the
 * scanner's rule: ask again, or this app's settings once the system no
 * longer asks). The camera opens with this and closes when it goes (B28).
 */
@Composable
private fun ColumnScope.AirKeysCamera(
    words: MultisigWords,
    refusedKey: String,
    dropped: String?,
    requestPermission: suspend () -> Boolean,
    onFile: (ByteArray) -> Boolean,
    board: AirKeysCameraBoard? = null,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val fixture = ScanCamera.fixtureOnly(inspection = LocalInspectionMode.current)
    var granted by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
    }
    var asked by remember { mutableStateOf(false) }
    var refusedFor by remember { mutableIntStateOf(0) }
    var cameraDead by remember { mutableStateOf(false) }
    var reading by remember { mutableStateOf(board?.reading) }
    // One reader for as long as this screen is up: a file it drops does not end it.
    val receiver = remember { airkeysReceiver(lumenCameraAbilitiesUnknown()) }
    LaunchedEffect(Unit) {
        if (!fixture && !granted && !asked) {
            asked = true
            granted = requestPermission()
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
    // B28: the app sent away (another app, the home screen, Settings) closes
    // the camera, and coming back does not open it by itself: "Try again" does.
    var paused by remember { mutableStateOf(false) }
    androidx.lifecycle.compose.LifecycleEventEffect(androidx.lifecycle.Lifecycle.Event.ON_STOP) { paused = true }
    val grantAction = remember(asked, granted, refusedFor) {
        val rationale = AppSettings.activityOf(context)?.let { ActivityCompat.shouldShowRequestPermissionRationale(it, Manifest.permission.CAMERA) } ?: true
        CameraRefusal.grantAction(askedBefore = asked, showRationale = rationale)
    }
    val colors = VelaTheme.colors
    val blocked = board?.refused ?: (!fixture && (!granted || cameraDead))
    Box(
        modifier = Modifier
            .weight(1f)
            .fillMaxWidth()
            .clip(RoundedCornerShape(VelaRadius.lg))
            .background(colors.bgSunken)
            .testTag("$TAG.camera"),
        contentAlignment = Alignment.Center,
    ) {
        if (paused && !blocked) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(VelaSpacing.lg),
                modifier = Modifier.padding(VelaSpacing.xl),
            ) {
                Text(
                    text = words.t("airkeys.cameraPaused"),
                    color = colors.fgBase,
                    fontFamily = VelaFontFamily,
                    fontSize = VelaTextSize.base,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.testTag("$TAG.cameraPaused"),
                )
                VelaSecondaryButton(words.t("airkeys.tryAgain"), { paused = false }, Modifier.testTag("$TAG.tryAgain"))
            }
        } else if (!blocked) {
            LumenCameraView(
                receiver = receiver,
                onReading = { r ->
                    reading = r
                    r.file?.let { file -> onFile(file.bytes) }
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
                    text = words.t(if (cameraDead) "airkeys.cameraFailed" else refusedKey),
                    color = colors.fgBase,
                    fontFamily = VelaFontFamily,
                    fontSize = VelaTextSize.base,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.testTag("$TAG.cameraNeeded"),
                )
                if (!granted || board?.refused == true) {
                    VelaPrimaryButton(
                        CameraRefusal.label(grantAction, words.raw(I18nKeys.Flows.SCAN_GRANT), words.raw(I18nKeys.Flows.SCAN_OPEN_SETTINGS)),
                        {
                            when (grantAction) {
                                GrantAction.Ask -> scope.launch {
                                    asked = true
                                    granted = requestPermission()
                                    refusedFor += 1
                                }
                                GrantAction.OpenSettings -> AppSettings.open(context)
                            }
                        },
                        Modifier.testTag("$TAG.grant"),
                    )
                }
            }
        }
    }
    FilmLine(reading, dropped, words)
}

/** Under the picture, one line: why the last file was dropped, how much is read, or what would help. */
@Composable
private fun FilmLine(reading: LumenReading?, dropped: String?, words: MultisigWords) {
    val colors = VelaTheme.colors
    val r = reading
    val share = if (r != null && r.needed > 0u) (r.received.toFloat() / r.needed.toFloat()).coerceIn(0f, 1f) else null
    val droppedNow = dropped != null && (share == null || share == 0f)
    val line: String? = when {
        droppedNow -> dropped
        r?.refused == true -> words.t("airkeys.notAnswer")
        share != null -> words.t("airkeys.reading", "percent" to (share * 100).toInt().toString())
        // A phone films a phone: of the core's tips only "closer" is the
        // phone's to act on (turning it, or a slower code on a computer, is not).
        else -> (r?.tip as? LumenTip.Cells)?.takeIf { it.closer }?.let { words.raw("componentsUi.signing.signthis.tipCloser") }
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
                Box(Modifier.fillMaxWidth(share).height(4.dp).background(colors.fgBase).testTag("$TAG.progress"))
            }
        }
        Text(
            text = line.orEmpty(),
            color = if (droppedNow) colors.warningBase else colors.fgMuted,
            fontFamily = VelaFontFamily,
            fontSize = VelaTextSize.sm,
            textAlign = TextAlign.Center,
            maxLines = 2,
            modifier = Modifier.fillMaxWidth().testTag("$TAG.status"),
        )
    }
}

/**
 * "Scan AirKeys", from the member entry: the camera for the phone's accounts
 * code; several EVM accounts, the pick screen. [onPick] takes the account
 * chosen (the screens close); ✕ and Cancel take none.
 */
@Composable
fun AirKeysScanScreens(
    owners: AirKeysOwners,
    words: MultisigWords,
    requestPermission: suspend () -> Boolean,
    onPick: (AirKeysAccount) -> Unit,
    onClose: () -> Unit,
) {
    val model = remember { AirKeysAccountsScan(owners) }
    val state by model.state.collectAsStateWithLifecycle()
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        val found = state.found
        if (found == null) {
            AirKeysScanBody(
                words = words,
                dropped = state.dropped?.let(words::t),
                requestPermission = requestPermission,
                onFile = { bytes ->
                    when (val filmed = model.filmed(bytes)) {
                        is AirKeysAccountsScan.Filmed.Picked -> { onPick(filmed.account); true }
                        AirKeysAccountsScan.Filmed.Pick -> true
                        AirKeysAccountsScan.Filmed.Dropped -> false
                    }
                },
                onClose = onClose,
            )
        } else {
            AirKeysPickScreen(found, words, onPick, onClose)
        }
    }
}

/** The camera for the phone's accounts code, one line above it. */
@Composable
internal fun AirKeysScanBody(
    words: MultisigWords,
    dropped: String?,
    requestPermission: suspend () -> Boolean,
    onFile: (ByteArray) -> Boolean,
    onClose: () -> Unit,
    board: AirKeysCameraBoard? = null,
) {
    ByHandFrame(words.t("airkeys.scanTitle"), words.t("airkeys.cancel"), onClose, tag = "$TAG.scan") {
        Text(
            words.t("airkeys.scanLine"),
            color = VelaTheme.colors.fgMuted,
            fontFamily = VelaFontFamily,
            fontSize = VelaTextSize.base,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().testTag("$TAG.scan.line"),
        )
        AirKeysCamera(
            words = words,
            refusedKey = "airkeys.cameraCode",
            dropped = dropped,
            requestPermission = requestPermission,
            onFile = onFile,
            board = board,
        )
    }
}

@Composable
internal fun AirKeysPickScreen(found: List<AirKeysAccount>, words: MultisigWords, onPick: (AirKeysAccount) -> Unit, onClose: () -> Unit) {
    val colors = VelaTheme.colors
    ByHandFrame(words.t("airkeys.pickTitle"), words.t("airkeys.cancel"), onClose, tag = "$TAG.pick") {
        Column(
            modifier = Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(VelaSpacing.md),
        ) {
            for (account in found) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 56.dp)
                        .clip(RoundedCornerShape(VelaRadius.lg))
                        .border(1.dp, colors.borderBase, RoundedCornerShape(VelaRadius.lg))
                        .clickable(role = Role.Button) { onPick(account) }
                        .padding(horizontal = VelaSpacing.lg)
                        .testTag("$TAG.pick.account"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        words.t("airkeys.account", "index" to account.index.toString()),
                        color = colors.fgBase,
                        fontFamily = VelaFontFamily,
                        fontWeight = VelaFontWeight.semibold,
                        fontSize = VelaTextSize.base,
                    )
                    Text(MultisigWords.short(account.address), color = colors.fgMuted, fontFamily = app.getvela.wallet.core.designsystem.tokens.VelaMonoFontFamily, fontSize = VelaTextSize.sm)
                }
            }
        }
    }
}

/** A board's: what the camera's place shows without a camera. Debug builds only. */
data class AirKeysCameraBoard(val reading: LumenReading? = null, val refused: Boolean = false)

/** Every AirKeys board, by the name its screenshot carries (`vela.signthisBoard`, debug builds). */
val AIRKEYS_BOARDS = listOf(
    "airkeys-code", "airkeys-code-slow", "airkeys-film", "airkeys-film-reading", "airkeys-film-not-answer",
    "airkeys-film-other-request", "airkeys-film-no-match", "airkeys-film-camera-refused",
    "airkeys-timed-out", "airkeys-too-large", "airkeys-cannot",
    "airkeys-scan", "airkeys-scan-not-accounts", "airkeys-scan-no-evm", "airkeys-scan-camera-refused", "airkeys-pick",
)

/**
 * DEBUG ONLY. Spec 110 I4's screens drawn offline by the composables the app
 * mounts, for a reviewer's screenshot: a request the core makes for a fixed
 * transaction, a camera that is never opened (the gallery's fixture frame).
 */
@Composable
fun AirKeysBoard(name: String, strings: app.getvela.wallet.core.i18n.VelaStrings) {
    val words = remember(strings) { MultisigWords(strings) }
    val scope = rememberCoroutineScope()
    val owners = remember { AirKeysOwners() }
    val model = remember {
        val request = AirKeysRequest(
            chainId = 100,
            safe = "0x4F2083f5fBede34C2714aFfb3105539775f7FE64",
            tx = app.getvela.wallet.core.crux.Wire.json.parseToJsonElement(
                """{"to":"0x000000000000000000000000000000000000bEEF","value":"100000000000000000","data":"0x","operation":0,"safeTxGas":"0","baseGas":"0","gasPrice":"0","gasToken":"0x0000000000000000000000000000000000000000","refundReceiver":"0x0000000000000000000000000000000000000000","nonce":"2"}""",
            ),
            safeTxHash = "",
            account = AirKeysAccount(0u, "0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158"),
        ) {}
        AirKeysApproval(request, owners, scope).also { it.begin() }
    }
    val state by model.state.collectAsStateWithLifecycle()
    val reading = LumenReading(located = true, corners = emptyList(), received = 9u, needed = 22u, refused = false, tip = null, file = null)
    val none: suspend () -> Boolean = { false }
    when (name) {
        "airkeys-code" -> AirKeysCodeScreen(model, state, words)
        "airkeys-code-slow" -> AirKeysCodeScreen(model, state.copy(speed = LumenSpeed.SLOW), words)
        "airkeys-film" -> AirKeysFilmScreen(model, state.copy(stage = AirKeysApproval.Stage.Film), words, none, AirKeysCameraBoard())
        "airkeys-film-reading" -> AirKeysFilmScreen(model, state.copy(stage = AirKeysApproval.Stage.Film), words, none, AirKeysCameraBoard(reading))
        "airkeys-film-not-answer" -> AirKeysFilmScreen(model, state.copy(dropped = uniffi.vela_core_uniffi.AirKeysDrop.NOT_AN_ANSWER), words, none, AirKeysCameraBoard())
        "airkeys-film-other-request" -> AirKeysFilmScreen(model, state.copy(dropped = uniffi.vela_core_uniffi.AirKeysDrop.OTHER_REQUEST), words, none, AirKeysCameraBoard())
        "airkeys-film-no-match" -> AirKeysFilmScreen(model, state.copy(dropped = uniffi.vela_core_uniffi.AirKeysDrop.NO_MATCH), words, none, AirKeysCameraBoard())
        "airkeys-film-camera-refused" -> AirKeysFilmScreen(model, state, words, none, AirKeysCameraBoard(refused = true))
        "airkeys-timed-out" -> AirKeysEndedScreen(model, AirKeysApproval.Stage.TimedOut, words)
        "airkeys-too-large" -> AirKeysEndedScreen(model, AirKeysApproval.Stage.TooLarge, words)
        "airkeys-cannot" -> AirKeysEndedScreen(model, AirKeysApproval.Stage.Cannot, words)
        "airkeys-scan", "airkeys-scan-not-accounts", "airkeys-scan-no-evm", "airkeys-scan-camera-refused" -> AirKeysScanBody(
            words,
            dropped = when (name) {
                "airkeys-scan-not-accounts" -> words.t("airkeys.notAccounts")
                "airkeys-scan-no-evm" -> words.t("airkeys.noEvm")
                else -> null
            },
            requestPermission = none,
            onFile = { false },
            onClose = {},
            board = AirKeysCameraBoard(refused = name == "airkeys-scan-camera-refused"),
        )
        "airkeys-pick" -> AirKeysPickScreen(
            listOf(
                AirKeysAccount(0u, "0x28008d0b8b0496D9b489632290bfB5Cb86183867"),
                AirKeysAccount(1u, "0x346777Af3CCB2B7942ebB31249D854Ef2adC4c71"),
                AirKeysAccount(2u, "0x7ba719887489f4C7b8b69e440E78E94622c61b8D"),
            ),
            words, {}, {},
        )
    }
}
