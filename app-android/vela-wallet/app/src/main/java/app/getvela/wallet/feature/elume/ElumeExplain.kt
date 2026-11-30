package app.getvela.wallet.feature.elume

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import uniffi.vela_core_uniffi.elumeExplainAccept
import uniffi.vela_core_uniffi.elumeExplainRequest
import uniffi.vela_core_uniffi.elumeHandoffUrl

/** One of Elume's lines: its own words, its grade (`fact`, `simulation`, `inference`, `claim`, `inconclusive`). */
data class ElumeLine(val text: String, val grade: String)

/** What the explained block shows of Elume's answer (`elume_link::Explained`), and the signed-out offer. */
sealed interface ElumeOutcome {
    /** Elume explained exactly these bytes: its plain paragraph, its lines, what its brief says to watch. */
    data class Shown(val plain: ElumeLine?, val lines: List<ElumeLine>, val warnings: Int, val handoff: String) : ElumeOutcome

    /** Elume explained these bytes and had no words for them: "Read it on Elume" only. */
    data class Nothing(val handoff: String) : ElumeOutcome

    /** Not over the challenge the core computed (B5): nothing is shown. */
    data object Mismatch : ElumeOutcome

    /** `401 sign_in`: the credential is dead (forgotten); "Read it on Elume" meanwhile. */
    data class SignIn(val reason: String, val handoff: String) : ElumeOutcome

    /** `402 payment_required` (`no_plan`, `no_points`): "Read it on Elume", free. */
    data class Payment(val reason: String, val handoff: String) : ElumeOutcome

    /** Any other answer, or none in time: the wait ends, and the block says nothing. */
    data object Quiet : ElumeOutcome

    /** The account has no live credential: "Read it on Elume" only; nothing was sent. */
    data class SignedOut(val handoff: String) : ElumeOutcome

    companion object {
        /** The core's `elume_explain_accept` answer (always an `ok`). */
        fun of(json: String): ElumeOutcome {
            val ok = runCatching { JSONObject(json).optJSONObject("ok") }.getOrNull() ?: return Quiet
            fun line(o: JSONObject?): ElumeLine? = o?.let { ElumeLine(it.optString("text"), it.optString("grade")) }
                ?.takeIf { it.text.isNotBlank() }
            return when (ok.optString("kind")) {
                "shown" -> Shown(
                    plain = line(ok.optJSONObject("plain")),
                    lines = (ok.optJSONArray("lines") ?: JSONArray()).let { array ->
                        (0 until array.length()).mapNotNull { line(array.optJSONObject(it)) }
                    },
                    warnings = ok.optInt("warnings"),
                    handoff = ok.optString("handoff"),
                )
                "nothing" -> Nothing(ok.optString("handoff"))
                "mismatch" -> Mismatch
                "sign_in" -> SignIn(ok.optString("reason"), ok.optString("handoff"))
                "payment" -> Payment(ok.optString("reason"), ok.optString("handoff"))
                else -> Quiet
            }
        }
    }
}

/**
 * Spec 110 I2 on Android — what Elume says of the request the wallet hands
 * to SignThis.
 *
 * - **What is sent, and when**: only after the sheet's press (or the send's
 *   confirm) armed this account ([arm]), and only the request that press
 *   hands to SignThis — the moment the core has built it
 *   ([handed], from `SignThisSigner`), so the explanation is of exactly the
 *   bytes about to be signed. Only for an account signed in to Elume: signed
 *   out, the block offers "Read it on Elume" and nothing is sent. The core
 *   strips what an explanation does not need (claims, the passkeys' ids, the
 *   route hints) and asks `fields: "gist"`, `explain: true` and the app's
 *   locale.
 * - **It never holds the signature back**: [handed] returns at once; the
 *   request goes to SignThis whatever Elume does.
 * - **What is shown**: only an answer the core binds to the challenge it
 *   computed (B5); `sign_in` and `payment_required` as the two offers (the
 *   credential is forgotten on `sign_in`); every other answer ends the wait
 *   and the block says nothing. The block is drawn only beside the request
 *   it explains: a SignThis card whose request's `expect` is [State.expect].
 */
