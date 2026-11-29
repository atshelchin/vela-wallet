package app.getvela.wallet.feature.onboarding.core

import app.getvela.wallet.core.diagnostics.VelaLog
import java.security.SecureRandom
import java.util.UUID
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import uniffi.vela_core_uniffi.fromBase64url
import uniffi.vela_core_uniffi.fromHex
import uniffi.vela_core_uniffi.toBase64url
import uniffi.vela_core_uniffi.toHex
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Every WebAuthn ceremony this app performs ITSELF, and nothing else.
 *
 * Spec 110 D2: the app no longer asks the system for passkeys — no Credential
 * Manager, no Play services FIDO2. Every signature and ceremony of a
 * `getvela.app` account runs on SignThis (`SignThisSigner`), and a custom
 * domain's on its own page (spec 102). What is left here runs only in
 * Recovery mode (D14, D15), for its rpId, through the core's own
 * authenticator (`vela_core::ctap`, the protocol the desktop and iOS run):
 *
 *  * a phone by hybrid ([HybridCeremony], the caBLE QR the other phone scans,
 *    BLE or the tunnel) — and, B14, a key that lives on this device is asked
 *    from the phone the same passkey is on, never from "This device";
 *  * a security key over USB ([UsbSecurityKeyCeremony], CTAP2 over USB HID,
 *    the key's own PIN). NFC keys are not reached: only Play services' FIDO2
 *    API spoke NFC, and that API is the system's (it reads the domain's asset
 *    links, which recovery cannot count on).
 *
 * Nothing here decides what a failure means. It classifies the failure into
 * the vocabulary the core branches on ([FailureKind]) and stops.
 */
