package app.getvela.wallet.feature.scan

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import java.util.concurrent.Future
import kotlin.math.abs
import kotlin.math.floor
import uniffi.vela_core_uniffi.LumenCodeArea
import uniffi.vela_core_uniffi.LumenSender

/**
 * A Lumen Code on screen (spec 110 S3), as AirKeys draws one: the core shapes
 * the code to the area this view is given and sizes its cells from the
 * screen's millimetres; each frame comes as one pixel a cell and is drawn the
 * core's whole number of pixels a cell with nearest-neighbour filtering, so
 * every cell edge stays sharp, centred on the code's own ink. Nothing here
 * knows the format.
 *
 * Frames flip on the display's own frames, on the refresh nearest each one's
 * time at the core's rate, and the next is built on another thread meanwhile.
 */
@Composable
fun LumenCodeView(sender: LumenSender, modifier: Modifier = Modifier) {
    val view = LocalView.current
    val frames = remember(sender) { CodeFrames(sender) }
    var laidOut by remember { mutableStateOf(IntSize.Zero) }
    var tick by remember { mutableIntStateOf(0) }
    val metrics = view.resources.displayMetrics
    val mmPerPx = remember {
        // some phones report a nonsense xdpi: the density bucket then
        val dpi = if (abs(metrics.xdpi - metrics.densityDpi) / metrics.densityDpi < 0.3f) metrics.xdpi else metrics.densityDpi.toFloat()
        25.4f / dpi
    }
    LaunchedEffect(frames) {
        var due = 0L
        while (true) {
            withFrameNanos { now ->
                val s = laidOut
                if (s.width <= 0 || s.height <= 0) return@withFrameNanos
                val hz = view.display?.refreshRate?.takeIf { it >= 1f } ?: 60f
                frames.area = LumenCodeArea(s.width.toUInt(), s.height.toUInt(), metrics.density, mmPerPx, hz)
                val period = (1_000_000_000.0 / frames.fps).toLong()
                if (due == 0L || now - due > 2 * period) due = now
                if (now + (500_000_000.0 / hz).toLong() >= due && frames.flip()) {
                    due = maxOf(due + period, now + period / 2)
                    tick++
                }
            }
        }
    }
    DisposableEffect(frames) { onDispose { frames.release() } }
    Box(
        modifier
            .onSizeChanged { laidOut = it }
            .background(LUMEN_INK),
    ) {
        Canvas(Modifier.fillMaxSize()) {
            @Suppress("UNUSED_EXPRESSION") tick
            val img = frames.front ?: return@Canvas
            val fit = floor(minOf(size.width / img.width, size.height / img.height)).toInt()
            val scale = minOf(frames.cellPx, fit).coerceAtLeast(1)
            val w = img.width * scale
            val h = img.height * scale
            drawImage(
                img,
                dstOffset = IntOffset(((size.width - w) / 2).toInt(), ((size.height - h) / 2).toInt()),
                dstSize = IntSize(w, h),
                filterQuality = FilterQuality.None,
            )
        }
    }
}

/** Lumen Code's ink, the colour of a code's quiet zone. */
val LUMEN_INK = Color(0xFF0A0D14)

/**
 * Three bitmaps in turn: the frame on screen, the one before it (the render
 * thread may still be drawing it), and the next, which a background thread
 * fills from the core.
 */
private class CodeFrames(private val sender: LumenSender) {
    private val builder = Executors.newSingleThreadExecutor { r -> Thread(r, "vela-lumen-code").apply { priority = Thread.MAX_PRIORITY } }
    private val bitmaps = arrayOfNulls<Bitmap>(3)
    private val images = arrayOfNulls<ImageBitmap>(3)
    private val cells = IntArray(3)
    private var shown = -1
    private var pending: Future<*>? = null

    @Volatile private var ready = -1
    @Volatile var area: LumenCodeArea? = null
    @Volatile var fps = 12f
        private set

    val front: ImageBitmap? get() = if (shown >= 0) images[shown] else null
    val cellPx: Int get() = if (shown >= 0) cells[shown] else 1

    fun flip(): Boolean {
        val r = ready
        if (r < 0) {
            if (pending?.isDone != false) buildAhead()
            return false
        }
        shown = r
        ready = -1
        buildAhead()
        return true
    }

    private fun buildAhead() {
        val a = area ?: return
        val slot = (shown + 1).mod(3)
        pending = runCatching { builder.submit { if (build(slot, a)) ready = slot } }.getOrNull()
    }

    private fun build(slot: Int, a: LumenCodeArea): Boolean {
        val f = runCatching { sender.frame(a) }.getOrNull() ?: return false
        val (w, h) = f.width.toInt() to f.height.toInt()
        var b = bitmaps[slot]
        if (b == null || b.width != w || b.height != h) {
            b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            bitmaps[slot] = b
            images[slot] = b.asImageBitmap()
        }
        // ARGB_8888 holds its pixels as R, G, B, A bytes: the core's order
        b.copyPixelsFromBuffer(ByteBuffer.wrap(f.rgba))
        cells[slot] = f.cellPx.toInt()
        fps = f.fps
        return true
    }

    fun release() {
        builder.shutdownNow()
    }
}
