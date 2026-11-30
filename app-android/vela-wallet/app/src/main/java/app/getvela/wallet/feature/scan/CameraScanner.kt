package app.getvela.wallet.feature.scan

import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CaptureRequest
import android.hardware.camera2.CaptureResult
import android.hardware.camera2.TotalCaptureResult
import android.os.SystemClock
import android.util.Range
import android.util.Size
import androidx.annotation.OptIn
import androidx.camera.camera2.interop.Camera2CameraControl
import androidx.camera.camera2.interop.Camera2CameraInfo
import androidx.camera.camera2.interop.Camera2Interop
import androidx.camera.camera2.interop.CaptureRequestOptions
import androidx.camera.camera2.interop.ExperimentalCamera2Interop
import androidx.camera.core.Camera
import androidx.camera.core.CameraInfo
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceOrientedMeteringPointFactory
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionFilter
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import app.getvela.wallet.BuildConfig
import app.getvela.wallet.core.diagnostics.VelaLog
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.min
import uniffi.vela_core_uniffi.LumenCameraAbilities
import uniffi.vela_core_uniffi.LumenCameraFrame
import uniffi.vela_core_uniffi.LumenCameraPlanes
import uniffi.vela_core_uniffi.LumenExposure
import uniffi.vela_core_uniffi.LumenPlaneAt
import uniffi.vela_core_uniffi.LumenReading
import uniffi.vela_core_uniffi.LumenReceiver

/**
 * The camera behind the scanner's brackets (spec 046 D4): a CameraX preview
 * and one analysis stream on a single executor, every frame handed to
 * [QrDecoder]; the first hit is reported once and the analysis stops.
 * `onUnavailable` fires when the camera cannot be opened (another app has it,
 * no camera at all) — the photo path still works then.
 *
 * **This is the one place a camera is started**, so it is the one place that
 * refuses to: in a gallery, board, preview or developer-route session
 * ([ScanCamera.fixtureOnly]) it draws [ScanFixtureFrame] and returns before
 * any of the camera API is touched — a sweep of the boards must never
 * photograph the person at the machine.
 */
@Composable
fun CameraScanner(
    torch: Boolean,
    onDecoded: (String) -> Unit,
    onUnavailable: () -> Unit,
    modifier: Modifier = Modifier,
    /** Spec 048: which camera — 翻转 rebinds to the other one when the device has it. */
    lensFacing: Int = CameraSelector.LENS_FACING_BACK,
) {
    if (ScanCamera.fixtureOnly(inspection = LocalInspectionMode.current)) {
        ScanFixtureFrame(modifier)
        return
    }
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val decoded = rememberUpdatedState(onDecoded)
    val unavailable = rememberUpdatedState(onUnavailable)
    val previewView = remember { PreviewView(context).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE } }
    val executor = remember { Executors.newSingleThreadExecutor() }
    val reported = remember { AtomicBoolean(false) }
    var camera by remember { mutableStateOf<Camera?>(null) }
    var provider by remember { mutableStateOf<ProcessCameraProvider?>(null) }

    LaunchedEffect(lensFacing) {
        // Counted, so a test can show a fixture session never gets here.
        ScanCamera.starts.incrementAndGet()
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            val cameraProvider = runCatching { future.get() }.getOrNull()
            if (cameraProvider == null) {
                unavailable.value(); return@addListener
            }
            val preview = Preview.Builder().build().also { it.surfaceProvider = previewView.surfaceProvider }
            val analysis = ImageAnalysis.Builder()
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build()
            analysis.setAnalyzer(executor) { image ->
                try {
                    if (!reported.get()) {
                        val plane = image.planes[0]
                        val buffer = plane.buffer
                        val bytes = ByteArray(buffer.remaining()).also { buffer.get(it) }
                        val text = QrDecoder.decodeYuv(bytes, image.width, image.height, plane.rowStride)
                        if (text != null && reported.compareAndSet(false, true)) {
                            ContextCompat.getMainExecutor(context).execute { decoded.value(text) }
                        }
                    }
                } finally {
                    image.close()
                }
            }
            try {
                cameraProvider.unbindAll()
                val wanted = CameraSelector.Builder().requireLensFacing(lensFacing).build()
                val selector = if (runCatching { cameraProvider.hasCamera(wanted) }.getOrDefault(false)) wanted else CameraSelector.DEFAULT_BACK_CAMERA
                camera = cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview, analysis)
                provider = cameraProvider
            } catch (error: Exception) {
                VelaLog.failure("scan.camera", "bind failed", error)
                unavailable.value()
            }
        }, ContextCompat.getMainExecutor(context))
    }
    LaunchedEffect(torch, camera) { camera?.cameraControl?.enableTorch(torch) }
    DisposableEffect(Unit) {
        onDispose {
            runCatching { provider?.unbindAll() }
            executor.shutdown()
        }
    }
    AndroidView(factory = { previewView }, modifier = modifier)
}

