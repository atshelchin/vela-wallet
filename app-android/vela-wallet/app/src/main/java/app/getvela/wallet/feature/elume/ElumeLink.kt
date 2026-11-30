package app.getvela.wallet.feature.elume

import app.getvela.wallet.BuildConfig
import app.getvela.wallet.core.data.KeyValueStore
import app.getvela.wallet.core.diagnostics.VelaLog
import app.getvela.wallet.core.net.VelaHttp
import app.getvela.wallet.feature.agent.AgentTokenVault
import java.security.SecureRandom
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import uniffi.vela_core_uniffi.elumeAccept
import uniffi.vela_core_uniffi.elumeAccount
import uniffi.vela_core_uniffi.elumeAccountRequest
import uniffi.vela_core_uniffi.elumeAccountUrl
import uniffi.vela_core_uniffi.elumeBegin
import uniffi.vela_core_uniffi.elumeClientsKey
import uniffi.vela_core_uniffi.elumeDefaultSite
import uniffi.vela_core_uniffi.elumeDisconnect
import uniffi.vela_core_uniffi.elumeDisconnected
import uniffi.vela_core_uniffi.elumeExchange
import uniffi.vela_core_uniffi.elumeForgotten
import uniffi.vela_core_uniffi.elumeInstallationId
import uniffi.vela_core_uniffi.elumeInstallationKey
import uniffi.vela_core_uniffi.elumeIsLive
import uniffi.vela_core_uniffi.elumeKept
import uniffi.vela_core_uniffi.elumeSignRequest
import uniffi.vela_core_uniffi.elumeStored
import uniffi.vela_core_uniffi.elumeTouched

/*
 * Spec 110 I3 on Android — signing in to Elume. Every decision is the core's
 * (`vela_core::elume_link`, the `elume*` functions every shell calls, JSON in
 * and out); this is the phone's part: the randomness, the clock, the three
 * requests, the signature made through SignThis like any message (I1), and
 * where the credential is kept.
 *
 * - **When**: only on the person's press of "Explain with Elume" on a signing
 *   sheet or the send's confirm, for that account — never before, never by
 *   itself. Each account signs in for itself (Elume's account is the address).
 * - **Where it is kept**: the core's one record (`vela.elume.clients`, every
 *   account's credential) sealed by a key the Android Keystore holds — the way
 *   spec 106's token is kept ([AgentTokenVault]) — and an installation id made
 *   once for Elume alone (`vela.elume.installation`, not spec 106's). Both are
 *   under `vela.`, so Erase This Device takes them.
 * - **Disconnect** forgets the credential first, then asks Elume to remove
 *   it: whatever Elume answers, the phone holds it no more.
 * - **Label**: `Android` (B40) — the kind of client, never the device's model,
 *   its own name or a person's.
 *
 * Elume's host is the core's default (`https://elume.dev`); a debug build may
 * name another (`-PvelaElumeSite=http://localhost:5299`, a local Elume, B38).
 * The core refuses any host that is not `https://…` or a loopback one.
 */

/** One request, exactly as the core wrote it: `bearer` → `Authorization: Bearer …`, a `body` is JSON. */
data class ElumeRequest(val method: String, val url: String, val bearer: String?, val body: String?) {
    override fun toString(): String = "ElumeRequest($method $url)"

    companion object {
        fun of(json: JSONObject) = ElumeRequest(
            method = json.getString("method"),
            url = json.getString("url"),
            bearer = json.optString("bearer").takeIf { json.has("bearer") && !json.isNull("bearer") },
            body = json.optString("body").takeIf { json.has("body") && !json.isNull("body") },
        )
    }
}

/** Elume's answer: its status and its body, as text. */
data class ElumeAnswer(val status: Int, val body: String)

/** Sends one request; throws when nothing answered (unreachable, cut off, out of time). */
fun interface ElumeHttp {
    suspend fun send(request: ElumeRequest): ElumeAnswer
}

/**
 * The phone's: the shared client (no redirect followed, no cookies, no cache;
 * the debug build's write guard), bounded in time — longer than any run Elume
 * makes ([ElumeExplain.EXPLAIN_MS]).
 */
