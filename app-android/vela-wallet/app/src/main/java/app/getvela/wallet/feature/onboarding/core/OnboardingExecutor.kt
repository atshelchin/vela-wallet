package app.getvela.wallet.feature.onboarding.core

import android.os.SystemClock
import app.getvela.wallet.core.diagnostics.VelaLog
import app.getvela.wallet.core.net.ProductionWriteGuard
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import uniffi.vela_core_uniffi.TrustedSignerCeremonyOutcome
import uniffi.vela_core_uniffi.trustedSignerCeremonyRequest
import uniffi.vela_core_uniffi.toHex

/**
 * The only place onboarding touches the outside world.
 *
 * Each of the ten `ShellOperation`s the core declares maps to exactly one
 * call — a passkey ceremony, a storage read or write, a chain read, a timer, a
 * prompt. There is no branching on business meaning here: **if this
 * file ever grows an `if` that decides what happens next, that decision belongs
 * in the Rust machine instead.**
 *
 * ## Failure contract
 *
 * Nothing propagates outward. Every operation answers with the result variant it
 * owes, including for its failures, which is what lets the core own
 * classification instead of the shell pattern-matching error strings.
 *
 * The mapping lives in [failureFor] rather than inline in each arm, for the same
 * reason the web executor splits it out: one table, read by both the normal
 * path and the net for an exception that escaped.
 *
 * ## Exhaustiveness
 *
 * The bridge is JSON, so the compiler cannot check this `when` the way it checks
 * the desktop's `match`. `OnboardingExecutorTest` enumerates every
 * operation name against [OPERATIONS] instead, and an operation this file does
 * not handle throws rather than silently answering nothing — a silent answer
 * would leave the core waiting forever with a spinner on screen.
 */
