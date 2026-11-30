package app.getvela.wallet.feature.elume

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.text.withStyle
import androidx.compose.foundation.layout.size
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.getvela.wallet.core.designsystem.components.VelaSecondaryButton
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaFontWeight
import app.getvela.wallet.core.designsystem.tokens.VelaLeading
import app.getvela.wallet.core.designsystem.tokens.VelaRadius
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.designsystem.tokens.VelaTextSize

/** A gallery board's: "More from Elume" drawn open. Debug boards only set it. */
val LocalElumeMoreOpen = androidx.compose.runtime.staticCompositionLocalOf { false }

/**
 * Spec 110 I2: the explained block — Elume's words, drawn as Elume's (a
 * quoted block under "Elume says", each line with Elume's own grade), never
 * as the wallet's. It decides nothing and holds nothing: no button of the
 * sheet waits for it, and what it says to watch is its own line. On the form
 * it is at most one quiet line ([ElumeBlockView.Offer], [ElumeBlockView.Note]).
 *
 * [maxHeight]: the code screen's — the code keeps the room it is filmed in,
 * and the block scrolls in what is left.
 */
@Composable
fun ElumeBlock(
    view: ElumeBlockView,
    modifier: Modifier = Modifier,
    onExplain: () -> Unit = {},
    maxHeight: Dp? = null,
) {
    val colors = VelaTheme.colors
    val uri = LocalUriHandler.current
    val open = { url: String -> runCatching { uri.openUri(url) } }
    when (view) {
        is ElumeBlockView.Offer -> Column(
            modifier = modifier.fillMaxWidth().testTag("elume.offer"),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(VelaSpacing.xs),
        ) {
            Text(
                text = view.action,
                color = if (view.busy) colors.fgMuted else colors.fgBase,
                fontFamily = VelaFontFamily,
                fontWeight = VelaFontWeight.medium,
                fontSize = VelaTextSize.base,
                textDecoration = if (view.busy) null else TextDecoration.Underline,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .clip(RoundedCornerShape(VelaRadius.md))
                    .then(if (view.busy) Modifier else Modifier.clickable(role = Role.Button, onClick = onExplain))
                    .padding(horizontal = VelaSpacing.md, vertical = VelaSpacing.sm)
                    .testTag("elume.explain"),
            )
            Quiet(view.note)
            view.failed?.let { Quiet(it, color = colors.warningBase, tag = "elume.failed") }
        }
        is ElumeBlockView.Note -> Quiet(view.text, modifier = modifier, tag = "elume.note")
        is ElumeBlockView.Waiting -> Quiet(view.text, modifier = modifier, tag = "elume.waiting")
        is ElumeBlockView.Link -> Column(
            modifier = modifier.fillMaxWidth().testTag("elume.link"),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(VelaSpacing.xs),
        ) {
            view.text?.let { Quiet(it, tag = "elume.link.text") }
            ReadLink(view.read, center = true) { open(view.read.url) }
        }
        is ElumeBlockView.Shown -> {
            val boardOpen = LocalElumeMoreOpen.current
            var more by rememberSaveable(view.plain?.text, view.lines.size) { mutableStateOf(boardOpen) }
            val rule = if (view.caution) colors.warningBase else colors.borderStrong
            val body: @Composable () -> Unit = {
                Column(verticalArrangement = Arrangement.spacedBy(VelaSpacing.md)) {
                    Text(
                        view.says,
                        color = colors.fgMuted,
                        fontFamily = VelaFontFamily,
                        fontWeight = VelaFontWeight.semibold,
                        fontSize = VelaTextSize.sm,
                    )
                    view.warning?.let {
                        Text(it, color = colors.warningBase, fontFamily = VelaFontFamily, fontSize = VelaTextSize.sm, modifier = Modifier.testTag("elume.watch"))
                    }
                    view.plain?.let { Graded(it, "elume.plain") }
                    if (view.lines.isNotEmpty()) {
                        if (view.plain == null || more) {
                            view.lines.forEach { Graded(it, "elume.line") }
                        }
                        if (view.plain != null) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(VelaSpacing.xs),
                                modifier = Modifier
                                    .clickable(role = Role.Button) { more = !more }
                                    .padding(vertical = VelaSpacing.xs)
                                    .testTag("elume.more"),
                            ) {
                                Text(view.more, color = colors.fgBase, fontFamily = VelaFontFamily, fontSize = VelaTextSize.sm)
                                androidx.compose.material3.Icon(
                                    imageVector = app.getvela.wallet.core.designsystem.components.VelaIcons.ChevronDown,
                                    contentDescription = null,
                                    tint = colors.fgMuted,
                                    modifier = Modifier.size(14.dp).rotate(if (more) 180f else 0f),
                                )
                            }
                        }
                    }
                    ReadLink(view.read, center = false) { open(view.read.url) }
                }
            }
            Box(
                modifier = modifier
                    .fillMaxWidth()
                    .semantics { contentDescription = view.says }
                    .testTag("elume.block")
                    // A quote's rule: these are Elume's words, not the wallet's.
                    .drawBehind {
                        drawRect(rule, topLeft = Offset.Zero, size = Size(2.dp.toPx(), size.height))
                    }
                    .padding(start = VelaSpacing.lg),
            ) {
                if (maxHeight != null) {
                    Box(Modifier.heightIn(max = maxHeight).verticalScroll(rememberScrollState())) { body() }
                } else {
                    body()
                }
            }
        }
    }
}

