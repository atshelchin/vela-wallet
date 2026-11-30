package app.getvela.wallet.feature.scan

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.SystemClock
import androidx.core.content.ContextCompat
import app.getvela.wallet.BuildConfig
import java.io.DataInputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.concurrent.thread
import uniffi.vela_core_uniffi.LumenCameraFrame
import uniffi.vela_core_uniffi.LumenCameraPlanes
import uniffi.vela_core_uniffi.LumenPlane
import uniffi.vela_core_uniffi.LumenReceiver
import uniffi.vela_core_uniffi.lumenCameraAbilitiesUnknown
import uniffi.vela_core_uniffi.signthisCameraReceiver

/**
 * DEBUG ONLY. An emulator has no camera to point at a computer's screen, so a
 * harness gives the filming screen its frames from a file, and measures what
 * a frame costs:
 *
 *     adb shell am broadcast -a app.getvela.wallet.debug.LUMEN_FEED -p app.getvela.wallet --es file lumen-frames.bin [--ei fps 30]
 *     adb shell am broadcast -a app.getvela.wallet.debug.LUMEN_BENCH -p app.getvela.wallet
 *
 * `LUMEN_FEED` plays `files/<file>` (per frame: little-endian u32 width,
 * height, rotation, u64 time; then the Y, Cb and Cr planes, I420 — what
 * `rust/scripts/lumen-crosscheck.mjs` writes) into the camera on screen,
 * through the same `LumenReceiver.read` and the same judgement of each file
 * as the camera's own frames; while it plays the camera's frames are dropped.
 * It moves a code on screen on to its filming screen first ([onFeed]).
 * `LUMEN_BENCH` times frames of four sizes through the copy and the core
 * (logcat `VelaLumen`). `CLIP` sets or reads the clipboard for a paste
 * harness (`--es file x` / `--es dump x`, in `files/`). A release build
 * registers none of them.
 */
object LumenDebugFeed {
    const val FEED = "app.getvela.wallet.debug.LUMEN_FEED"
    const val BENCH = "app.getvela.wallet.debug.LUMEN_BENCH"
    const val CLIP = "app.getvela.wallet.debug.CLIP"

    @Volatile private var camera: LumenCamera? = null
    @Volatile var feeding: Boolean = false
        private set

    /** What a feed does first: the signer's code moves on to its filming screen. Set by the app. */
    @Volatile var onFeed: () -> Unit = {}

    private var registered = false

