package app.getvela.wallet.feature.signing.signthis

import app.getvela.wallet.BuildConfig
import app.getvela.wallet.core.diagnostics.VelaLog
import app.getvela.wallet.core.i18n.VelaStrings
import app.getvela.wallet.feature.onboarding.core.FailureKind
import app.getvela.wallet.feature.signing.core.PageFailure
import app.getvela.wallet.feature.signing.trustedsigner.SignerPageChecks
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import uniffi.vela_core_uniffi.LumenSender
import uniffi.vela_core_uniffi.SignThisCameraCode
import uniffi.vela_core_uniffi.SignThisCeremonyOutcome
import uniffi.vela_core_uniffi.SignThisFilmed
import uniffi.vela_core_uniffi.SignThisKept
import uniffi.vela_core_uniffi.SignThisLaunch
import uniffi.vela_core_uniffi.SignThisObservation
import uniffi.vela_core_uniffi.SignThisOutcome
import uniffi.vela_core_uniffi.SignThisPasted
import uniffi.vela_core_uniffi.SignThisRefusal
import uniffi.vela_core_uniffi.SignThisReminder
import uniffi.vela_core_uniffi.SignerIntegrityLine
import uniffi.vela_core_uniffi.SignerIntegrityState
import uniffi.vela_core_uniffi.SignerRegistryDeployment
import uniffi.vela_core_uniffi.TrustedSignerApprovalInput
import uniffi.vela_core_uniffi.TrustedSignerInput
import uniffi.vela_core_uniffi.UserOpDraft
import uniffi.vela_core_uniffi.WalletKeyRecord
import uniffi.vela_core_uniffi.WebAuthnAssertion
import uniffi.vela_core_uniffi.signerPageCheckHeaders
import uniffi.vela_core_uniffi.signerPageHash
import uniffi.vela_core_uniffi.signthisAccept
import uniffi.vela_core_uniffi.signthisAcceptCreate
import uniffi.vela_core_uniffi.signthisAcceptDiscovery
import uniffi.vela_core_uniffi.signthisAcceptMemberProof
import uniffi.vela_core_uniffi.signthisApprovalRequest
import uniffi.vela_core_uniffi.signthisCameraSender
import uniffi.vela_core_uniffi.signthisCeremonyLineKey
import uniffi.vela_core_uniffi.signthisCeremonyRequest
import uniffi.vela_core_uniffi.signthisIsAnswerLink
import uniffi.vela_core_uniffi.signthisLaunch
import uniffi.vela_core_uniffi.signthisPasteRequestText
import uniffi.vela_core_uniffi.signthisReadCameraAnswer
import uniffi.vela_core_uniffi.signthisReadPasteAnswer
import uniffi.vela_core_uniffi.signthisReadAnswerLink
import uniffi.vela_core_uniffi.signthisReminder
import uniffi.vela_core_uniffi.signthisSignatureRequest
import uniffi.vela_core_uniffi.signthisTryReport
import uniffi.vela_core_uniffi.signthisWebAdmit
import uniffi.vela_core_uniffi.signthisWebCheckUrl

/*
 * Spec 110 I1 on Android: every signature and every passkey ceremony of a
 * `getvela.app` account goes to SignThis's web deployment
 * (`https://signthis.getvela.app`, the version the core pins) by the URL
 * channel (SignThis CHANNELS §1), in a Custom Tab, and the answer comes back
 * on `signthis-vela://sign-result?r=…` (SignResultActivity). A custom scheme
 * needs no domain bound to the app (D2).
 *
 * What is the core's, and only the core's (`signthis_bridge.rs`): the request
 * (`signthisSignatureRequest`, `signthisApprovalRequest`,
 * `signthisCeremonyRequest` — a request whose `expect` is not the digest this
 * app signs with the answer is never built), whether the page this phone
 * fetched opens (`signthisWebAdmit`), the address (`signthisLaunch`: the
 * checked page with the request in its fragment, or why not — not admitted,
 * or too large for an address, B12), reading the answer link
 * (`signthisReadAnswerLink`) and ruling on it (`signthisAccept…`).
 *
 * What is left here: a fetch, a clock, the pending requests by id, and the
 * Custom Tab. Nothing falls back to the app's own passkey call.
 */

// ---------------------------------------------------------------------------
// The page's check (B13)
// ---------------------------------------------------------------------------

/**
 * The phone's check of SignThis's web deployment: fetch `b/<H>/sign.html`,
 * hash it, let the core rule. One for the process, so the sheet that shows
 * the button and the signer that opens the page read the same ruling.
 *
 * **Recovery (D14).** Every check is reported to the core's log
 * (`signthisTryReport`, in memory), which alone decides whether a failure may
 * remind the person that Recovery mode exists. The log routes nothing: the
 * route is the core's, from the stored setting. "Another host the wallet
 * already talks to" is the RPC pool (B16), never the relay or the registry.
 */
object SignThisChecks {
    /** B13: a passed check opens the page in the same press for this long. */
    const val REUSE_MS = 60_000L

    /** How long a check may take before it counts as no answer. */
    const val BUDGET_MS = 10_000L