object ElumeOkHttp : ElumeHttp {
    override suspend fun send(request: ElumeRequest): ElumeAnswer = withContext(Dispatchers.IO) {
        val client = VelaHttp.client.newBuilder()
            .callTimeout(ElumeExplain.EXPLAIN_MS, TimeUnit.MILLISECONDS)
            .readTimeout(ElumeExplain.EXPLAIN_MS, TimeUnit.MILLISECONDS)
            .build()
        val body = request.body?.toRequestBody("application/json".toMediaType())
        val call = Request.Builder()
            .url(request.url)
            .method(request.method, body)
            .header("Cache-Control", "no-store")
            .apply { request.bearer?.let { header("Authorization", "Bearer $it") } }
            .build()
        client.newCall(call).execute().use { ElumeAnswer(it.code, it.body?.string().orEmpty()) }
    }
}

/** What SignThis gave for the sign-in's message (I1), as the core takes it. */
sealed interface ElumeSigned {
    /**
     * Accepted: `{credentialId, signatureHex, authenticatorDataHex,
     * clientDataJSONHex}` and the account's founding keys
     * `[{credentialId, publicKeyHex}]`.
     */
    data class Done(val assertionJson: String, val keysJson: String) : ElumeSigned

    /** The person closed or declined SignThis: nothing to say. */
    data object Declined : ElumeSigned

    /** Anything else: not signed. */
    data class Failed(val why: String) : ElumeSigned
}

/** The sign-in's signature: the core's `personal_sign` for [account], through SignThis like any message. */
fun interface ElumeSigner {
    /**
     * [pending] is the core's pending sign-in: `method`, `params`, `chain_id`
     * and the `digest_hex` the SignThis request must be over.
     */
    suspend fun sign(account: String, pending: JSONObject): ElumeSigned
}

/** The Elume account's plan and points (`/api/v1/account`). */
data class ElumeAccountView(val plan: String?, val pointsLeft: Long?, val billing: String)

/**
 * The phone's Elume: the credentials, the sign-in, Disconnect, the account
 * read, and the explained block ([explain]).
 */