class OnboardingExecutor(
    private val passkey: PasskeyExecutor,
    /**
     * Spec 111: one read on a chain through the RPC pool — the wallet's key
     * set on Ethereum, or a legacy wallet's record in the registry contract
     * on Gnosis. Answers the core's `ChainAnswer`; never throws.
     */
    private val chain: ChainReader,
    private val store: AccountStore,
    private val deps: Deps,
    /**
     * Spec 102 R3: the signing page, when this surface can open one. A
     * ceremony whose operation names a `page` runs THERE instead of on the
     * platform's sheet — only that page can mint or use a custom domain's
     * keys. `null` on surfaces with no way to open a page (previews, the
     * gallery).
     */
    private val trustedSigner: TrustedSignerCeremonies? = null,
    /**
     * Spec 110: SignThis, where every `getvela.app` ceremony runs (D1). `null`
     * on a surface with no screen (previews, the gallery): such a ceremony
     * fails closed.
     */
    private val signThis: app.getvela.wallet.feature.signing.signthis.SignThisPort? = null,
    /**
     * The corpus, for the few sentences a ceremony that cannot reach its page
     * is told in (`componentsUi.signing.*`). English-free by default: the
     * key itself, which a test can read.
     */
    private val words: (key: String) -> String = { it },
) {
    /** The two operations whose outside world is the user interface itself. */
    interface Deps {
        /**
         * Show a notice or ask a question. `confirmable` selects a two-button
         * dialog whose answer is a business decision the core acts on; a
         * dismissal is `false`.
         */
        suspend fun prompt(kind: PromptKind, confirmable: Boolean): Boolean

        /** Hand the wallet to the session machine and leave onboarding. */
        suspend fun complete(mode: JSONObject)

        /**
         * The wallet's name, as the signing page shows it ("create a key for
         * 〈name〉"). Empty when the flow has none yet.
         */
        fun walletName(): String = ""
    }

    /** Perform one operation and return the result JSON the core is waiting for. */
    suspend fun perform(operation: JSONObject): String {
        // One line in, one line out, for every operation the core asks for. A
        // create that "does not work" is always a specific step that did not
        // answer, and this is the record of which (spec 019, USB-key
        // diagnosis 2026-08-26). Debug builds only; see VelaLog.
        val type = operation.optString("type")
        val started = SystemClock.elapsedRealtime()
        VelaLog.event(
            "core.operation",
            type,
            "cred" to VelaLog.shortId(operation.optString("credential_id").ifEmpty { null }),
            "transports" to operation.optString("transports").ifEmpty { null },
            "method" to operation.optString("method").ifEmpty { null },
            "purpose" to operation.optString("purpose").ifEmpty { null },
        )
        return try {
            val answer = run(operation)
            VelaLog.event(
                "core.result",
                answer.optString("type"),
                "for" to type,
                "ms" to SystemClock.elapsedRealtime() - started,
            )
            answer.toString()
        } catch (error: Throwable) {
            if (error is kotlinx.coroutines.CancellationException) throw error
            val answer = failureFor(operation, error)
            VelaLog.failure(
                "core.failed",
                type,
                error,
                "answered" to answer.optString("type"),
                "kind" to answer.opt("kind"),
                "ms" to SystemClock.elapsedRealtime() - started,
            )
            answer.toString()
        }
    }

    private suspend fun run(operation: JSONObject): JSONObject =
        when (val type = operation.getString("type")) {
            "check_passkey_support" ->
                result("passkey_support") { put("supported", passkey.supported()) }

            "register_passkey" -> {
                val method = KeyMethod.of(operation.optString("method", KeyMethod.Platform.wire))
                // Spec 102 R3: a custom-domain wallet's key is minted on its
                // page (the op names it), and the core hands back the machine's
                // own `Registration` — which carries `signer_origin`, so the
                // key remembers where it lives. `method` rides along as the
                // place the page hints the browser to.
                val wire = elsewhere(operation)?.let { answer ->
                    if (pageOf(operation) != null) registered(answer as TrustedSignerCeremonyOutcome) else answer as JSONObject
                } ?: run {
                    val registration = passkey.register(
                        name = operation.optString("name"),
                        excludeCredentialIds = operation.optJSONArray("exclude_credential_ids").strings(),
                        method = method,
                        rpId = inVela(operation),
                    )
                    JSONObject()
                        .put("credential_id", registration.credentialIdHex)
                        .put("attestation_object_hex", registration.attestationObjectHex)
                        .put("client_data_json_hex", registration.clientDataJsonHex)
                        .put("authenticator_attachment", registration.authenticatorAttachment)
                        .put("transports", registration.transports)
                }
                result("passkey_registered") {
                    put("registration", wire)
                    put("now_iso", nowIso())
                }
            }

            "sign_proof" -> {
                val wire = operation.optString("method")
                // The place the person signed in with. Recovery's second
                // signature over caBLE goes back to the same phone; one made
                // on a custom domain's page goes back to that page (R3).
                val method = if (wire.isEmpty()) KeyMethod.Platform else KeyMethod.of(wire)
                val proof = elsewhere(operation)?.let(::assertedWire) ?: passkey.assert(
                    challenge = challengeFor(operation.optString("purpose")),
                    credentialIdHex = operation.optString("credential_id"),
                    transports = operation.optString("transports"),
                    method = method,
                    rpId = inVela(operation),
                ).toWire()
                result("proof_signed") {
                    put("assertion", proof)
                    put("now_iso", nowIso())
                }
            }

            "authenticate_passkey" -> {
                val wire = operation.optString("method")
                val method = if (wire.isEmpty()) KeyMethod.Platform else KeyMethod.of(wire)
                // Spec 102 R3: signing in on a custom domain's page — the page
                // asks the browser for a key on the place `method` names and
                // signs a challenge IT derived (`vela-signin-…`), so a sign-in
                // can never be a transaction hash in disguise.
                val proof = elsewhere(operation)?.let(::assertedWire)
                    ?: passkey.assert(passkey.random(CHALLENGE_BYTES), null, method = method, rpId = inVela(operation)).toWire()
                result("passkey_authenticated") {
                    put("assertion", proof)
                    put("now_iso", nowIso())
                }
            }

            "load_accounts" -> result("accounts_loaded") { put("accounts", store.loadAccounts()) }

            "save_account" -> {
                store.saveAccount(operation.getJSONObject("account"))
                result("account_saved") {}
            }

            // Spec 111: the core asks, the pool answers, the core decides —
            // nothing here reads the result.
            "read_chain" -> result("chain_answered") {
                put("answer", chain.read(operation.optInt("chain_id"), operation.getJSONObject("read")))
            }

            // `wait` is the core's only clock. `delay` is cancellable, so an
            // abandoned timer stops rather than firing into a machine that moved
            // on — and the driver drops its answer either way.
            "wait" -> {
                delay(operation.optLong("ms"))
                result("waited") {}
            }

            "prompt" -> result("prompt_answered") {
                put(
                    "accepted",
                    deps.prompt(
                        PromptKind.from(operation.getJSONObject("kind")),
                        operation.optBoolean("confirmable"),
                    ),
                )
            }

            "complete_onboarding" -> {
                deps.complete(operation.getJSONObject("mode"))
                result("onboarding_completed") {}
            }

            else -> error("unhandled shell operation: $type")
        }

    // -- spec 110: where a ceremony runs ---------------------------------------

    /**
     * Runs [operation] where the core routes it (`ceremony_route_native`):
     * on its page (a custom-domain wallet's, R3) — answering the page's
     * verdict — or on SignThis's web deployment — answering the core's wire
     * JSON. `null` only in Recovery mode: the caller then runs it in the app,
     * for the rpId the flow fixed.
     */
    private suspend fun elsewhere(operation: JSONObject): Any? {
        if (pageOf(operation) != null) return onPage(operation)
        return when (app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.ceremony(null, recoveryRpId(operation))) {
            is app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.Recovery -> null
            is app.getvela.wallet.feature.signing.trustedsigner.SigningRoute.SignThis -> onSignThis(operation)
            else -> throw PasskeyFailure(FailureKind.NotSupported, words(PasskeyExecutor.UNAVAILABLE_KEY))
        }
    }

    private suspend fun onSignThis(operation: JSONObject): JSONObject {
        val port = signThis ?: throw PasskeyFailure(FailureKind.NotSupported, words(PasskeyExecutor.UNAVAILABLE_KEY))
        val type = operation.optString("type")
        // The first key's name IS the wallet's name.
        val name = if (type == "register_passkey") operation.optString("name") else deps.walletName()
        return when (
            val step = port.ceremony(
                operationJson = operation.toString(),
                walletName = name,
            )
        ) {
            is app.getvela.wallet.feature.signing.signthis.SignThisCeremonyStep.Registered -> wire(step.json)
            is app.getvela.wallet.feature.signing.signthis.SignThisCeremonyStep.Asserted -> wire(step.json)
            is app.getvela.wallet.feature.signing.signthis.SignThisCeremonyStep.Failed ->
                throw PasskeyFailure(step.kind, step.message.orEmpty())
        }
    }

    /** What [elsewhere] answered for an assertion: a page's verdict, or SignThis's wire JSON. */
    private fun assertedWire(answer: Any): JSONObject = when (answer) {
        is TrustedSignerCeremonyOutcome -> asserted(answer)
        is JSONObject -> answer
        else -> throw PasskeyFailure(FailureKind.Other, words(SIGNER_MISMATCH))
    }

    // -- spec 102 R3: a ceremony on a custom domain's page ---------------------

    /**
     * Run this operation's ceremony on its page instead of on the platform's
     * sheet — the page the core named in the op (`page`), which it names only
     * for a wallet on a custom domain (R3: a `getvela.app` ceremony runs in the
     * app, where the challenge is random or derived and there is nothing to
     * preview).
     *
     * The request is the CORE's (`trustedSignerCeremonyRequest` over the
     * operation's own wire JSON), so nothing here decides what the page is
     * asked or how a challenge is derived; the answer comes back already
     * judged.
     */
    private suspend fun onPage(operation: JSONObject): TrustedSignerCeremonyOutcome {
        val page = pageOf(operation) ?: throw PasskeyFailure(FailureKind.Other, words(SIGNER_DOWN))
        val signer = trustedSigner ?: throw PasskeyFailure(FailureKind.NotSupported, words(SIGNER_DOWN))
        val operationJson = operation.toString()
        val id = toHex(passkey.random(CEREMONY_ID_BYTES), false)
        val request = trustedSignerCeremonyRequest(
            operationJson,
            id,
            deps.walletName(),
        ) ?: throw PasskeyFailure(FailureKind.Other, words(SIGNER_REFUSED))
        return signer.run(
            requestJson = request,
            operationJson = operationJson,
            page = page,
        )
    }

    /**
     * The core's own `Registration` / `Assertion`, reported as the result the
     * platform ceremony would have given. A refusal never reaches here — the
     * channel throws the [PasskeyFailure] the executor's failure contract
     * already answers every ceremony's failure in.
     */
    private fun registered(outcome: TrustedSignerCeremonyOutcome): JSONObject = when (outcome) {
        is TrustedSignerCeremonyOutcome.Registered -> wire(outcome.registrationJson)
        else -> throw PasskeyFailure(FailureKind.Other, words(SIGNER_MISMATCH))
    }

    private fun asserted(outcome: TrustedSignerCeremonyOutcome): JSONObject = when (outcome) {
        is TrustedSignerCeremonyOutcome.Asserted -> wire(outcome.assertionJson)
        else -> throw PasskeyFailure(FailureKind.Other, words(SIGNER_MISMATCH))
    }

    /**
     * A verdict's JSON, read. The bridge substitutes an empty string if the
     * core could not serialise its own value, and an unreadable answer must
     * reach the machine as a described ceremony failure rather than as a
     * `JSONException` nobody on this path catches.
     */
    private fun wire(json: String): JSONObject = runCatching { JSONObject(json) }.getOrElse {
        throw PasskeyFailure(FailureKind.Other, words(SIGNER_MISMATCH))
    }

    /**
     * The challenge a proof purpose signs over.
     *
     * The label strings are preserved verbatim from the other clients — they are
     * part of the wire, not decoration. The two recovery purposes share a label
     * on purpose: what must differ between the two signatures is the challenge
     * BYTES, and the millisecond tail supplies that. The invariant is not
     * trusted to the shell either way — `recover_public_key_from_assertions`
     * returns nothing unless the two assertions pin down exactly one key, so a
     * repeated challenge fails closed in the core.
     */
    private fun challengeFor(purpose: String): ByteArray {
        val label = if (purpose == "verify") "vela-verify-" else "vela-recover-"
        return (label + System.currentTimeMillis()).toByteArray(Charsets.UTF_8)
    }

    companion object {
        /** Every operation this executor is required to handle (contract §1). */
        val OPERATIONS = listOf(
            "check_passkey_support",
            "register_passkey",
            "sign_proof",
            "authenticate_passkey",
            "load_accounts",
            "save_account",
            "read_chain",
            "wait",
            "prompt",
            "complete_onboarding",
        )

        private const val CHALLENGE_BYTES = 32

        /** Spec 075: the request id the page echoes back. */
        private const val CEREMONY_ID_BYTES = 8

        /**
         * Spec 102 R3: the page a ceremony runs on — the op's `page`, which the
         * core sets only for a custom-domain wallet. `null`: in the app.
         */
        fun pageOf(operation: JSONObject): String? = operation.nullableString("page")

        /**
         * Spec 110 D14, D15: Recovery mode's rpId, as the machine fixed it for
         * this ceremony's flow when it started (the operation's own `rp_id`,
         * read by the core: only a domain counts). `null`: not in recovery,
         * whatever the setting says now.
         */
        fun recoveryRpId(operation: JSONObject): String? =
            uniffi.vela_core_uniffi.recoveryMode(operation.nullableString("rp_id"))


        /**
         * The rpId the app's own authenticator names for [operation] — only in
         * Recovery mode. Anything else that reaches the app's own ceremony is
         * refused: a `getvela.app` ceremony runs on SignThis (D1, D2), never
         * on this app's passkey call.
         */
        fun inVela(operation: JSONObject): String =
            recoveryRpId(operation) ?: throw PasskeyFailure(FailureKind.NotSupported, "This ceremony does not run in the app.")

        /** The corpus lines a ceremony that could not finish on its page is told in. */
        const val SIGNER_DOWN = "componentsUi.signing.signerDown"
        const val SIGNER_REFUSED = "componentsUi.signing.trustedSignerRefused"
        const val SIGNER_MISMATCH = "componentsUi.signing.trustedSignerMismatch"

        /**
         * The result variant an operation owes when its execution threw.
         *
         * This is the whole failure contract: every rejection lands here, and the
         * core sees a described outcome rather than an exception. An operation
         * missing from this map would leave the core waiting forever, so the
         * fallthrough is deliberate and loud.
         */
        fun failureFor(operation: JSONObject, error: Throwable): JSONObject =
            when (val type = operation.optString("type")) {
                "check_passkey_support" ->
                    result("passkey_support") { put("supported", false) }

                "register_passkey", "sign_proof", "authenticate_passkey" -> passkeyFailure(error)

                "load_accounts",
                "save_account",
                -> result("storage_failed") { put("message", describe(error)) }

                // Spec 111: a read that threw is a read nobody answered — the
                // core says "can't read the chain" and offers Try again.
                "read_chain" -> result("chain_answered") { put("answer", ChainReader.UNREACHABLE) }

                "wait" -> result("waited") {}

                // A dismissed dialog is a refusal, not an error.
                "prompt" -> result("prompt_answered") { put("accepted", false) }

                // The hand-over already happened as far as the core is concerned;
                // a failure here is the app's to survive, not the machine's.
                "complete_onboarding" -> result("onboarding_completed") {}

                else -> error("no failure variant for operation: $type")
            }

        /**
         * The net for an exception that escaped [perform] itself — a shell bug,
         * not an expected failure. It still has to answer, because a core left
         * waiting on an unanswered effect shows a spinner that never stops.
         */
        fun escapedFailure(operation: JSONObject, error: Throwable): String =
            runCatching { failureFor(operation, error).toString() }
                .getOrElse { result("storage_failed") { put("message", describe(error)) }.toString() }

        private fun passkeyFailure(error: Throwable): JSONObject {
            val failure = error as? PasskeyFailure
                ?: PasskeyFailure(FailureKind.Other, describe(error))
            return result("passkey_failed") {
                put("kind", failure.kind.wire)
                // A classified failure's copy comes from the classification; only
                // `other` and `not_supported` carry the platform's own words,
                // because those go into the bug report and must not be
                // prettified.
                put(
                    "message",
                    when (failure.kind) {
                        FailureKind.Cancelled -> JSONObject.NULL
                        else -> failure.message ?: JSONObject.NULL
                    },
                )
                // Real device S3 (core §9.7): the platform error's facts — the
                // core names the failure sheet's sentence from them
                // (`words_key`), never the system's English in a Chinese UI;
                // the raw message stays the bug report's detail.
                put("error", errorFacts(failure, error))
            }
        }

        /**
         * The platform error's facts (`PasskeyErrorFacts`). R21-3 (§37):
         * [testBuild] is the flag this build hands `relying_party_id`
         * ([RelyingParty]), so a test build's association failure is said as
         * its own passkey domain not being set up — never the release words
         * ("check your connection").
         */
        internal fun errorFacts(failure: PasskeyFailure, error: Throwable, testBuild: Boolean = ProductionWriteGuard.testBuild): JSONObject =
            JSONObject()
                .put("platform", "android")
                .put("domain", failure.domain ?: error::class.simpleName.orEmpty())
                .put("code", failure.code ?: JSONObject.NULL)
                .put("message", error.message.orEmpty())
                .put("test_build", testBuild)

        private fun describe(error: Throwable): String =
            error.message ?: error::class.simpleName ?: "unknown failure"

        private inline fun result(type: String, fill: JSONObject.() -> Unit): JSONObject =
            JSONObject().put("type", type).apply(fill)

        /** UTC, always: a stored `created_at_iso` carrying a local offset means
         *  something different the moment the phone changes time zone. */
        fun nowIso(): String = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT)
            .apply { timeZone = TimeZone.getTimeZone("UTC") }
            .format(Date())

    }
}