    /** One check, as the core read it. */
    data class Checked(
        /** SHA-256 hex of what came back; `null` for nothing. */
        val observed: String?,
        /** The fetch ended before its time limit. */
        val ended: Boolean,
        val atMs: Long,
        val line: SignerIntegrityLine,
    )

    data class State(
        val last: Checked? = null,
        val checking: Boolean = false,
        /** What the core said of the tries so far (D14). */
        val reminder: SignThisReminder = SignThisReminder(due = false, signthisAnswers = false),
    )

    /** One GET of [url]: the body on 200 (else `null`), and whether it ended before its limit. */
    fun interface Fetch {
        suspend fun get(url: String): Pair<ByteArray?, Boolean>
    }

    @Volatile var fetch: Fetch = Fetch { url -> httpGet(url) }
    @Volatile var clock: () -> Long = System::currentTimeMillis

    /**
     * Did a host the wallet already talks to (the RPC pool, B16) answer just
     * now? Set by the app; `false` until then (a try then never counts).
     */
    @Volatile var otherHostAnswered: suspend () -> Boolean = { false }

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val lock = Any()
    @Volatile private var running: Deferred<Checked>? = null

    /** The line a sheet draws now: "checking" while a check runs or before any. */
    fun line(state: State = _state.value): SignerIntegrityLine =
        if (state.checking || state.last == null) SignerPageChecks.CHECKING else state.last.line

    /** The last check, when it passed and is young enough to open on (B13). */
    fun passed(state: State = _state.value): Checked? {
        val last = state.last ?: return null
        val now = clock()
        return last.takeIf { it.line.opens && now >= it.atMs && now - it.atMs < REUSE_MS }
    }

    /** The last check timed out ("took too long", not "can't reach"). */
    fun slow(state: State = _state.value): Boolean =
        state.last?.let { !it.ended && !it.line.opens } ?: false

    /**
     * "The fetch-and-hash check of the page starts when the sheet opens." A
     * fresh passed check is not made again; a failed one is (B13: this is the
     * next sheet).
     */
    fun prime() {
        if (passed() != null) return
        scope.launch { runCatching { check() } }
    }

    /** "Try again" on a failed check. */
    fun recheck() {
        scope.launch { runCatching { check() } }
    }

    /** The ruling a hand-over opens on: a passed one young enough, else a check made now. */
    suspend fun ensure(): Checked = passed() ?: check()

    /** Check now — one at a time; a second asker shares the first's fetch. */
    suspend fun check(): Checked {
        val task = synchronized(lock) {
            running?.takeIf { it.isActive } ?: scope.async { run() }.also { running = it }
        }
        return task.await()
    }

    private suspend fun run(): Checked {
        _state.update { it.copy(checking = true) }
        try {
            val url = signthisWebCheckUrl()
            val (body, ended) = runCatching { fetch.get(url) }.getOrElse { null to true }
            val at = clock()
            val observed = body?.let(::signerPageHash)
            val line = signthisWebAdmit(observed, at.toULong())
            // Another host is asked only when the page could not be had: a
            // served page needs no alibi for the network.
            val other = if (line.opens) false else runCatching { otherHostAnswered() }.getOrDefault(false)
            val reminder = signthisTryReport(SignThisObservation(web = observed, ended = ended, otherHost = other), at.toULong())
            val checked = Checked(observed, ended, at, line)
            _state.update { it.copy(last = checked, reminder = reminder) }
            SignThisDebug.log("page check: ${if (line.opens) "accepted" else line.key}")
            return checked
        } finally {
            _state.update { it.copy(checking = false) }
        }
    }

    /** The reminder as it stands now (it goes stale by itself). */
    fun reminderNow(): SignThisReminder {
        val reminder = signthisReminder(clock().toULong())
        _state.update { it.copy(reminder = reminder) }
        return reminder
    }

    /** A gallery's board, or a test's: a ruling as if a check had run. Debug builds only. */
    fun setForBoard(state: State) {
        if (BuildConfig.DEBUG) _state.value = state
    }

    /**
     * One plain GET with the core's check headers (what a browser sends when
     * it navigates), no redirect followed (the shared client's rule: the page
     * fetched is the page opened), bounded in time and size.
     */
    suspend fun httpGet(url: String): Pair<ByteArray?, Boolean> = withContext(Dispatchers.IO) {
        val client = app.getvela.wallet.core.net.VelaHttp.client.newBuilder()
            .callTimeout(BUDGET_MS, java.util.concurrent.TimeUnit.MILLISECONDS)
            .retryOnConnectionFailure(true)
            .build()
        val request = okhttp3.Request.Builder().url(url).get().apply {
            signerPageCheckHeaders().forEach { header(it.name, it.value) }
            header("Cache-Control", "no-cache")
        }.build()
        try {
            client.newCall(request).execute().use { response ->
                if (response.code != 200) return@withContext null to true
                val bytes = response.body?.bytes() ?: return@withContext null to true
                if (bytes.size > SignerPageChecks.MAX_BYTES) null to true else bytes to true
            }
        } catch (timeout: java.io.InterruptedIOException) {
            null to false
        } catch (error: Exception) {
            null to true
        }
    }
}