class ElumeExplain(
    private val link: ElumeLink,
    private val http: ElumeHttp,
    private val scope: CoroutineScope,
    private val clock: () -> Long,
    private val locale: () -> String,
) {
    /** The explanation of one request handed to SignThis. */
    data class State(
        /** The account, lowercase. */
        val account: String,
        /** The request's `expect` (the challenge the core computed), lowercase `0x` hex: what it is drawn beside. */
        val expect: String,
        /** Asked, not answered. */
        val waiting: Boolean,
        val outcome: ElumeOutcome?,
    )

    private val _state = MutableStateFlow<State?>(null)
    val state: StateFlow<State?> = _state

    @Volatile private var armed: String? = null
    @Volatile private var job: Job? = null

    /** The press that hands the next request of [account] to SignThis. */
    fun arm(account: String) {
        armed = account.lowercase().takeIf { it.isNotBlank() }
    }

    fun disarm() {
        armed = null
    }

    /** Whether [account] is armed (a test's, and the probe's). */
    fun armedFor(account: String): Boolean = armed == account.lowercase()

    /**
     * The core built [request] (its exact bytes) for [account]'s signature on
     * SignThis. When the press armed this account, Elume is asked — beside the
     * hand-off, never before it, never holding it. Returns at once.
     */
    fun handed(account: String?, request: String) {
        val wanted = armed ?: return
        if (account == null || !wanted.equals(account, ignoreCase = true)) return
        armed = null
        val expect = expectOf(request) ?: return
        job?.cancel()
        val credential = link.credential(account)
        val asked = runCatching {
            JSONObject(elumeExplainRequest(credential ?: "null", request, locale(), clock().toULong()))
        }.getOrNull() ?: return
        asked.optJSONObject("error")?.let { error ->
            // No live credential: the free hand-off only. A request Elume explains
            // nothing of (or one the core cannot read): nothing at all.
            _state.value = if (error.optString("kind") == "sign_in") {
                State(wanted, expect, waiting = false, outcome = ElumeOutcome.SignedOut(elumeHandoffUrl(link.site, request)))
            } else {
                null
            }
            return
        }
        val explaining = asked.optJSONObject("ok") ?: return
        val call = explaining.optJSONObject("request")?.let(ElumeRequest::of) ?: return
        val explainingJson = explaining.toString()
        _state.value = State(wanted, expect, waiting = true, outcome = null)
        job = scope.launch {
            val answered = withTimeoutOrNull(EXPLAIN_MS) { runCatching { http.send(call) }.getOrNull() }
            val outcome = answered?.let { ElumeOutcome.of(elumeExplainAccept(explainingJson, it.status.toUShort(), it.body)) }
                ?: ElumeOutcome.Quiet
            when {
                // The credential is dead (expired, removed, replaced): forgotten,
                // and the next sheet offers to sign in again.
                outcome is ElumeOutcome.SignIn -> link.forget(account)
                credential != null && outcome != ElumeOutcome.Quiet -> link.used(credential)
            }
            val now = _state.value
            if (now != null && now.expect == expect && now.account == wanted) _state.value = now.copy(waiting = false, outcome = outcome)
        }
    }

    /** The explanation of the request whose `expect` is [expect], if it is this one. */
    fun of(expect: String?): State? = _state.value?.takeIf { expect != null && it.expect.equals(expect, ignoreCase = true) }

    /** A gallery's board: an explanation as if Elume had answered. Debug builds only. */
    fun setForBoard(state: State?) {
        if (app.getvela.wallet.BuildConfig.DEBUG) _state.value = state
    }

    companion object {
        /** Longer than any run Elume makes (45 s) and its explanation after it. */
        const val EXPLAIN_MS = 100_000L

        /** A SignThis request's `expect`, lowercase; `null` for bytes that are not one. */
        fun expectOf(request: String): String? = runCatching {
            JSONObject(request).optJSONObject("params")?.optString("expect")?.lowercase()
        }.getOrNull()?.takeIf { it.startsWith("0x") && it.length >= 10 }
    }
}