@Composable
private fun Quiet(
    text: String,
    modifier: Modifier = Modifier,
    color: androidx.compose.ui.graphics.Color = VelaTheme.colors.fgMuted,
    tag: String? = null,
) {
    Text(
        text = text,
        color = color,
        fontFamily = VelaFontFamily,
        fontSize = VelaTextSize.sm,
        textAlign = TextAlign.Center,
        modifier = modifier.fillMaxWidth().then(if (tag != null) Modifier.testTag(tag) else Modifier),
    )
}

/** One of Elume's lines, and at its end Elume's grade for it — on the line, so it costs no row. */
@Composable
private fun Graded(line: ElumeViewLine, tag: String) {
    val colors = VelaTheme.colors
    val text = androidx.compose.ui.text.buildAnnotatedString {
        append(line.text)
        append("\u00A0\u00A0")
        withStyle(androidx.compose.ui.text.SpanStyle(color = colors.fgMuted, fontSize = VelaTextSize.xs, background = colors.bgSunken)) {
            append("\u00A0${line.gradeLabel}\u00A0")
        }
    }
    Text(
        text,
        color = colors.fgBase,
        fontFamily = VelaFontFamily,
        fontSize = VelaTextSize.base,
        lineHeight = VelaTextSize.base * VelaLeading.normal,
        modifier = Modifier.testTag(tag).semantics { contentDescription = "${line.text} (${line.gradeLabel})" },
    )
}

@Composable
private fun ReadLink(read: ElumeReadLink, center: Boolean, onClick: () -> Unit) {
    Text(
        text = read.label,
        color = VelaTheme.colors.fgBase,
        fontFamily = VelaFontFamily,
        fontSize = VelaTextSize.sm,
        textDecoration = TextDecoration.Underline,
        textAlign = if (center) TextAlign.Center else TextAlign.Start,
        modifier = Modifier
            .clickable(role = Role.Button, onClick = onClick)
            .padding(vertical = VelaSpacing.xs)
            .testTag("elume.read"),
    )
}

/**
 * Spec 110 I3, B39: the account's Elume row in Settings — the plan and points
 * Elume reports, "Manage on Elume" (plans are bought there, through sub3's
 * checkout) and Disconnect. Signing in is not offered here: it happens the
 * first time the person asks for an explanation on a signing sheet.
 */
@Composable
fun ElumeSettingsRow(model: ElumeRowModel, onManage: () -> Unit, onDisconnect: () -> Unit, modifier: Modifier = Modifier) {
    val colors = VelaTheme.colors
    Column(
        modifier = modifier.fillMaxWidth().padding(vertical = VelaSpacing.lg).testTag("settings.elume"),
        verticalArrangement = Arrangement.spacedBy(VelaSpacing.md),
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(VelaSpacing.xs)) {
            Text(model.title, color = colors.fgBase, fontFamily = VelaFontFamily, fontWeight = VelaFontWeight.semibold, fontSize = VelaTextSize.lg)
            Text(model.summary, color = colors.fgMuted, fontFamily = VelaFontFamily, fontSize = VelaTextSize.base, modifier = Modifier.testTag("settings.elume.summary"))
        }
        if (model.manage != null || model.disconnect != null) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(VelaSpacing.xl)) {
                model.manage?.let { manage ->
                    Text(
                        manage,
                        color = colors.fgBase,
                        fontFamily = VelaFontFamily,
                        fontSize = VelaTextSize.base,
                        textDecoration = TextDecoration.Underline,
                        modifier = Modifier
                            .clickable(role = Role.Button, onClick = onManage)
                            .padding(vertical = VelaSpacing.sm)
                            .testTag("settings.elume.manage"),
                    )
                }
                model.disconnect?.let { disconnect ->
                    VelaSecondaryButton(
                        disconnect,
                        onDisconnect,
                        Modifier.width(140.dp).testTag("settings.elume.disconnect"),
                        enabled = !model.busy,
                        loading = model.busy,
                    )
                }
            }
        }
    }
}