/** The words SignThis's check is said with: checking, can't reach, took too long, not a version this wallet accepts. */
fun SignerIntegrityLine.signthisText(strings: VelaStrings, slow: Boolean): String = when (state) {
    SignerIntegrityState.CHECKING -> strings.t("componentsUi.signing.signthis.checking")
    SignerIntegrityState.MATCHES, SignerIntegrityState.TRUSTED_HERE -> strings.t("componentsUi.signing.signthis.open")
    SignerIntegrityState.COULD_NOT_CHECK ->
        strings.t(if (slow) "componentsUi.signing.signthis.slow" else "componentsUi.signing.signthis.unreachable")
    else -> strings.t("componentsUi.signing.signthis.notAccepted")
}

/**
 * The words and state of a SignThis short sheet's one button, read from the
 * page's check ([SignThisChecks]) and the core's reminder.
 */
data class SignThisGateModel(
    val opens: Boolean,
    val checking: Boolean,
    val open: String,
    val checkingText: String,
    /** What the check found, in place of the button; `null` while it opens or runs. */
    val failed: String?,
    val retry: String,
    /** D14: the reminder line, when the core says it is due. */
    val reminder: String?,
    val modeTitle: String,
) {
    companion object {
        /**
         * [channel] is the account's (`web` | `extension`). An account set to
         * the extension shows its request as a code (spec 110, "A phone and
         * the extension"): no page is opened, so its button does not wait for
         * the page's check.
         */
        fun of(state: SignThisChecks.State, strings: VelaStrings, channel: String? = null): SignThisGateModel {
            if (channel.equals("extension", ignoreCase = true)) {
                return SignThisGateModel(
                    opens = true,
                    checking = false,
                    open = strings.t(SignThisSigner.SHOW_CODE),
                    checkingText = strings.t("componentsUi.signing.signthis.checking"),
                    failed = null,
                    retry = strings.t("componentsUi.signing.signthis.retry"),
                    reminder = null,
                    modeTitle = strings.t("componentsUi.signing.signthis.modeTitle"),
                )
            }
            val line = SignThisChecks.line(state)
            val checking = line.state == SignerIntegrityState.CHECKING
            return SignThisGateModel(
                opens = line.opens,
                checking = checking,
                open = strings.t("componentsUi.signing.signthis.open"),
                checkingText = strings.t("componentsUi.signing.signthis.checking"),
                failed = if (line.opens || checking) null else line.signthisText(strings, SignThisChecks.slow(state)),
                retry = strings.t("componentsUi.signing.signthis.retry"),
                reminder = if (state.reminder.due) strings.t("componentsUi.signing.signthis.reminder") else null,
                modeTitle = strings.t("componentsUi.signing.signthis.modeTitle"),
            )
        }
    }
}

// ---------------------------------------------------------------------------
// How a hand-over ended
// ---------------------------------------------------------------------------

/** Why SignThis did not sign — each said in one sentence of its own. */
sealed interface SignThisEnd {
    /** The person declined on the page. */
    data object Declined : SignThisEnd

    /** The page's own rules said no. */
    data object Refused : SignThisEnd

    /** An answer the core would not take: another request, version, origin, key, no user verification. */
    data object Unverified : SignThisEnd

    /** The tab was given up on (Cancel), or nothing answered in time. */
    data object Closed : SignThisEnd

    /** B12: too large for an address. */
    data object TooLarge : SignThisEnd

    /** The page's check did not admit it; it never opened. */
    data class NotOpened(val line: SignerIntegrityLine) : SignThisEnd

    /** Over 64 KiB: too large to show as a code (B12's reason), and the person did not send it to the web page. */
    data object CodeTooLarge : SignThisEnd

    /** Nothing could be put on screen, or the core built no request. */
    data object Unavailable : SignThisEnd

    val key: String
        get() = when (this) {
            Declined -> "componentsUi.signing.signthis.declined"
            Refused -> "componentsUi.signing.signthis.refused"
            Unverified -> "componentsUi.signing.signthis.unverified"
            Closed -> "componentsUi.signing.signthis.closed"
            TooLarge -> "componentsUi.signing.signthis.tooLarge"
            is NotOpened, Unavailable -> "componentsUi.signing.signthis.notOpened"
            CodeTooLarge -> "componentsUi.signing.signthis.codeTooLarge"
        }

    /** The core's page-failure word for the site and the sheet; `null` is the person's own no. */
    val pageFailure: PageFailure?
        get() = when (this) {
            Declined, Closed -> null
            Refused -> PageFailure.Refused
            Unverified -> PageFailure.Mismatch
            TooLarge, is NotOpened, CodeTooLarge, Unavailable -> PageFailure.NotOpened
        }

    companion object {
        /** The core's refusal of an answer, as the sheet says it. */
        fun of(refusal: SignThisRefusal): SignThisEnd = when (refusal.code) {
            "declined" -> Declined
            "refused" -> Refused
            else -> Unverified
        }
    }
}

// ---------------------------------------------------------------------------
// The answers (CHANNELS §1, back)
// ---------------------------------------------------------------------------

/**
 * The requests this app handed over and waits on, by id. An answer link is
 * an EVENT for one of them, never a navigation: an answer for no request this
 * app is waiting on — or one the core cannot read — is dropped in silence
 * (CHANNELS §1). Whether it is the answer is decided later, by the core,
 * against the request it names.
 */