// ---------------------------------------------------------------------------
// The camera for a Lumen Code (spec 110 S3). Here, in the one file that starts a
// camera, behind the same gate (ScanCameraGateTest).
// ---------------------------------------------------------------------------

/*
 * The camera for reading a Lumen Code (spec 110 S3: SignThis's answer on a
 * computer's screen). The scanner's camera (CameraScanner: a CameraX preview
 * and one analysis stream, the same fixture gate) with what a code on a
 * screen needs, as AirKeys films one:
 *
 * - **Frames** in Y′CbCr 4:2:0, as large as the camera gives at 30 frames a
 *   second up to 1920 × 1440 ([rank]): a laptop's code (SignThis's low
 *   density, about 220 cells on its long side) needs about six camera pixels
 *   a cell, and the phone held upright puts the code's long side on the
 *   picture's short side. The core reads each frame's three planes where
 *   CameraX keeps them (`LumenReceiver.readPlanes`, their direct buffers'
 *   addresses, the image open until the call returns) and only the part
 *   around the code. Copied into the call instead, a 1920 × 1080 frame cost
 *   an emulator 42 ms of crossing (uniffi lifts a byte array a byte at a
 *   time) beside a scan of 13 ms; in place, under 1 ms.
 * - **Exposure, focus, frame rate** are the core's call
 *   (`LumenReceiver.cameraControl`, AirKeys' steering): the exposure held
 *   short while a code is in view, the focus held on it, both given back
 *   when it goes.
 *
 * The camera runs only while this composable is on screen (B28): it is
 * started when it enters and unbound when it leaves.
 */

@OptIn(ExperimentalCamera2Interop::class)
@Composable
fun LumenCameraView(
    receiver: LumenReceiver,
    onReading: (LumenReading) -> Unit,
    onUnavailable: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (ScanCamera.fixtureOnly(inspection = LocalInspectionMode.current)) {
        ScanFixtureFrame(modifier)
        return
    }
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val reading = rememberUpdatedState(onReading)
    val unavailable = rememberUpdatedState(onUnavailable)
    val previewView = remember {
        PreviewView(context).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
        }
    }
    val camera = remember(receiver) {
        LumenCamera(receiver) { r -> ContextCompat.getMainExecutor(context).execute { reading.value(r) } }
    }
    DisposableEffect(camera) {
        ScanCamera.starts.incrementAndGet()
        camera.start(context, lifecycleOwner, previewView) { unavailable.value() }
        onDispose { camera.stop() }
    }
    AndroidView(factory = { previewView }, modifier = modifier)
}

/**
 * One time the camera is open for a code. The analysis thread copies each
 * frame's planes and reads them in the core; after each frame it sets what
 * the core wants of the camera.
 */