class ElumeLink(
    private val store: KeyValueStore,
    private val vault: AgentTokenVault,
    private val http: ElumeHttp,
    private val signer: ElumeSigner,
    private val scope: CoroutineScope,
    /** Elume's origin: the core's default, or a debug build's ([configuredSite]). */
    val site: String = configuredSite(),
    private val clock: () -> Long = System::currentTimeMillis,
    private val random: (Int) -> ByteArray = { n -> ByteArray(n).also(SecureRandom()::nextBytes) },
    /** The app's language, for the locale Elume writes in. */
    locale: () -> String = { "en" },
) {
    /** What the screens draw from; [version] moves whenever a credential is kept or forgotten. */
    data class State(
        val version: Int = 0,
        /** The account a sign-in is under way for, if any. */
        val signingIn: String? = null,
        /** The account whose last sign-in failed (not declined), for one line. */
        val failedFor: String? = null,
        /** The account signed in during this sheet: said once on the form. */
        val justSignedIn: String? = null,
    )

    private val _state = MutableStateFlow(State())
    val state: StateFlow<State> = _state

    /** The core's record (every account's credential), in memory; `null` until read. */
    @Volatile private var record: String? = null
    private val writes = Mutex()

    /** The explained block of the signing sheet and the send's confirm. */
    val explain = ElumeExplain(this, http, scope, clock, locale)

    /** Read the record from the vault (once; the app calls it at start). */
    suspend fun load() {
        if (record != null) return
        val read = runCatching { vault.read() }.getOrNull().orEmpty()
        writes.withLock { if (record == null) record = read }
        _state.update { it.copy(version = it.version + 1) }
    }

    /** The kept credential for [address] on this Elume (its JSON), live or not. */
    fun credential(address: String): String? {
        val kept = record ?: return null
        if (address.isBlank()) return null
        return runCatching { elumeStored(kept, site, address) }.getOrNull()?.takeIf { it != "null" && it.isNotBlank() }
    }

    /** Whether [address] holds a credential that may still be sent. */
    fun signedIn(address: String, now: Long = clock()): Boolean =
        credential(address)?.let { elumeIsLive(it, now.toULong()) } == true

    /** Forget [address]'s credential here (no request). */
    fun forget(address: String) {
        scope.launch { write { kept -> elumeForgotten(kept, site, address) } }
    }

    /** After a use Elume answered: its ninety days move, here too. */
    fun used(credentialJson: String) {
        scope.launch {
            val touched = answer(elumeTouched(credentialJson, clock().toULong()))?.toString() ?: return@launch
            write { kept -> elumeKept(kept, touched) }
        }
    }

    /** Erase This Device: every credential and the key that sealed them. */
    suspend fun forgetAll() {
        writes.withLock {
            record = ""
            vault.delete()
        }
        _state.value = State(version = _state.value.version + 1)
    }

    private suspend fun write(change: (String) -> String) {
        writes.withLock {
            val before = record ?: runCatching { vault.read() }.getOrNull().orEmpty()
            val after = change(before)
            record = after
            val kept = if (after.isBlank()) {
                vault.delete()
                true
            } else {
                vault.write(after)
            }
            if (!kept) VelaLog.event("elume", "credentials not kept")
        }
        _state.update { it.copy(version = it.version + 1) }
    }

    // -- the sheet ---------------------------------------------------------------

    /** A new request on the sheet (or a new confirm): last sheet's one-off lines and arm go. */
    fun newSheet() {
        explain.disarm()
        _state.update { it.copy(failedFor = null, justSignedIn = null) }
    }

    /**
     * The sheet's press is about to hand [account]'s signature to SignThis:
     * the request the core builds next for it is the one Elume is asked about
     * (an account signed in), or offered as "Read it on Elume" (signed out).
     */
    fun arm(account: String) = explain.arm(account)

    // -- signing in ----------------------------------------------------------------

    /** How a sign-in ended. */
    enum class Outcome { SignedIn, Declined, Failed }

    /**
     * "Explain with Elume" for an account with no live credential: ask Elume
     * for a nonce, have SignThis sign the core's message for the account on
     * Elume's chain, and trade the signature for a credential. `false`:
     * another sign-in is under way; nothing was sent.
     */
    fun signIn(account: String, done: (Outcome) -> Unit = {}): Boolean {
        if (account.isBlank()) return false
        var started = false
        _state.update { now ->
            if (now.signingIn != null) {
                now
            } else {
                started = true
                now.copy(signingIn = account, failedFor = null, justSignedIn = null)
            }
        }
        if (!started) return false
        // The sign-in's own request is never the one the sheet's press explains.
        explain.disarm()
        scope.launch {
            val outcome = runCatching { signInNow(account) }.getOrElse { error ->
                VelaLog.event("elume", "sign-in failed", "why" to (error.javaClass.simpleName))
                Outcome.Failed
            }
            _state.update {
                it.copy(
                    signingIn = null,
                    justSignedIn = account.takeIf { outcome == Outcome.SignedIn },
                    failedFor = account.takeIf { outcome == Outcome.Failed },
                )
            }
            done(outcome)
        }
        return true
    }

    private suspend fun signInNow(account: String): Outcome {
        load()
        val begun = answer(elumeBegin(site)) as? JSONObject ?: return Outcome.Failed
        val nonce = runCatching { http.send(ElumeRequest.of(begun)) }.getOrNull() ?: return Outcome.Failed
        val pending = answer(
            elumeSignRequest(site, account, installation(), LABEL, nonce.status.toUShort(), nonce.body, clock().toULong()),
        ) as? JSONObject ?: return Outcome.Failed
        val pendingJson = pending.toString()
        val signed = runCatching { signer.sign(account, pending) }.getOrElse { ElumeSigned.Failed(it.message.orEmpty()) }
        val done = when (signed) {
            is ElumeSigned.Done -> signed
            ElumeSigned.Declined -> return Outcome.Declined
            is ElumeSigned.Failed -> {
                VelaLog.event("elume", "sign-in not signed")
                return Outcome.Failed
            }
        }
        // The account's code on Elume's chain is not read (B36): ERC-6492's
        // envelope goes either way, which Elume's validator takes from a
        // deployed account too.
        val exchange = answer(elumeExchange(pendingJson, done.assertionJson, done.keysJson, null, clock().toULong())) as? JSONObject
            ?: return Outcome.Failed
        val traded = runCatching { http.send(ElumeRequest.of(exchange)) }.getOrNull() ?: return Outcome.Failed
        val credential = answer(elumeAccept(pendingJson, traded.status.toUShort(), traded.body, clock().toULong())) as? JSONObject
            ?: return Outcome.Failed
        val kept = credential.toString()
        write { record -> elumeKept(record, kept) }
        VelaLog.event("elume", "signed in")
        return Outcome.SignedIn
    }

    /** The installation id for Elume alone: made once, then kept (not a secret). */
    private suspend fun installation(): String {
        val key = elumeInstallationKey()
        store.read(key)?.takeIf { it.isNotBlank() }?.let { return it }
        val made = elumeInstallationId(random(16))
        store.write(key, made)
        return made
    }

    // -- Disconnect ----------------------------------------------------------------

    /**
     * "Disconnect": the credential is forgotten here at once, then Elume is
     * asked to remove it. `true` when Elume removed it (or it was gone);
     * `false` when Elume could not be told — the token is no longer here
     * either way.
     */
    suspend fun disconnect(address: String): Boolean {
        load()
        val credential = credential(address) ?: return true
        write { kept -> elumeForgotten(kept, site, address) }
        accountRead.remove(address.lowercase())
        val request = answer(elumeDisconnect(credential)) as? JSONObject ?: return false
        val answered = runCatching { http.send(ElumeRequest.of(request)) }.getOrNull() ?: return false
        return answer(elumeDisconnected(answered.status.toUShort(), answered.body)) != null
    }

    // -- the account ---------------------------------------------------------------

    private val accountRead = java.util.concurrent.ConcurrentHashMap<String, Pair<Long, ElumeAccountView>>()

    /**
     * The Elume account's plan and points, read at most once a minute (B39);
     * `null` when it could not be read. A dead credential is forgotten.
     */
    suspend fun accountOf(address: String): ElumeAccountView? {
        load()
        val credential = credential(address)?.takeIf { elumeIsLive(it, clock().toULong()) } ?: return null
        val key = address.lowercase()
        accountRead[key]?.let { (at, view) -> if (clock() - at < ACCOUNT_REUSE_MS) return view }
        val request = answer(elumeAccountRequest(credential)) as? JSONObject ?: return null
        val answered = runCatching { http.send(ElumeRequest.of(request)) }.getOrNull() ?: return null
        val read = JSONObject(elumeAccount(answered.status.toUShort(), answered.body))
        read.optJSONObject("error")?.let { error ->
            if (error.optString("kind") == "sign_in") forget(address)
            return null
        }
        val ok = read.optJSONObject("ok") ?: return null
        val view = ElumeAccountView(
            plan = ok.optString("plan").takeIf { ok.has("plan") && !ok.isNull("plan") && it.isNotBlank() },
            pointsLeft = if (ok.has("points_left") && !ok.isNull("points_left")) ok.optLong("points_left") else null,
            billing = ok.optString("billing"),
        )
        accountRead[key] = clock() to view
        used(credential)
        return view
    }

    /** Elume's own account page (plans, clients). */
    fun accountUrl(): String = elumeAccountUrl(site)

    companion object {
        /** What Elume's account page lists this client as (B40): the kind of client. */
        const val LABEL = "Android"

        /** A plan read is reused this long: a settings page drawn twice asks once. */
        const val ACCOUNT_REUSE_MS = 60_000L

        /** The vault's key and the Keystore alias sealing the record. */
        val CLIENTS_KEY: String get() = elumeClientsKey()
        const val ALIAS = "vela.elume.clients"

        /** Elume's own deployment, unless a debug build names another (B38). */
        fun configuredSite(): String =
            BuildConfig.ELUME_SITE.trim().takeIf { BuildConfig.DEBUG && it.isNotEmpty() } ?: elumeDefaultSite()

        /** The core's `{"ok": …}` (its value), or `null` for its `{"error": …}`. */
        internal fun answer(json: String): Any? {
            val obj = runCatching { JSONObject(json) }.getOrNull() ?: return null
            if (obj.has("error")) return null
            return obj.opt("ok")
        }
    }
}