object SignThisAnswers {
    private val waiting = ConcurrentHashMap<String, CompletableDeferred<String?>>()

    /** Is [url] this app's answer link (`signthis-vela://sign-result?…`)? */
    fun isAnswerLink(url: String): Boolean = runCatching { signthisIsAnswerLink(url) }.getOrDefault(false)

    /**
     * A link the system handed the app. `true` only when it settled a request
     * this app was waiting on; this app's link for nobody, or one that does
     * not read, is dropped and answers `false`.
     */
    fun deliver(url: String): Boolean {
        if (!isAnswerLink(url)) return false
        val read = runCatching { signthisReadAnswerLink(url) }.getOrNull()
        val id = read?.id
        if (read == null || id == null) {
            SignThisDebug.log("an answer link that does not read: dropped")
            return false
        }
        val sink = waiting.remove(id)
        if (sink == null) {
            SignThisDebug.log("an answer for a request not waited on: dropped")
            return false
        }
        sink.complete(read.answer)
        return true
    }

    /** Wait for the answer to [id]; the deferred completes with `null` when the wait ends without one. */
    fun await(id: String): CompletableDeferred<String?> {
        val sink = CompletableDeferred<String?>()
        waiting.put(id, sink)?.complete(null)
        return sink
    }

    /** The wait for [id] is over without an answer; a later answer is dropped. */
    fun end(id: String) {
        waiting.remove(id)?.complete(null)
    }

    fun isWaiting(id: String): Boolean = waiting.containsKey(id)
}

// ---------------------------------------------------------------------------
// The signer
// ---------------------------------------------------------------------------

/** SignThis as the spine, the multisig shell and the onboarding machines reach it — a port, so the money path can be tested without a browser. */
interface SignThisPort {
    /** A transaction, a batch, a site's message or typed data, a multisig execution or an owner's proof, over exactly [digest], by one of [keys]. */
    suspend fun sign(
        input: TrustedSignerInput,
        draft: UserOpDraft?,
        digest: ByteArray,
        keys: List<WalletKeyRecord>,
        channel: String,
    ): SignThisSigned

    /** A multisig member's approval over exactly [digest]. */
    suspend fun approve(
        input: TrustedSignerApprovalInput,
        digest: ByteArray,
        keys: List<WalletKeyRecord>,
        channel: String,
    ): SignThisSigned

    /** A key ceremony the machine asked for ([operationJson], its wire JSON). */
    suspend fun ceremony(
        operationJson: String,
        walletName: String,
        registry: String,
        deployment: SignerRegistryDeployment?,
        memberChallenge: ByteArray?,
        memberKey: WalletKeyRecord?,
    ): SignThisCeremonyStep
}

sealed interface SignThisSigned {
    data class Accepted(val credentialIdHex: String, val assertion: WebAuthnAssertion) : SignThisSigned
    data class Failed(val end: SignThisEnd) : SignThisSigned
}

sealed interface SignThisCeremonyStep {
    /** The core's `Registration` wire JSON. */
    data class Registered(val json: String) : SignThisCeremonyStep

    /** The core's `Assertion` wire JSON. */
    data class Asserted(val json: String) : SignThisCeremonyStep

    /** Nothing made: [kind] as the machines classify it, [message] the sentence (`null` for the person's own cancel). */
    data class Failed(val kind: FailureKind, val message: String?) : SignThisCeremonyStep
}

/**
 * How one request is handed over (spec 110, "Channels, by shell" and "A phone
 * and the extension"). Each way is a request of its own, with its own id: a
 * way chosen on a wait ends that wait (a late answer is dropped) and builds a
 * new request.
 */
enum class SignThisWay {
    /** The web deployment, by the URL channel in a Custom Tab. */
    Web,

    /** Given by hand: shown as a Lumen Code for SignThis on a computer; the answer filmed. */
    Camera,

    /** Given by hand: copied as text; the answer pasted (the last resort). */
    Paste,
}

/**
 * The phone's SignThis: builds the request with the core, hands it over —
 * the checked page in a Custom Tab, or by hand: a code for SignThis on a
 * computer, or a text to paste — waits for the answer to the request's id,
 * and hands the answer to the core.
 *
 * [state] is the one card the app shows for it: a ceremony's short sheet (its
 * line and "Continue in SignThis"), the wait while the page has the request,
 * the code and the filming of the answer, the paste card. A signature from a
 * signing sheet or the send confirm draws its own wait on the web; the code,
 * the camera and paste are always this card's.
 */