class PasskeyExecutor(
    /**
     * The app-owned CTAP2-over-USB path, for a security key reached with no
     * Google service and no domain association. `null` on surfaces with no
     * activity to run a ceremony through (previews, the gallery).
     */
    private val usbSecurityKey: UsbSecurityKeyCeremony? = null,
    /**
     * The caBLE "sign in with your phone" path (spec 019): shows a QR the
     * OTHER phone scans, then runs the ceremony over the BLE/tunnel channel
     * that phone opens. `null` on surfaces with no activity.
     */
    private val hybrid: HybridCeremony? = null,
    /**
     * Show (or clear, with `null`) the caBLE QR. The flag says whether the
     * phone is to CREATE a key (087 F02: a sign-in's card must not say "create").
     */
    private val showQr: (String?, Boolean) -> Unit = { _, _ -> },
) {
    /** The person's words for a corpus key — the sentences said here. Set by the app; the key itself until then. */
    @Volatile var words: (String) -> String = { it }

    /**
     * The caBLE ceremony whose code is on screen, with that code — so putting
     * a code away ends ITS ceremony and never the next one (issue #459).
     */
    @Volatile
    private var liveHybrid: Pair<String, HybridCeremony.Session>? = null

    /**
     * The person put the code for [payload] away (or the phone's "look at your
     * phone" prompt): that ceremony ends as [FailureKind.Cancelled], the
     * core's quiet cancel. A code from a ceremony that already ended is
     * ignored, so a late tap cannot cancel a retry or recovery's second
     * signature.
     */
    fun cancelHybrid(payload: String) {
        val (shown, session) = liveHybrid ?: return
        if (shown == payload) session.dismiss()
    }

    /**
     * Whether a passkey ceremony can be attempted at all. Always: since spec
     * 110 every ceremony runs on SignThis (or, in Recovery mode, on the core's
     * own authenticator), and neither asks this device's passkey service
     * anything (D2).
     */
    fun supported(): Boolean = true

    /**
     * Spec 110 D2, D14, B14: a key made IN THE APP — only in Recovery mode,
     * for its [rpId], through the core's own authenticator: on a phone by
     * hybrid, or on a security key over USB. Never "This device": the
     * system's passkey API needs a file the domain serves, and recovery is
     * for a domain that does not serve.
     */
    suspend fun register(
        name: String,
        excludeCredentialIds: List<String>,
        method: KeyMethod,
        rpId: String,
    ): Registration = when (method) {
        KeyMethod.Hybrid -> {
            if (hybrid == null) throw unavailable()
            runHybrid(forGet = false) { session -> hybrid.register(session, name, excludeCredentialIds, rpId) }
        }
        KeyMethod.SecurityKey -> {
            val usb = usbSecurityKey ?: throw unavailable()
            VelaLog.event("passkey.register", "asking (app-owned usb ctap, recovery)", "excluded" to excludeCredentialIds.size)
            usb.register(name, excludeCredentialIds, rpId)
        }
        KeyMethod.Platform -> throw PasskeyFailure(FailureKind.NotSupported, words(RECOVERY_KEYS_KEY))
    }

    /**
     * An assertion IN THE APP — only in Recovery mode, for its [rpId], by the
     * core's own authenticator. [credentialIdHex] pins it to one credential;
     * `null` is the "who are you?" ceremony sign-in starts with.
     *
     * **The method decides; transports are only the allow-list's hint** (the
     * rule of 2026-09-26): the scan method reaches the credential on the other
     * phone over caBLE; a security key, or a credential only ever presented
     * (USB, NFC), takes the app-owned USB path; a passkey on this device is
     * asked from the phone the same passkey is on (B14).
     */
    suspend fun assert(
        challenge: ByteArray,
        credentialIdHex: String?,
        transports: String = "",
        method: KeyMethod = KeyMethod.Platform,
        rpId: String,
    ): Assertion = when (assertionPath(transports, method)) {
        AssertionPath.SecurityKey -> {
            val usb = usbSecurityKey ?: throw unavailable()
            VelaLog.event("passkey.assert", "asking (app-owned usb ctap, recovery)", "cred" to VelaLog.shortId(credentialIdHex))
            usb.assert(challenge, credentialIdHex, rpId)
        }
        AssertionPath.Hybrid -> {
            if (hybrid == null) throw unavailable()
            runHybrid(forGet = true) { session -> hybrid.assert(session, challenge, credentialIdHex, rpId) }
        }
    }

    /** Which way an assertion goes in the app. */
    enum class AssertionPath {
        /** OUR caBLE initiator — the scan method, and (B14) a key that lives on this device. */
        Hybrid,

        /** The app-owned CTAP path to a USB security key. */
        SecurityKey,
    }

    /** No screen to run the ceremony's prompts on (previews, the gallery). */
    private fun unavailable() = PasskeyFailure(FailureKind.NotSupported, words(UNAVAILABLE_KEY))

    fun random(bytes: Int): ByteArray = ByteArray(bytes).also(secureRandom::nextBytes)

    /**
     * Run one caBLE ceremony: mint fresh secrets, put the QR on screen, run
     * [body], and clear the QR however it ends. A malformed payload (a static
     * seed that is not a valid scalar — rare, from the CSPRNG) is retried with
     * new secrets a few times before giving up.
     */
    private suspend inline fun <T> runHybrid(
        forGet: Boolean,
        body: (HybridCeremony.Session) -> T,
    ): T {
        val ceremony = hybrid ?: throw PasskeyFailure(
            FailureKind.NotSupported,
            "Sign in with your phone is unavailable here.",
        )
        var session = ceremony.newSession()
        var payload = ceremony.qrPayload(session, forGet)
        var tries = 0
        while (payload == null && tries < 4) {
            session = ceremony.newSession()
            payload = ceremony.qrPayload(session, forGet)
            tries++
        }
        val qr = payload ?: throw PasskeyFailure(
            FailureKind.Other,
            "Could not start sign in with your phone.",
        )
        liveHybrid = qr to session
        showQr(qr, !forGet)
        return try {
            body(session)
        } finally {
            if (liveHybrid?.second === session) liveHybrid = null
            showQr(null, false)
        }
    }

    companion object {
        /** "In recovery mode, sign with a phone or a security key." — "This device" is refused with it (B14). */
        const val RECOVERY_KEYS_KEY = "componentsUi.signing.signthis.recoveryKeys"

        /** Nothing to run the ceremony on, or it does not run in the app. */
        const val UNAVAILABLE_KEY = "componentsUi.signing.signthis.notOpened"

        /** The way an assertion goes ([assert]'s rule, for the tests). */
        fun assertionPath(transports: String, method: KeyMethod): AssertionPath = when {
            // The method outranks the hints: a caBLE credential carries the
            // wide hint set, and a person who signed in by scanning was once
            // told to plug in a security key they never owned (2026-08-28).
            method == KeyMethod.Hybrid -> AssertionPath.Hybrid
            presentedKeyPath(transports, method) -> AssertionPath.SecurityKey
            // A passkey on this device: the system's own API is not ours to
            // use (D2), so it is asked from the phone the same passkey is on.
            else -> AssertionPath.Hybrid
        }

        private val secureRandom = SecureRandom()

        private const val NUL = '\u0000'

        /**
         * `name` + NUL + `uuid` — the handle shape every Vela client mints and
         * `Assertion::user_name` in the core parses back.
         */
        internal fun encodeUserHandle(name: String): String = name + NUL + UUID.randomUUID()
    }
}

/**
 * The core's `FailureKind` vocabulary. Serializable since spec 099 R8: the
 * signing executor hands the same kind to the signing machine
 * (`SignSubmitOutcome.Failed.signer`), so a passkey that failed at signing is
 * named by the one classifier create and login use.
 */