private fun Assertion.toWire(): JSONObject = JSONObject()
    .put("credential_id", credentialIdHex)
    .put("signature_der_hex", signatureDerHex)
    .put("authenticator_data_hex", authenticatorDataHex)
    .put("client_data_json_hex", clientDataJsonHex)
    .put("user_id_hex", userIdHex ?: JSONObject.NULL)
    .put("authenticator_attachment", authenticatorAttachment)

private fun JSONArray?.strings(): List<String> =
    if (this == null) emptyList() else (0 until length()).map { optString(it) }

/**
 * Spec 102 R3: a ceremony on a custom domain's signing page, as onboarding
 * sees it — one passkey ceremony on [page], and its verdict.
 *
 * A port rather than the channel itself, so the onboarding executor keeps
 * knowing nothing about Custom Tabs, the integrity check or callbacks. A
 * refusal is a [PasskeyFailure], which is the vocabulary
 * [OnboardingExecutor.failureFor] already classifies every ceremony's failure
 * in: a closed page is `Cancelled`, anything else carries the sentence to show.
 */
fun interface TrustedSignerCeremonies {
    suspend fun run(
        requestJson: String,
        operationJson: String,
        page: String,
    ): uniffi.vela_core_uniffi.TrustedSignerCeremonyOutcome
}

/**
 * Spec 111: the sign-in machine's one window on the chain — `read` is the
 * core's `ChainRead` (`{type:"get_code", address}` | `{type:"call", to,
 * data}`), the answer its `ChainAnswer` (`{type:"ok", result}` |
 * `{type:"error", message}` | `{type:"unreachable"}`). Never throws: a read
 * nobody answered is [UNREACHABLE].
 */
fun interface ChainReader {
    suspend fun read(chainId: Int, read: JSONObject): JSONObject

    companion object {
        val UNREACHABLE: JSONObject get() = JSONObject().put("type", "unreachable")
    }
}
