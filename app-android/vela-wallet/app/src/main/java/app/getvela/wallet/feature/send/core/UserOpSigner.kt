package app.getvela.wallet.feature.send.core

import app.getvela.wallet.feature.onboarding.core.Assertion
import app.getvela.wallet.feature.onboarding.core.KeyMethod
import app.getvela.wallet.feature.onboarding.core.PasskeyExecutor

/**
 * The one seam the core cannot have: a challenge in, an assertion out.
 *
 * The send executor hands over the SafeOp hash (never a WebAuthn signing
 * hash — the core packs the assertion into the operation's signature and the
 * Safe verifies the client data it finds there). Outside the parallel space
 * the answer comes from the person's passkey through the ceremony onboarding
 * already owns; inside it, from the core's fixed keyset (research D2, D9).
 *
 * Exactly one call per attempt. The executor cancels the coroutine on
 * `cancel_passkey_sign`; a second prompt after a cancel is the bug spec 043
 * User Story 3 names, and the test for it counts calls on this interface.
 */
interface UserOpSigner {
    /**
     * @param challenge the 32-byte SafeOp hash.
     * @param credentialIdHex the pinned credential — the key the account signed
     *   in with (the first key for a record from before that) — or `null` for a
     *   discoverable ceremony.
     * @param transports the transports its route carries (`"internal"`,
     *   `"hybrid,internal"`, `"usb,nfc"`…), load-bearing for routing.
     */
    suspend fun sign(
        challenge: ByteArray,
        credentialIdHex: String?,
        transports: String,
        method: KeyMethod,
    ): Assertion

    /**
     * Spec 110 D14, D15: the same signature in Recovery mode, for [rpId],
     * through the core's own authenticator. A signer that has none refuses.
     */
    suspend fun signFor(
        rpId: String,
        challenge: ByteArray,
        credentialIdHex: String?,
        transports: String,
        method: KeyMethod,
    ): Assertion = throw app.getvela.wallet.feature.onboarding.core.PasskeyFailure(
        app.getvela.wallet.feature.onboarding.core.FailureKind.NotSupported,
        "no authenticator of the app's own here",
    )
}

/**
 * The app's own authenticator (spec 110): outside the parallel space nothing
 * signs a user operation IN THE APP with the system's passkey (D1, D2) — the
 * spine hands it to SignThis, or, in Recovery mode, to [signFor], the core's
 * CTAP (hybrid, a USB security key) for the recovery rpId. [sign] is what the
 * spine's in-app door falls to with no fixture keyset installed: it refuses.
 */
class PasskeyUserOpSigner(private val passkey: PasskeyExecutor) : UserOpSigner {
    override suspend fun sign(
        challenge: ByteArray,
        credentialIdHex: String?,
        transports: String,
        method: KeyMethod,
    ): Assertion = throw app.getvela.wallet.feature.onboarding.core.PasskeyFailure(
        app.getvela.wallet.feature.onboarding.core.FailureKind.NotSupported,
        passkey.words(app.getvela.wallet.feature.signing.signthis.SignThisEnd.Unavailable.key),
    )

    override suspend fun signFor(
        rpId: String,
        challenge: ByteArray,
        credentialIdHex: String?,
        transports: String,
        method: KeyMethod,
    ): Assertion = passkey.assert(
        challenge = challenge,
        credentialIdHex = credentialIdHex,
        transports = transports,
        method = method,
        rpId = rpId,
    )
}

/**
 * The signing page (specs 071, 102): a separate page decodes the request from
 * the operation's own bytes, derives the digest itself and runs the ceremony —
 * for an account whose signing venue is that page.
 *
 * [requestJson] is the core's `trustedSignerRequest`, [digest] the challenge the
 * passkey path would sign, [keys] the account's. The answer comes back already
 * judged by the core (this digest, one of these keys, a verified user), so the
 * caller packs it exactly as a passkey's. A person who closes the page gets a
 * [app.getvela.wallet.feature.onboarding.core.PasskeyFailure] of kind
 * `Cancelled`; every other refusal is one carrying the sentence to show.
 */
interface TrustedSigner {
    /**
     * Sign on [page] — the account's venue (`signing_plan`'s, R4), always
     * named: there is no page "from Settings" any more. [key] is the
     * hand-off card's key row (the plan's `KeyLabel`, "Confirm with | …");
     * [askFirst] raises that card and waits for its Open (`false` when the
     * caller's own sheet drew it).
     */
    suspend fun sign(
        requestJson: String,
        digest: ByteArray,
        keys: List<uniffi.vela_core_uniffi.WalletKeyRecord>,
        page: String,
        key: app.getvela.wallet.feature.signing.trustedsigner.SigningPlan.KeyLabel? = null,
        askFirst: Boolean = false,
    ): Assertion

    /**
     * What the page is told beside the request: the chain's name and coin
     * (the page prefers its own for chains it knows) and the account's name,
     * which points the person at a passkey.
     */
    fun describe(chainId: Int, account: String): TrustedSignerLabels = TrustedSignerLabels()
}

data class TrustedSignerLabels(val chainName: String? = null, val nativeSymbol: String? = null, val accountName: String? = null)

/**
 * What a site asked for, as the Trusted Signer shows it: the request's own
 * method and params, and the site's origin. The wallet's own send has none —
 * the core builds `wallet_sendCalls` from its calls.
 */
data class TrustedSignerIntent(
    val method: String,
    val paramsJson: String,
    val origin: String,
    /** Spec 079: the origin was read from this app's own browser engine, not claimed by another app. */
    val seenByBrowser: Boolean = false,
)