@kotlinx.serialization.Serializable
enum class FailureKind(val wire: String) {
    @kotlinx.serialization.SerialName("cancelled") Cancelled("cancelled"),
    @kotlinx.serialization.SerialName("not_supported") NotSupported("not_supported"),
    @kotlinx.serialization.SerialName("not_discoverable") NotDiscoverable("not_discoverable"),
    @kotlinx.serialization.SerialName("other") Other("other"),
}

/**
 * A ceremony that produced no credential, already classified.
 *
 * Classification is the ONE judgement call a shell makes, and it is deliberately
 * narrow: everything unrecognised becomes `other` carrying the platform's own
 * words, which the core forwards verbatim into the bug report.
 */
open class PasskeyFailure(
    val kind: FailureKind,
    message: String,
    /**
     * Real device S3 (core §9.7): the platform error's identity — the
     * Credential Manager type, or a DOM error's type — and its Play Services
     * status code when there is one, for the core's `passkey_error_words`
     * (a corpus sentence, never the system's English). Stable across R8: a
     * `type` string, never a class name.
     */
    val domain: String? = null,
    val code: Int? = null,
) : Exception(message)

/**
 * Real-device pass 2 (D5): the prompt ran out of the core's passkey deadline
 * (`passkeySignTimeoutMs`). A refusal to every rule (`cancelled`), but said
 * as the deadline's: its facts (`TYPE_TIMEOUT_ERROR`) name the core's
 * "The passkey prompt timed out. Try again." — never the person's cancel.
 */
class PasskeyDeadlinePassed : PasskeyFailure(
    FailureKind.Cancelled,
    "the passkey prompt timed out",
    domain = "TYPE_TIMEOUT_ERROR",
)

/**
 * [call] raced against the core's passkey deadline ([deadlineMs]): its answer,
 * or [PasskeyDeadlinePassed] AT the deadline — even when the platform call
 * does not end on its cancellation (a provider waiting on a network it cannot
 * reach). The call runs detached, so a call that ignores its cancellation
 * cannot hold the wait open; it is cancelled at the deadline all the same.
 */
internal suspend fun <T> withinPasskeyDeadline(deadlineMs: Long, call: suspend () -> T): T {
    val parent = kotlin.coroutines.coroutineContext
    val detached = CoroutineScope(parent.minusKey(Job) + SupervisorJob())
    val ceremony = detached.async { call() }
    try {
        return withTimeoutOrNull(deadlineMs) { ceremony.await() } ?: run {
            ceremony.cancel()
            throw PasskeyDeadlinePassed()
        }
    } catch (cancelled: CancellationException) {
        // The person (or the selector watchdog) gave up first: so does the call.
        ceremony.cancel()
        throw cancelled
    }
}

/** A completed registration, in the core's hex vocabulary. */
data class Registration(
    val credentialIdHex: String,
    val attestationObjectHex: String,
    val clientDataJsonHex: String,
    val authenticatorAttachment: String,
    val transports: String,
)

/** A completed assertion. */
data class Assertion(
    val credentialIdHex: String,
    val signatureDerHex: String,
    val authenticatorDataHex: String,
    val clientDataJsonHex: String,
    val userIdHex: String?,
    val authenticatorAttachment: String,
)

// ---------------------------------------------------------------------------
// base64url and hex
// ---------------------------------------------------------------------------
//
// WebAuthn JSON is base64url everywhere; the core is hex everywhere. Both
// conversions go through vela-core, so a padding or alphabet difference cannot
// appear on one client only.


/**
 * Does this credential live ONLY on something the person has to present — a
 * USB stick, an NFC card — rather than anywhere a vault this phone can consult?
 *
 * A list that also names `internal` or `hybrid` does not: a signing route names
 * the method's own transports AND where the sign-in found the key (2026-09-26),
 * so "This device" answered by a phone reads `internal,usb,nfc,ble,hybrid`.
 * Credential Manager reaches that key with every hint and offers the security
 * key's sheet itself; the app-owned USB path would ask a phone passkey to be
 * plugged in — the dead end of 2026-08-26.
 *
 * Unknown transports answer `false`: the settle-race retry is harmless for a
 * credential that turns out to be removable (it costs one extra attempt), while
 * skipping it for one that turns out to be local would bring back the sheet it
 * exists to prevent.
 */
internal fun onlyPresented(transports: String): Boolean {
    val hints = transports.split(',').map { it.trim() }
    return hints.any { it == "usb" || it == "nfc" || it == "ble" } && hints.none { it == "internal" || it == "hybrid" }
}

/** A pinned ceremony that takes the app-owned USB path: the method says security key, or the key is only ever presented. */
internal fun presentedKeyPath(transports: String, method: KeyMethod): Boolean =
    method == KeyMethod.SecurityKey || onlyPresented(transports)

internal fun hexOfBase64url(value: String): String = toHex(fromBase64url(value), false)

internal fun base64urlOfHex(value: String): String = toBase64url(fromHex(value))

