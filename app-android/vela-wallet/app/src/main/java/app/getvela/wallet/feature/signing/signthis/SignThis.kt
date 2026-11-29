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
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import uniffi.vela_core_uniffi.SignThisCeremonyOutcome
import uniffi.vela_core_uniffi.SignThisKept
import uniffi.vela_core_uniffi.SignThisLaunch
import uniffi.vela_core_uniffi.SignThisObservation
import uniffi.vela_core_uniffi.SignThisOutcome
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
import uniffi.vela_core_uniffi.signthisCeremonyLineKey
import uniffi.vela_core_uniffi.signthisCeremonyRequest
import uniffi.vela_core_uniffi.signthisIsAnswerLink
import uniffi.vela_core_uniffi.signthisLaunch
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
        fun of(state: SignThisChecks.State, strings: VelaStrings): SignThisGateModel {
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

    /** The account is set to the SignThis extension, which a phone cannot reach yet (B18). */
    data object ExtensionOnPhone : SignThisEnd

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
            ExtensionOnPhone -> "componentsUi.signing.signthis.extensionPhone"
        }

    /** The core's page-failure word for the site and the sheet; `null` is the person's own no. */
    val pageFailure: PageFailure?
        get() = when (this) {
            Declined, Closed -> null
            Refused -> PageFailure.Refused
            Unverified -> PageFailure.Mismatch
            TooLarge, is NotOpened, ExtensionOnPhone, Unavailable -> PageFailure.NotOpened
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
 * The phone's SignThis: builds the request with the core, opens the checked
 * page in a Custom Tab, waits for the answer to the request's id, and hands
 * the answer to the core.
 *
 * [state] is the one card the app shows for it: a ceremony's short sheet (its
 * line and "Continue in SignThis"), the wait while the page has the request,
 * and the extension's refusal (B18). A signature from a signing sheet or the
 * send confirm draws its own wait; the card is still there for a screen that
 * has none.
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
) : SignThisPort {

    enum class Probe { None, AutoContinue, AutoContinueNoBrowser }

    /** The card a ceremony (and the extension's refusal) is said on. */
    data class Card(
        val stage: Stage,
        /** The corpus key of the card's line. */
        val line: String,
        /** A signature's wait (drawn by the screen that asked, when it has one). */
        val forSignature: Boolean = false,
    ) {
        enum class Stage {
            /** A ceremony's line and "Continue in SignThis". */
            Ready,

            /** The page has the request. */
            Waiting,

            /** The account is set to the extension (B18). */
            ExtensionOnPhone,
        }
    }

    private val _state = MutableStateFlow<Card?>(null)
    val state: StateFlow<Card?> = _state

    /** Why the last hand-over did not sign — shown until the next one starts. */
    val notice = MutableStateFlow<String?>(null)

    private val busy = Mutex()

    @Volatile private var gate: CompletableDeferred<Boolean>? = null
    @Volatile private var visit: Pair<String, String>? = null

    /** The card's "Continue in SignThis" / "Use the web page this time" (`true`) or Cancel. */
    fun answer(yes: Boolean) {
        gate?.complete(yes)
        if (!yes) visit?.let { (id, _) -> answers.end(id) }
    }

    /** Cancel on a wait: the same as giving the page up. */
    fun cancel() = answer(false)

    /** "Open SignThis" again, on a wait — the same address, the same request. */
    fun reopen() {
        visit?.let { (_, url) -> open(url) }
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
        channel = channel,
        build = { id, ch -> signthisApprovalRequest(input, id, digest, ch) },
        accept = { kept, answer -> signthisAccept(kept, answer, keys, digest) },
    )

    /**
     * One signature: a request with a fresh id, handed to the web
     * deployment, its answer taken only by [accept]. An account set to the
     * extension is refused with a sentence and offered the web page this
     * time — a NEW request with its own id; nothing else moves a request.
     */
    private suspend fun signature(
        channel: String,
        build: (ByteArray, String) -> SignThisKept,
        accept: (SignThisKept, String) -> SignThisOutcome,
    ): SignThisSigned {
        if (!busy.tryLock()) return failed(SignThisEnd.Unavailable)
        try {
            notice.value = null
            if (channel.equals("extension", ignoreCase = true)) {
                // Step 6 (camera) is not built: a phone cannot reach the
                // extension, and signs nowhere else by itself (B18).
                if (!askWebOnce()) return failed(SignThisEnd.ExtensionOnPhone)
            }
            val kept = runCatching { build(random(16), "web") }.getOrElse { error ->
                SignThisDebug.log("no request built: ${error.message}")
                return failed(SignThisEnd.Unavailable)
            }
            return when (val handed = handOver(kept, card = Card(Card.Stage.Waiting, WAITING, forSignature = true))) {
                is Handed.Answer -> when (val outcome = accept(kept, handed.answer)) {
                    is SignThisOutcome.Accepted -> SignThisSigned.Accepted(outcome.credentialIdHex, outcome.assertion)
                    is SignThisOutcome.Refused -> {
                        SignThisDebug.log("answer not taken: ${outcome.refusal.code} ${outcome.refusal.pageCode.orEmpty()}")
                        failed(SignThisEnd.of(outcome.refusal))
                    }
                }
                is Handed.Ended -> failed(handed.end)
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
            val kept = runCatching {
                signthisCeremonyRequest(
                    operationJson, walletName, registry, deployment, memberChallenge,
                    clock().toULong(), random(8), random(16),
                )
            }.getOrElse { error ->
                SignThisDebug.log("no ceremony request built: ${error.message}")
                return SignThisCeremonyStep.Failed(FailureKind.Other, words(SignThisEnd.Unavailable.key))
            }
            // The ceremony's short sheet: its line and the one button, the
            // check shown in place of the button while it has not passed.
            checks.prime()
            val pressed = if (probe() != Probe.None) true else ask(Card(Card.Stage.Ready, lineKey))
            if (!pressed) return SignThisCeremonyStep.Failed(FailureKind.Cancelled, null)
            val outcome = when (val handed = handOver(kept, card = Card(Card.Stage.Waiting, lineKey))) {
                is Handed.Ended -> {
                    if (handed.end == SignThisEnd.Closed || handed.end == SignThisEnd.Declined) {
                        return SignThisCeremonyStep.Failed(FailureKind.Cancelled, null)
                    }
                    return SignThisCeremonyStep.Failed(FailureKind.Other, words(handed.end.key))
                }
                is Handed.Answer -> when (kept.kind) {
                    "create_passkey" -> signthisAcceptCreate(kept, handed.answer)
                    "member_proof" -> {
                        if (memberKey == null || memberChallenge == null) {
                            return SignThisCeremonyStep.Failed(FailureKind.Other, words(SignThisEnd.Unverified.key))
                        }
                        signthisAcceptMemberProof(kept, handed.answer, memberKey, memberChallenge)
                    }
                    else -> signthisAcceptDiscovery(kept, handed.answer)
                }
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
    }

    /**
     * Open the checked page with [kept] in its address and wait for the
     * answer to its id. The page opened is the page that was checked — the
     * core builds the address over the hash this phone observed; nothing
     * opens when the check did not admit it, and nothing opens for a request
     * too large for an address.
     */
    private suspend fun handOver(kept: SignThisKept, card: Card): Handed {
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
        val waiting = answers.await(kept.id)
        visit = kept.id to address
        _state.value = card
        try {
            if (!open(address)) {
                answers.end(kept.id)
                return Handed.Ended(SignThisEnd.Unavailable)
            }
            val answer = withTimeoutOrNull(timeoutMs) { waiting.await() }
            return answer?.let(Handed::Answer) ?: Handed.Ended(SignThisEnd.Closed)
        } finally {
            answers.end(kept.id)
            visit = null
        }
    }

    private fun open(url: String): Boolean {
        // A harness's: the page is left to a desktop browser, which hands the
        // answer link back the way the system would (`am start -d`).
        if (BuildConfig.DEBUG && probe() == Probe.AutoContinueNoBrowser) return true
        return openPage(url)
    }

    /** The account is set to the extension: say so, and offer the web page this time (B18). */
    private suspend fun askWebOnce(): Boolean =
        ask(Card(Card.Stage.ExtensionOnPhone, SignThisEnd.ExtensionOnPhone.key))

    private suspend fun ask(card: Card): Boolean {
        val answer = CompletableDeferred<Boolean>()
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
    }
}