    fun register(context: Context) {
        if (!BuildConfig.DEBUG || registered) return
        registered = true
        val app = context.applicationContext
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(c: Context, intent: Intent) {
                when (intent.action) {
                    FEED -> {
                        val name = intent.getStringExtra("file") ?: return
                        val fps = intent.getIntExtra("fps", 30).coerceIn(1, 120)
                        play(File(app.filesDir, name), fps)
                    }
                    BENCH -> thread(name = "vela-lumen-bench") { bench() }
                    CLIP -> clip(c, intent)
                }
            }
        }
        val filter = IntentFilter().apply { addAction(FEED); addAction(BENCH); addAction(CLIP) }
        ContextCompat.registerReceiver(app, receiver, filter, ContextCompat.RECEIVER_EXPORTED)
    }

    fun attach(c: LumenCamera) {
        if (BuildConfig.DEBUG) camera = c
    }

    fun detach(c: LumenCamera) {
        if (camera === c) camera = null
    }

    fun log(line: String) {
        if (BuildConfig.DEBUG) runCatching { android.util.Log.d("VelaLumen", line) }
    }

    // -- timing of the camera's own frames ----------------------------------

    private var frames = 0
    private var copyNs = 0L
    private var readNs = 0L

    /** One frame: its copy and its read; once every 30, a line with the core's own scan time beside them. */
    fun timed(receiver: LumenReceiver, width: Int, height: Int, copy: Long, read: Long) {
        if (!BuildConfig.DEBUG) return
        frames++
        copyNs += copy
        readNs += read
        if (frames % 30 == 0) {
            val r = receiver.report()
            log(
                "frames ${width}x$height: copy %.2f ms, read %.2f ms (the core's scan %.2f ms mean, %.2f max), located ${r.located}/${r.scans}, cell %.1f px, %d/%d".format(
                    java.util.Locale.ROOT, copyNs / 30e6, readNs / 30e6, r.scanMsMean, r.scanMsMax, r.cellPx, r.received.toInt(), r.needed.toInt(),
                ),
            )
            copyNs = 0
            readNs = 0
        }
    }

    // -- a feed --------------------------------------------------------------

    private fun play(file: File, fps: Int) {
        if (!BuildConfig.DEBUG) return
        thread(name = "vela-lumen-feed") {
            if (!file.exists()) {
                log("feed: no ${file.name}")
                return@thread
            }
            log("feed: ${file.name} at $fps a second")
            runCatching { onFeed() }
            val until = SystemClock.elapsedRealtime() + 10_000
            while (camera == null && SystemClock.elapsedRealtime() < until) Thread.sleep(100)
            val target = camera ?: run {
                log("feed: no camera on screen")
                return@thread
            }
            feeding = true
            var n = 0
            try {
                val start = SystemClock.elapsedRealtime()
                // one frame at a time: a frame is read before the next is taken from the file
                forEachFrame(file) { frame ->
                    if (camera !== target) return@forEachFrame false
                    target.feed(frame.copy(timeMs = (start + n * 1000L / fps).toULong()))
                    n++
                    val due = start + n * 1000L / fps
                    val now = SystemClock.elapsedRealtime()
                    if (due > now) Thread.sleep(due - now)
                    true
                }
            } catch (error: Exception) {
                log("feed: stopped at frame $n: ${error.message}")
            } finally {
                feeding = false
            }
            log("feed: done, $n frames")
        }
    }

    private fun forEachFrame(file: File, each: (LumenCameraFrame) -> Boolean) {
        DataInputStream(file.inputStream().buffered(1 shl 20)).use { input ->
            val head = ByteArray(20)
            while (true) {
                try {
                    input.readFully(head)
                } catch (end: java.io.EOFException) {
                    break
                }
                val b = ByteBuffer.wrap(head).order(ByteOrder.LITTLE_ENDIAN)
                val w = b.getInt(0)
                val h = b.getInt(4)
                val rotation = b.getInt(8)
                val time = b.getLong(12)
                val cw = (w + 1) / 2
                val ch = (h + 1) / 2
                val y = ByteArray(w * h).also(input::readFully)
                val u = ByteArray(cw * ch).also(input::readFully)
                val v = ByteArray(cw * ch).also(input::readFully)
                val frame = LumenCameraFrame(
                    width = w.toUInt(), height = h.toUInt(),
                    y = LumenPlane(y, w.toUInt(), 1u), u = LumenPlane(u, cw.toUInt(), 1u), v = LumenPlane(v, cw.toUInt(), 1u),
                    rotation = rotation.toUInt(), timeMs = time.toULong(), exposureNs = 0uL, iso = 0u,
                )
                if (!each(frame)) break
            }
        }
    }

    // -- the clipboard, for a harness that has no hands --------------------------

    /** `CLIP --es file x`: the clipboard set to `files/x`; `CLIP --es dump x`: the clipboard written to `files/x`. */
    private fun clip(context: Context, intent: Intent) {
        val clipboard = context.getSystemService(android.content.ClipboardManager::class.java) ?: return
        intent.getStringExtra("file")?.let { name ->
            val text = runCatching { File(context.filesDir, name).readText() }.getOrNull() ?: return
            clipboard.setPrimaryClip(android.content.ClipData.newPlainText("harness", text))
            log("clip: set from $name (${text.length} chars)")
        }
        intent.getStringExtra("dump")?.let { name ->
            val text = clipboard.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(context)?.toString().orEmpty()
            runCatching { File(context.filesDir, name).writeText(text) }
            log("clip: written to $name (${text.length} chars)")
        }
    }

    // -- what a frame costs ----------------------------------------------------

    /**
     * Frames of 1280 × 720, 1920 × 1080 and 1920 × 1440 as CameraX hands them over (direct
     * buffers, Cb and Cr interleaved at a pixel stride of 2), read two ways: copied (the three
     * planes into arrays, then `read`) and in place (`readPlanes`, their addresses), each beside
     * the core's own time for the scan. The difference is what crossing costs.
     */
    private fun bench() {
        val noise = java.util.Random(7)
        for ((w, h) in listOf(1280 to 720, 1920 to 1080, 1920 to 1440)) {
            val ySize = w * h
            val cSize = w * h / 2 - 1
            val yBuf = ByteBuffer.allocateDirect(ySize)
            val chroma = ByteBuffer.allocateDirect(w * h / 2)
            val bytes = ByteArray(ySize).also(noise::nextBytes)
            yBuf.put(bytes).rewind()
            chroma.put(bytes, 0, w * h / 2).rewind()
            val receiver = signthisCameraReceiver(lumenCameraAbilitiesUnknown())
            var copy = 0L
            var read = 0L
            val n = 40
            val yArr = ByteArray(ySize)
            val uArr = ByteArray(cSize)
            val vArr = ByteArray(cSize)
            for (i in 0 until n + 5) {
                val t0 = SystemClock.elapsedRealtimeNanos()
                yBuf.duplicate().get(yArr)
                val cb = chroma.duplicate()
                cb.position(1)
                cb.get(uArr, 0, cSize)
                val cr = chroma.duplicate()
                cr.get(vArr, 0, cSize)
                val frame = LumenCameraFrame(
                    width = w.toUInt(), height = h.toUInt(),
                    y = LumenPlane(yArr, w.toUInt(), 1u),
                    u = LumenPlane(uArr, w.toUInt(), 2u),
                    v = LumenPlane(vArr, w.toUInt(), 2u),
                    rotation = 90u, timeMs = (i * 33L).toULong(), exposureNs = 0uL, iso = 0u,
                )
                val t1 = SystemClock.elapsedRealtimeNanos()
                receiver.read(frame)
                val t2 = SystemClock.elapsedRealtimeNanos()
                if (i >= 5) {
                    copy += t1 - t0
                    read += t2 - t1
                }
            }
            val r = receiver.report()
            receiver.destroy()
            // the same frames read in place: their direct buffers' addresses
            val inPlace = signthisCameraReceiver(lumenCameraAbilitiesUnknown())
            var place = 0L
            val uBuf = chroma.duplicate().also { it.position(1) }.slice()
            for (i in 0 until n + 5) {
                val t1 = SystemClock.elapsedRealtimeNanos()
                inPlace.readPlanes(
                    LumenCameraPlanes(
                        width = w.toUInt(), height = h.toUInt(),
                        y = LumenCamera.planeAt(yBuf, w, 1),
                        u = LumenCamera.planeAt(uBuf, w, 2).let { it.copy(len = cSize.toULong()) },
                        v = LumenCamera.planeAt(chroma, w, 2).let { it.copy(len = cSize.toULong()) },
                        rotation = 90u, timeMs = (i * 33L).toULong(), exposureNs = 0uL, iso = 0u,
                    ),
                )
                if (i >= 5) place += SystemClock.elapsedRealtimeNanos() - t1
            }
            val rp = inPlace.report()
            inPlace.destroy()
            log(
                ("bench ${w}x$h (%.1f MB a frame): copied: copy %.2f ms + read %.2f ms, of which the core's scan %.2f ms; " +
                    "in place: read %.2f ms, of which the core's scan %.2f ms").format(
                    java.util.Locale.ROOT, (ySize + 2.0 * cSize) / 1e6, copy / n / 1e6, read / n / 1e6, r.scanMsMean, place / n / 1e6, rp.scanMsMean,
                ),
            )
        }
    }
}