class SignThisSigner(
    /** Open [url] in a Custom Tab over the app (a private one, B19); `false` when nothing is on screen to open it from. */
    private val openPage: (url: String) -> Boolean,
    /** The person's words for a corpus key. */
    private val words: (key: String) -> String,
    private val checks: SignThisChecks = SignThisChecks,
    private val answers: SignThisAnswers = SignThisAnswers,
    private val timeoutMs: Long = 5 * 60_000L,
    private val random: SecureRandom = SecureRandom(),
    private val clock: () -> Long = System::currentTimeMillis,
    /** A debug harness's: continue a ceremony's card without a tap, and leave the page to a desktop browser. */
    private val probe: () -> Probe = { Probe.None },
    /**
     * Spec 110 I2: the request the core just built for [account]'s signature
     * (its exact bytes), about to be handed over — what Elume is asked about
     * when the press armed it. Told, never awaited: it returns at once and
     * holds nothing back.
     */
    private val handed: (account: String?, request: String) -> Unit = { _, _ -> },
) : SignThisPort {

    enum class Probe { None, AutoContinue, AutoContinueNoBrowser, Camera }

    /** The card a ceremony, the code, the camera and paste are said on. */
    data class Card(
        val stage: Stage,
        /** The corpus key of the card's line. */
        val line: String,
        /** A signature's wait (drawn by the screen that asked, when it has one). */
        val forSignature: Boolean = false,
        /** [Stage.ShowCode], [Stage.Film]: the code on screen. */
        val code: LumenSender? = null,
        /** [Stage.Paste]: the request's text. */
        val text: String? = null,
        /** [Stage.Film], [Stage.Paste]: what the last thing filmed or pasted was, as a corpus key. */
        val said: String? = null,
        /** [Stage.Paste]: the request was copied. */
        val copied: Boolean = false,
        /**
         * A signature's request's `expect` (lowercase), while it is handed
         * over: what an explanation of it is drawn beside (spec 110 I2).
         */
        val expect: String? = null,
    ) {
        enum class Stage {
            /** A ceremony's line and "Continue in SignThis". */
            Ready,

            /** The page has the request. */
            Waiting,

            /** A request too large to show as a code: "Use the web page this time" or Cancel. */
            CodeTooLarge,

            /** The request as a code, for SignThis on a computer to film. */
            ShowCode,

            /** The camera, filming the answer on the computer. */
            Film,

            /** The request as text to copy, the answer to paste. */
            Paste,
        }

        /** Given by hand: drawn over everything, whoever asked. */
        val byHand: Boolean get() = stage == Stage.ShowCode || stage == Stage.Film || stage == Stage.Paste
    }

    private val _state = MutableStateFlow<Card?>(null)
    val state: StateFlow<Card?> = _state

    /** Why the last hand-over did not sign — shown until the next one starts. */
    val notice = MutableStateFlow<String?>(null)

    private val busy = Mutex()

    /** A card's question: `null` is Cancel, a way is the way chosen. */
    @Volatile private var gate: CompletableDeferred<SignThisWay?>? = null
    @Volatile private var visit: Pair<String, String>? = null

    /** The wait of one hand-over: the answer read by hand, or a way chosen instead. */
    private class Wait(val id: String) {
        /** `null`: the person cancelled. */
        val answer = CompletableDeferred<String?>()
        val switch = CompletableDeferred<SignThisWay>()
    }

    @Volatile private var wait: Wait? = null

    /** The card's "Continue in SignThis" / "Use the web page this time" (`true`) or Cancel. */
    fun answer(yes: Boolean) {
        val asked = gate
        if (asked != null) {
            asked.complete(if (yes) SignThisWay.Web else null)
            return
        }
        if (!yes) {
            wait?.answer?.complete(null)
            visit?.let { (id, _) -> answers.end(id) }
        }
    }

    /** Cancel on a wait: the same as giving the page, the code or the paste card up. */
    fun cancel() = answer(false)

    /** "Open SignThis" again, on a wait — the same address, the same request. */
    fun reopen() {
        visit?.let { (_, url) -> open(url) }
    }

    /**
     * "Use a computer instead", "Use the web page this time", "Copy and paste
     * instead": the card's question answered that way, or the wait it was
     * chosen from ended for a new request given that way.
     */
    fun use(way: SignThisWay) {
        val asked = gate
        if (asked != null) {
            asked.complete(way)
            return
        }
        wait?.switch?.complete(way)
    }

    /** "Scan the answer": the camera's screen. */
    fun scanAnswer() {
        _state.update { card -> card?.takeIf { it.stage == Card.Stage.ShowCode }?.copy(stage = Card.Stage.Film, said = null) ?: card }
    }

    /** "Show the code again". */
    fun showCodeAgain() {
        _state.update { card -> card?.takeIf { it.stage == Card.Stage.Film }?.copy(stage = Card.Stage.ShowCode, said = null) ?: card }
    }

    /**
     * A file the camera read whole (CHANNELS §3.3): the answer to the request
     * on screen is taken; anything else is said in one line and the camera
     * keeps filming.
     */
    fun filmed(name: String, bytes: ByteArray) {
        val w = wait ?: return
        when (val filmed = runCatching { signthisReadCameraAnswer(name, bytes) }.getOrNull()) {
            is SignThisFilmed.Answer ->
                if (filmed.id == w.id) {
                    w.answer.complete(filmed.answer)
                } else {
                    SignThisDebug.log("a filmed answer for another request: dropped")
                    say(OTHER_REQUEST)
                }
            else -> {
                SignThisDebug.log("a filmed file that is not the answer (${(filmed as? SignThisFilmed.Dropped)?.reason}): dropped")
                say(NOT_THE_ANSWER)
            }
        }
    }

    /** "Paste the answer", with what the clipboard held at that press. */
    fun pasted(text: String?) {
        val w = wait ?: return
        when (val read = signthisReadPasteAnswer(text.orEmpty())) {
            is SignThisPasted.Answer -> if (read.id == w.id) w.answer.complete(read.answer) else say(OTHER_REQUEST)
            SignThisPasted.NotAnAnswer -> say("componentsUi.signing.signthis.pasteNotAnswer")
            SignThisPasted.Unreadable -> say("componentsUi.signing.signthis.pasteUnreadable")
        }
    }

    /** "Copy the request" was pressed (the screen wrote the clipboard). */
    fun copied() {
        _state.update { it?.copy(copied = true, said = null) }
    }

    private fun say(key: String) {
        _state.update { card -> card?.takeIf { it.byHand }?.copy(said = key) ?: card }
    }

    val waiting: Boolean get() = _state.value?.stage == Card.Stage.Waiting

    // -- signatures ------------------------------------------------------------

    override suspend fun sign(
        input: TrustedSignerInput,
        draft: UserOpDraft?,
        digest: ByteArray,
        keys: List<WalletKeyRecord>,
        channel: String,
    ): SignThisSigned = signature(
        account = input.account,
        channel = channel,
        build = { id, ch -> signthisSignatureRequest(input, draft, id, digest, ch) },
        accept = { kept, answer -> signthisAccept(kept, answer, keys, digest) },
    )

    override suspend fun approve(
        input: TrustedSignerApprovalInput,
        digest: ByteArray,
        keys: List<WalletKeyRecord>,
        channel: String,
    ): SignThisSigned = signature(
        account = null,
        channel = channel,
        build = { id, ch -> signthisApprovalRequest(input, id, digest, ch) },
        accept = { kept, answer -> signthisAccept(kept, answer, keys, digest) },
    )

    /**
     * One signature: a request with a fresh id, handed over the account's way
     * — the web deployment, or, for an account set to the extension, by hand
     * as a code (B18) — its answer taken only by [accept]. A way chosen on a
     * wait builds a NEW request with its own id; nothing else moves one.
     */
    private suspend fun signature(
        account: String?,
        channel: String,
        build: (ByteArray, String) -> SignThisKept,
        accept: (SignThisKept, String) -> SignThisOutcome,
    ): SignThisSigned {
        if (!busy.tryLock()) return failed(SignThisEnd.Unavailable)
        try {
            notice.value = null
            val deadline = clock() + timeoutMs
            var way = if (channel.equals("extension", ignoreCase = true)) SignThisWay.Camera else SignThisWay.Web
            while (true) {
                val kept = runCatching { build(random(16), channelOf(way)) }.getOrElse { error ->
                    SignThisDebug.log("no request built: ${error.message}")
                    return failed(SignThisEnd.Unavailable)
                }
                // Spec 110 I2: beside the hand-off, never before it, never holding it.
                runCatching { handed(account, kept.request) }
                val expect = app.getvela.wallet.feature.elume.ElumeExplain.expectOf(kept.request)
                when (val handed = handOver(kept, way, Card(Card.Stage.Waiting, WAITING, forSignature = true, expect = expect), deadline)) {
                    is Handed.Switch -> way = handed.to
                    is Handed.Ended -> return failed(handed.end)
                    is Handed.Answer -> return when (val outcome = accept(kept, handed.answer)) {
                        is SignThisOutcome.Accepted -> SignThisSigned.Accepted(outcome.credentialIdHex, outcome.assertion)
                        is SignThisOutcome.Refused -> {
                            SignThisDebug.log("answer not taken: ${outcome.refusal.code} ${outcome.refusal.pageCode.orEmpty()}")
                            failed(SignThisEnd.of(outcome.refusal))
                        }
                    }
                }
            }
        } finally {
            _state.value = null
            busy.unlock()
        }
    }

    private fun failed(end: SignThisEnd): SignThisSigned.Failed {
        notice.value = words(end.key)
        return SignThisSigned.Failed(end)
    }

    // -- ceremonies --------------------------------------------------------------

    override suspend fun ceremony(
        operationJson: String,
        walletName: String,
        registry: String,
        deployment: SignerRegistryDeployment?,
        memberChallenge: ByteArray?,
        memberKey: WalletKeyRecord?,
    ): SignThisCeremonyStep {
        if (!busy.tryLock()) {
            SignThisDebug.log("a ceremony while another runs: refused")
            return SignThisCeremonyStep.Failed(FailureKind.Other, words(SignThisEnd.Unavailable.key))
        }
        try {
            notice.value = null
            val lineKey = runCatching { signthisCeremonyLineKey(operationJson) }.getOrNull() ?: CONFIRM
            // The core builds it for the web deployment; given by hand, the
            // same request is marked so (its answer may come from either
            // pinned deployment, B24). Each way is a request of its own.
            val build = { way: SignThisWay ->
                signthisCeremonyRequest(
                    operationJson, walletName, registry, deployment, memberChallenge,
                    clock().toULong(), random(8), random(16),
                ).let { if (way == SignThisWay.Web) it else it.copy(channel = BY_HAND) }
            }
            var kept = runCatching { build(SignThisWay.Web) }.getOrElse { error ->
                SignThisDebug.log("no ceremony request built: ${error.message}")
                return SignThisCeremonyStep.Failed(FailureKind.Other, words(SignThisEnd.Unavailable.key))
            }
            // The ceremony's short sheet: its line and the one button, the
            // check shown in place of the button while it has not passed;
            // a quiet "Use a computer instead" under it.
            checks.prime()
            var way = when (probe()) {
                Probe.None -> ask(Card(Card.Stage.Ready, lineKey)) ?: return SignThisCeremonyStep.Failed(FailureKind.Cancelled, null)
                Probe.Camera -> SignThisWay.Camera
                else -> SignThisWay.Web
            }
            val deadline = clock() + timeoutMs
            var first = true
            val answered: String
            while (true) {
                if (!first || way != SignThisWay.Web) {
                    kept = runCatching { build(way) }.getOrElse {
                        return SignThisCeremonyStep.Failed(FailureKind.Other, words(SignThisEnd.Unavailable.key))
                    }
                }
                first = false
                when (val handed = handOver(kept, way, Card(Card.Stage.Waiting, lineKey), deadline)) {
                    is Handed.Switch -> way = handed.to
                    is Handed.Ended -> {
                        if (handed.end == SignThisEnd.Closed || handed.end == SignThisEnd.Declined) {
                            return SignThisCeremonyStep.Failed(FailureKind.Cancelled, null)
                        }
                        return SignThisCeremonyStep.Failed(FailureKind.Other, words(handed.end.key))
                    }
                    is Handed.Answer -> {
                        answered = handed.answer
                        break
                    }
                }
            }
            val outcome = when (kept.kind) {
                "create_passkey" -> signthisAcceptCreate(kept, answered)
                "member_proof" -> {
                    if (memberKey == null || memberChallenge == null) {
                        return SignThisCeremonyStep.Failed(FailureKind.Other, words(SignThisEnd.Unverified.key))
                    }
                    signthisAcceptMemberProof(kept, answered, memberKey, memberChallenge)
                }
                else -> signthisAcceptDiscovery(kept, answered)
            }
            return when (outcome) {
                is SignThisCeremonyOutcome.Registered -> SignThisCeremonyStep.Registered(outcome.registrationJson)
                is SignThisCeremonyOutcome.Asserted -> SignThisCeremonyStep.Asserted(outcome.assertionJson)
                is SignThisCeremonyOutcome.Refused -> {
                    SignThisDebug.log("ceremony answer not taken: ${outcome.refusal.code} ${outcome.refusal.pageCode.orEmpty()}")
                    val end = SignThisEnd.of(outcome.refusal)
                    if (end == SignThisEnd.Declined) {
                        SignThisCeremonyStep.Failed(FailureKind.Cancelled, null)
                    } else {
                        SignThisCeremonyStep.Failed(FailureKind.Other, words(end.key))
                    }
                }
            }
        } finally {
            _state.value = null
            gate = null
            busy.unlock()
        }
    }

    // -- one hand-over -------------------------------------------------------------

    private sealed interface Handed {
        data class Answer(val answer: String) : Handed
        data class Ended(val end: SignThisEnd) : Handed
        data class Switch(val to: SignThisWay) : Handed
    }

    private fun channelOf(way: SignThisWay): String = if (way == SignThisWay.Web) "web" else BY_HAND

    private suspend fun handOver(kept: SignThisKept, way: SignThisWay, card: Card, deadline: Long): Handed = when (way) {
        SignThisWay.Web -> byPage(kept, card, deadline)
        SignThisWay.Camera -> byCamera(kept, card.forSignature, deadline)
        SignThisWay.Paste -> byPaste(kept, card.forSignature, deadline)
    }

    /** Until the deadline: the wait's answer, a way chosen instead, or `null` (nothing in time). */
    private suspend fun awaitHand(w: Wait, deadline: Long, linked: Deferred<String?>? = null): Handed =
        withTimeoutOrNull((deadline - clock()).coerceAtLeast(0)) {
            select<Handed> {
                w.answer.onAwait { answer -> answer?.let(Handed::Answer) ?: Handed.Ended(SignThisEnd.Closed) }
                w.switch.onAwait { Handed.Switch(it) }
                // the answer link, or its wait given up (Cancel ends it)
                linked?.onAwait { answer -> answer?.let(Handed::Answer) ?: Handed.Ended(SignThisEnd.Closed) }
            }
        } ?: Handed.Ended(SignThisEnd.Closed)

    /**
     * Open the checked page with [kept] in its address and wait for the
     * answer to its id. The page opened is the page that was checked — the
     * core builds the address over the hash this phone observed; nothing
     * opens when the check did not admit it, and nothing opens for a request
     * too large for an address.
     */
    private suspend fun byPage(kept: SignThisKept, card: Card, deadline: Long): Handed {
        val checked = checks.ensure()
        val address = when (val launch = signthisLaunch(kept, checked.observed, checked.atMs.toULong())) {
            is SignThisLaunch.Open -> launch.url
            is SignThisLaunch.NotAdmitted -> return Handed.Ended(SignThisEnd.NotOpened(launch.line))
            is SignThisLaunch.TooLarge -> {
                SignThisDebug.log("request ${kept.kind} too large for an address (${launch.fragmentBytes} bytes)")
                return Handed.Ended(SignThisEnd.TooLarge)
            }
        }
        SignThisDebug.opened(address)
        val linked = answers.await(kept.id)
        val w = Wait(kept.id).also { wait = it }
        visit = kept.id to address
        _state.value = card
        try {
            if (!open(address)) {
                answers.end(kept.id)
                return Handed.Ended(SignThisEnd.Unavailable)
            }
            return awaitHand(w, deadline, linked)
        } finally {
            answers.end(kept.id)
            visit = null
            if (wait === w) wait = null
        }
    }

    /**
     * The request as a code (CHANNELS §3.3: `signthis-request.json`, at Slow,
     * B27), for SignThis on a computer to film; the answer filmed back
     * ([filmed]). Over 64 KiB it is not shown: the card says so and offers the
     * web page this time.
     */
    private suspend fun byCamera(kept: SignThisKept, forSignature: Boolean, deadline: Long): Handed {
        val code = when (val made = runCatching { signthisCameraSender(kept, random.nextInt().toUInt()) }.getOrNull()) {
            is SignThisCameraCode.Show -> made.sender
            is SignThisCameraCode.TooLarge -> {
                SignThisDebug.log("request ${kept.kind} too large for a code (${made.bytes} bytes)")
                return when (ask(Card(Card.Stage.CodeTooLarge, SignThisEnd.CodeTooLarge.key, forSignature))) {
                    SignThisWay.Web -> Handed.Switch(SignThisWay.Web)
                    else -> Handed.Ended(SignThisEnd.CodeTooLarge)
                }
            }
            else -> return Handed.Ended(SignThisEnd.Unavailable)
        }
        val w = Wait(kept.id).also { wait = it }
        val expect = if (forSignature) app.getvela.wallet.feature.elume.ElumeExplain.expectOf(kept.request) else null
        _state.value = Card(Card.Stage.ShowCode, CODE_TITLE, forSignature, code = code, expect = expect)
        SignThisDebug.log("request ${kept.kind} shown as a code (${kept.request.length} bytes)")
        try {
            return awaitHand(w, deadline)
        } finally {
            if (wait === w) wait = null
            _state.value = null
        }
    }

    /** The request as text to copy (CHANNELS §4), the answer pasted back ([pasted]). */
    private suspend fun byPaste(kept: SignThisKept, forSignature: Boolean, deadline: Long): Handed {
        val text = runCatching { signthisPasteRequestText(kept) }.getOrNull() ?: return Handed.Ended(SignThisEnd.Unavailable)
        val w = Wait(kept.id).also { wait = it }
        _state.value = Card(Card.Stage.Paste, PASTE_TITLE, forSignature, text = text)
        try {
            return awaitHand(w, deadline)
        } finally {
            if (wait === w) wait = null
            _state.value = null
        }
    }

    private fun open(url: String): Boolean {
        // A harness's: the page is left to a desktop browser, which hands the
        // answer link back the way the system would (`am start -d`).
        if (BuildConfig.DEBUG && probe() == Probe.AutoContinueNoBrowser) return true
        return openPage(url)
    }

    /** A card's question: the way chosen, or `null` for Cancel. */
    private suspend fun ask(card: Card): SignThisWay? {
        val answer = CompletableDeferred<SignThisWay?>()
        gate = answer
        _state.value = card
        return try {
            answer.await()
        } finally {
            if (gate === answer) gate = null
            _state.value = null
        }
    }

    private fun random(count: Int): ByteArray = ByteArray(count).also(random::nextBytes)

    /** A gallery's board: a card as if a ceremony were up. Debug builds only. */
    fun showForBoard(card: Card?) {
        if (BuildConfig.DEBUG) _state.value = card
    }

    companion object {
        const val WAITING = "componentsUi.signing.signthis.waiting"
        const val CONFIRM = "componentsUi.signing.signthis.ceremonyConfirm"
        const val SHOW_CODE = "componentsUi.signing.signthis.showCode"
        const val CODE_TITLE = "componentsUi.signing.signthis.codeTitle"
        const val PASTE_TITLE = "componentsUi.signing.signthis.pasteTitle"
        const val NOT_THE_ANSWER = "componentsUi.signing.signthis.filmNotAnswer"
        const val OTHER_REQUEST = "componentsUi.signing.signthis.pasteOtherRequest"

        /** A request given to the person (spec 110, "Requests given by hand"). */
        const val BY_HAND = "hand"
    }
}

// ---------------------------------------------------------------------------
// Debug
// ---------------------------------------------------------------------------

/**
 * A debug build's trail of what SignThis was handed: the exact address it
 * opened, for a harness to load in a desktop browser (logcat, and
 * `files/signthis-last-url.txt`). Nothing in a release build.
 */
object SignThisDebug {
    /** Where the address is written; set by the app in a debug build. */
    @Volatile var filesDir: java.io.File? = null

    fun opened(address: String) {
        if (!BuildConfig.DEBUG) return
        VelaLog.event("signthis", "open", "chars" to address.length)
        runCatching { android.util.Log.i("VelaSignThis", "open $address") }
        filesDir?.let { dir -> runCatching { java.io.File(dir, "signthis-last-url.txt").writeText(address + "\n") } }
    }

    fun log(line: String) {
        if (!BuildConfig.DEBUG) return
        VelaLog.event("signthis", line)
        runCatching { android.util.Log.i("VelaSignThis", line) }
    }
}