@OptIn(ExperimentalCamera2Interop::class)
class LumenCamera(
    private val receiver: LumenReceiver,
    private val onReading: (LumenReading) -> Unit,
) {
    private val worker = Executors.newSingleThreadExecutor { r -> Thread(r, "vela-lumen-camera") }
    private var provider: ProcessCameraProvider? = null
    @Volatile private var camera: Camera? = null
    @Volatile private var analysis: ImageAnalysis? = null
    @Volatile private var stopped = false

    // what the last capture result said (the session's callback thread)
    @Volatile private var exposureNs = 0L
    @Volatile private var iso = 0

    private var abilities: LumenCameraAbilities? = null
    private var ranges: List<Range<Int>> = emptyList()
    private var applied: Pair<LumenExposure, Int>? = null
    private var compensation = 0
    private var focusTurn = 0u

    private val captured = object : CameraCaptureSession.CaptureCallback() {
        override fun onCaptureCompleted(session: CameraCaptureSession, request: CaptureRequest, result: TotalCaptureResult) {
            result.get(CaptureResult.SENSOR_EXPOSURE_TIME)?.let { exposureNs = it }
            result.get(CaptureResult.SENSOR_SENSITIVITY)?.let { iso = it }
        }
    }

    fun start(context: android.content.Context, owner: androidx.lifecycle.LifecycleOwner, view: PreviewView, onError: () -> Unit) {
        LumenDebugFeed.attach(this)
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            if (stopped) return@addListener
            try {
                val p = future.get()
                provider = p
                val info = CameraSelector.DEFAULT_BACK_CAMERA.filter(p.availableCameraInfos).firstOrNull()
                    ?: throw IllegalStateException("no back camera")
                val c2 = Camera2CameraInfo.from(info)
                val map = runCatching { c2.getCameraCharacteristic(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP) }.getOrNull()
                ranges = runCatching { c2.getCameraCharacteristic(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES)?.toList() }.getOrNull().orEmpty()
                val sizes = map?.getOutputSizes(android.graphics.ImageFormat.YUV_420_888)?.toList().orEmpty()
                val ranked = rank(sizes) { s -> runCatching { map?.getOutputMinFrameDuration(android.graphics.ImageFormat.YUV_420_888, s) }.getOrNull() ?: 0L }
                bind(p, owner, view, info, ranked)
            } catch (error: Exception) {
                VelaLog.failure("lumen.camera", "start failed", error)
                onError()
            }
        }, ContextCompat.getMainExecutor(context))
    }

    @Suppress("DEPRECATION")
    private fun bind(p: ProcessCameraProvider, owner: androidx.lifecycle.LifecycleOwner, view: PreviewView, info: CameraInfo, ranked: List<Size>) {
        val steady = rangeFor(30)
        val shape = ranked.firstOrNull()?.let { if (ratioOf(it) > 1.55) androidx.camera.core.AspectRatio.RATIO_16_9 else androidx.camera.core.AspectRatio.RATIO_4_3 }
            ?: androidx.camera.core.AspectRatio.RATIO_4_3
        val ratio = AspectRatioStrategy(shape, AspectRatioStrategy.FALLBACK_RULE_AUTO)
        val preview = Preview.Builder()
            .setResolutionSelector(ResolutionSelector.Builder().setAspectRatioStrategy(ratio).build())
            .also { b -> steady?.let { Camera2Interop.Extender(b).setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, it) } }
            .build()
        preview.surfaceProvider = view.surfaceProvider
        val selector = ResolutionSelector.Builder().setAspectRatioStrategy(ratio)
        if (ranked.isNotEmpty()) {
            selector.setResolutionFilter(ResolutionFilter { sizes, _ -> ranked.filter { it in sizes } + sizes.filter { it !in ranked } })
        }
        val use = ImageAnalysis.Builder()
            .setResolutionSelector(selector.build())
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .also { b ->
                steady?.let { Camera2Interop.Extender(b).setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, it) }
                Camera2Interop.Extender(b).setSessionCaptureCallback(captured)
            }
            .build()
        use.setAnalyzer(worker) { image -> image.use { analyse(it) } }
        p.unbindAll()
        val cam = p.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, preview, use)
        camera = cam
        analysis = use
        val a = abilitiesOf(info, steady)
        abilities = a
        receiver.cameraOpened(a)
        LumenDebugFeed.log("camera: analysis ${use.resolutionInfo?.resolution}, steady $steady, manual ${a.manual}")
    }

    private fun rangeFor(fps: Int): Range<Int>? =
        ranges.firstOrNull { it.lower == fps && it.upper == fps } ?: ranges.filter { it.upper == fps }.maxByOrNull { it.lower }

    @OptIn(ExperimentalCamera2Interop::class)
    private fun abilitiesOf(info: CameraInfo, steady: Range<Int>?): LumenCameraAbilities {
        val c2 = Camera2CameraInfo.from(info)
        val caps = runCatching { c2.getCameraCharacteristic(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES) }.getOrNull()
        val isoRange = runCatching { c2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE) }.getOrNull()
        val expRange = runCatching { c2.getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE) }.getOrNull()
        val ex = info.exposureState
        return LumenCameraAbilities(
            manual = caps?.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR) == true && isoRange != null && expRange != null,
            isoMin = (isoRange?.lower ?: 100).toUInt(),
            isoMax = (isoRange?.upper ?: 800).toUInt(),
            exposureMinNs = (expRange?.lower ?: 100_000L).toULong(),
            exposureMaxNs = (expRange?.upper ?: 33_000_000L).toULong(),
            fps = (steady?.upper ?: 30).toUInt(),
            fastFps = 0u,
            evStep = if (ex.isExposureCompensationSupported) ex.exposureCompensationStep.toFloat() else 0f,
            evMin = ex.exposureCompensationRange.lower,
            evMax = ex.exposureCompensationRange.upper,
        )
    }

    private fun analyse(image: ImageProxy) {
        // A debug build's frames from a file stand in for the camera's while they play.
        if (LumenDebugFeed.feeding) return
        val pl = image.planes
        val t0 = SystemClock.elapsedRealtimeNanos()
        // Read where they lie: the image stays open until this call returns.
        val frame = LumenCameraPlanes(
            width = image.width.toUInt(),
            height = image.height.toUInt(),
            y = at(pl[0]),
            u = at(pl[1]),
            v = at(pl[2]),
            rotation = image.imageInfo.rotationDegrees.toUInt(),
            timeMs = (image.imageInfo.timestamp / 1_000_000).toULong(),
            exposureNs = exposureNs.toULong(),
            iso = iso.toUInt(),
        )
        val t1 = SystemClock.elapsedRealtimeNanos()
        val result = runCatching { receiver.readPlanes(frame) }.getOrNull() ?: return
        LumenDebugFeed.timed(receiver, image.width, image.height, t1 - t0, SystemClock.elapsedRealtimeNanos() - t1)
        onReading(result)
        runCatching { steer() }
    }

    /** A plane where it lies: its direct buffer's address and size. */
    private fun at(plane: ImageProxy.PlaneProxy): LumenPlaneAt = planeAt(plane.buffer, plane.rowStride, plane.pixelStride)

    /** Applies what the core wants of the camera, where it changed. */
    private fun steer() {
        val cam = camera ?: return
        val a = abilities ?: return
        val core = receiver.cameraControl()
        val fps = core.fps.toInt()
        val exposure = core.exposure
        if (BuildConfig.DEBUG) receiver.cameraEvents().forEach { LumenDebugFeed.log(it) }
        if (applied != exposure to fps) {
            applied = exposure to fps
            val b = CaptureRequestOptions.Builder()
            (rangeFor(fps) ?: rangeFor(a.fps.toInt()))?.let { b.setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, it) }
            if (exposure is LumenExposure.Manual) {
                b.setCaptureRequestOption(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_OFF)
                b.setCaptureRequestOption(CaptureRequest.SENSOR_EXPOSURE_TIME, exposure.exposureNs.toLong())
                b.setCaptureRequestOption(CaptureRequest.SENSOR_SENSITIVITY, exposure.iso.toInt())
                b.setCaptureRequestOption(CaptureRequest.SENSOR_FRAME_DURATION, exposure.frameNs.toLong())
            }
            val done = Camera2CameraControl.from(cam.cameraControl).setCaptureRequestOptions(b.build())
            if (exposure is LumenExposure.Manual) {
                done.addListener({
                    val failure = runCatching { done.get() }.exceptionOrNull() ?: return@addListener
                    val cause = (failure as? java.util.concurrent.ExecutionException)?.cause ?: failure
                    if (cause is androidx.camera.core.CameraControl.OperationCanceledException || cause is java.util.concurrent.CancellationException) return@addListener
                    // refused: the camera keeps its own exposure from now on
                    receiver.cameraOpened(a.copy(manual = false).also { abilities = it })
                }, worker)
            }
        }
        val ev = (exposure as? LumenExposure.Auto)?.compensation ?: compensation
        if (ev != compensation) {
            compensation = ev
            runCatching { cam.cameraControl.setExposureCompensationIndex(ev) }
        }
        if (core.focusTurn != focusTurn) {
            focusTurn = core.focusTurn
            val at = core.focus
            val use = analysis
            if (at != null && use != null) {
                val point = SurfaceOrientedMeteringPointFactory(1f, 1f, use).createPoint(at.x, at.y, 0.25f)
                runCatching { cam.cameraControl.startFocusAndMetering(FocusMeteringAction.Builder(point, FocusMeteringAction.FLAG_AF).disableAutoCancel().build()) }
            } else {
                runCatching { cam.cameraControl.cancelFocusAndMetering() }
            }
        }
    }

    /** A debug build's frame from a file, read as a camera frame would be. */
    internal fun feed(frame: LumenCameraFrame) {
        if (stopped) return
        runCatching { worker.submit { feedNow(frame) }.get() }
    }

    private fun feedNow(frame: LumenCameraFrame) {
        run {
            if (stopped) return
            val t1 = SystemClock.elapsedRealtimeNanos()
            val result = runCatching { receiver.read(frame) }.getOrNull() ?: return
            LumenDebugFeed.timed(receiver, frame.width.toInt(), frame.height.toInt(), 0L, SystemClock.elapsedRealtimeNanos() - t1)
            onReading(result)
        }
    }

    fun stop() {
        stopped = true
        LumenDebugFeed.detach(this)
        analysis?.clearAnalyzer()
        camera?.let { runCatching { Camera2CameraControl.from(it.cameraControl).clearCaptureRequestOptions() } }
        runCatching { provider?.unbindAll() }
        provider = null
        camera = null
        worker.shutdown()
    }

    companion object {
        /**
         * The frame sizes to ask for, best first: Y′CbCr at 30 frames a second or more, shapes
         * from 4:3 to 16:9, the short side at least 720 and the frame at most 1920 × 1440
         * (2.8 megapixels): the largest short side first. More would cost a larger copy a frame
         * for cells the core scales down anyway (AirKeys asks for up to nine megapixels and
         * reads them in place).
         */
        fun rank(sizes: List<Size>, minFrameNs: (Size) -> Long): List<Size> =
            sizes.filter { s ->
                val r = ratioOf(s)
                r in 1.30..1.80 && s.width.toLong() * s.height <= 1920L * 1440L && min(s.width, s.height) >= 720 && minFrameNs(s) <= 33_400_000L
            }.sortedWith(compareByDescending<Size> { min(it.width, it.height) }.thenBy { it.width.toLong() * it.height })

        fun ratioOf(s: Size): Double = max(s.width, s.height).toDouble() / min(s.width, s.height)

        /** A direct buffer's memory, as the core reads it in place (JNA, which the core's bindings load anyway). */
        fun planeAt(buffer: ByteBuffer, rowStride: Int, pixelStride: Int): LumenPlaneAt = LumenPlaneAt(
            address = com.sun.jna.Pointer.nativeValue(com.sun.jna.Native.getDirectBufferPointer(buffer)).toULong(),
            len = buffer.capacity().toULong(),
            rowStride = rowStride.toUInt(),
            pixelStride = pixelStride.toUInt(),
        )
    }
}
