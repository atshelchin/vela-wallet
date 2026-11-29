package app.getvela.wallet

import app.getvela.wallet.feature.onboarding.core.AccountStore
import app.getvela.wallet.feature.onboarding.core.Assertion
import app.getvela.wallet.feature.onboarding.core.FailureKind
import app.getvela.wallet.feature.onboarding.core.KeyMethod
import app.getvela.wallet.feature.onboarding.core.OnboardingExecutor
import app.getvela.wallet.feature.onboarding.core.PasskeyExecutor
import app.getvela.wallet.feature.onboarding.core.PasskeyFailure
import app.getvela.wallet.feature.send.core.RelayClient
import app.getvela.wallet.feature.send.core.StoreAccountPort
import app.getvela.wallet.feature.send.core.TrustedSignerIntent
import app.getvela.wallet.feature.send.core.UserOpSigner
import app.getvela.wallet.feature.send.core.UserOpSpine
import app.getvela.wallet.feature.settings.RecoveryMode
import app.getvela.wallet.feature.signing.SigningBlock
import app.getvela.wallet.feature.signing.SigningLive
import app.getvela.wallet.feature.signing.SigningTone
import app.getvela.wallet.feature.signing.core.PageFailure
import app.getvela.wallet.feature.signing.signthis.SignThisAnswers
import app.getvela.wallet.feature.signing.signthis.SignThisCeremonyStep
import app.getvela.wallet.feature.signing.signthis.SignThisChecks
import app.getvela.wallet.feature.signing.signthis.SignThisEnd
import app.getvela.wallet.feature.signing.signthis.SignThisPort
import app.getvela.wallet.feature.signing.signthis.SignThisSigned
import app.getvela.wallet.feature.signing.signthis.SignThisSigner
import app.getvela.wallet.feature.signing.trustedsigner.SigningRoute
import java.util.Base64
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import uniffi.vela_core_uniffi.SignerRegistryDeployment
import uniffi.vela_core_uniffi.TrustedSignerApprovalInput
import uniffi.vela_core_uniffi.TrustedSignerInput
import uniffi.vela_core_uniffi.UserOpDraft
import uniffi.vela_core_uniffi.WalletKeyRecord
import uniffi.vela_core_uniffi.WebAuthnAssertion
import uniffi.vela_dev_fixtures.fixtureAccounts
import uniffi.vela_dev_fixtures.fixtureAssert
import uniffi.vela_dev_fixtures.fixtureMultiAddress

/**
 * Spec 110 on Android: the route is the core's native one, the page's check
 * is the core's ruling on the bytes this phone fetched (reused for 60 s when
 * it passed, B13), an answer link reaches only the request it names, Recovery
 * mode is the person's setting, read by the core, and nothing a `getvela.app`
 * account signs falls back to the app's own passkey call.
 */
class SignThisPhoneTest {
    private val keyset = fixtureAccounts()
    private val safe = fixtureMultiAddress()

    @After
    fun reset() {
        RecoveryMode.setForBoard(null)
        SignThisChecks.clock = System::currentTimeMillis
        SignThisChecks.fetch = SignThisChecks.Fetch { url -> SignThisChecks.httpGet(url) }
    }

    private fun record(venue: JSONObject? = null, domain: String? = null): JSONObject {
        val keys = JSONArray()
        keyset.forEach { key ->
            keys.put(JSONObject().put("credential_id", key.credentialIdHex).put("public_key_hex", key.publicKeyHex).put("name", key.name).put("transports", "hybrid"))
        }
        return JSONObject().put("id", keyset.first().credentialIdHex).put("name", "Mine").put("address", safe)
            .put("public_key_hex", keyset.first().publicKeyHex).put("created_at_iso", "2026-11-29T00:00:00Z").put("keys", keys)
            .apply {
                venue?.let { put("signing_venue", it) }
                domain?.let { put("signing_domain", it) }
            }
    }

    /**
     * D1: every signature of a `getvela.app` account goes to SignThis's web
     * deployment, whatever venue it once stored; the extension only when the
     * record says the person chose it. Recovery mode, on for the account's
     * rpId, sends it to the app's own authenticator — and only then.
     */
    @Test
    fun `the route is the core's native one`() {
        val json = record(venue = JSONObject().put("type", "in_vela")).toString()
        for (method in listOf("", "eth_sendTransaction", "personal_sign", "eth_signTypedData_v4", "vela_multisigApprove")) {
            assertEquals(method, SigningRoute.SignThis("web"), SigningRoute.native(json, method, null))
            assertEquals(method, SigningRoute.Recovery("getvela.app"), SigningRoute.native(json, method, "getvela.app"))
            // Anything but a domain as the core writes it is off.
            assertEquals(method, SigningRoute.SignThis("web"), SigningRoute.native(json, method, "on"))
            // Recovery for another rpId leaves this account on SignThis.
            assertEquals(method, SigningRoute.SignThis("web"), SigningRoute.native(json, method, "example.org"))
        }
        assertNull(SigningRoute.native(json, "eth_sign", null))
        val chose = record(venue = JSONObject().put("type", "signthis").put("channel", "extension")).toString()
        assertEquals(SigningRoute.SignThis("extension"), SigningRoute.native(chose, "", null))
        assertEquals(SigningRoute.SignThis("web"), SigningRoute.ceremony(null, null))
        assertEquals(SigningRoute.Recovery("getvela.app"), SigningRoute.ceremony(null, "getvela.app"))
    }

    /** B13: a failed check is made again by the next sheet; the ruling is the core's on the bytes fetched. */
    @Test
    fun `a check that did not pass is made again and never opens`() = runBlocking<Unit> {
        var now = 1_800_000_000_000L
        var fetches = 0
        SignThisChecks.clock = { now }
        SignThisChecks.fetch = SignThisChecks.Fetch { _ ->
            fetches++
            "not the page".toByteArray() to true
        }
        val refused = SignThisChecks.ensure()
        assertFalse("bytes that are not the pinned page do not open", refused.line.opens)
        assertNull(SignThisChecks.passed())
        SignThisChecks.ensure()
        assertEquals("a failed check is made again", 2, fetches)
        SignThisChecks.fetch = SignThisChecks.Fetch { _ -> null to false }
        val none = SignThisChecks.ensure()
        assertFalse(none.line.opens)
        assertTrue("no answer in time reads as slow", SignThisChecks.slow())
        now += 1
    }

    /** CHANNELS §1: an answer for a request nobody waits on is dropped; one for a waiting request reaches it, verbatim. */
    @Test
    fun `an answer reaches only the request it names`() = runBlocking<Unit> {
        val id = "0x" + "ab".repeat(16)
        val answer = """{"v":1,"id":"$id","requestHash":"0x00"}"""
        val link = "signthis-vela://sign-result?r=" + Base64.getUrlEncoder().withoutPadding().encodeToString(answer.toByteArray())
        assertTrue(SignThisAnswers.isAnswerLink(link))
        assertFalse("nobody waits: dropped", SignThisAnswers.deliver(link))
        assertFalse("another app's link is not this door's", SignThisAnswers.deliver("velawallet://pay?to=0x00"))
        val waiting = SignThisAnswers.await(id)
        assertTrue(SignThisAnswers.deliver(link))
        assertEquals(answer, waiting.await())
        assertFalse("a second delivery finds nobody", SignThisAnswers.deliver(link))
    }

    /** D14, D15: Recovery mode is off by default, stores the rpId the core accepts, refuses anything else, and turns off. */
    @Test
    fun `recovery mode is the setting the core reads`() = runBlocking<Unit> {
        val store = FakeStore()
        RecoveryMode.load(store)
        assertFalse(RecoveryMode.isOn)
        assertEquals(RecoveryMode.INVALID, RecoveryMode.turnOn("https://example.org/x"))
        assertFalse(RecoveryMode.isOn)
        assertNull(RecoveryMode.turnOn(" GetVela.app "))
        assertEquals("getvela.app", RecoveryMode.rpId.value)
        assertEquals("getvela.app", store.read(uniffi.vela_core_uniffi.recoveryModeKey()))
        RecoveryMode.turnOff()
        assertFalse(RecoveryMode.isOn)
        assertNull(store.read(uniffi.vela_core_uniffi.recoveryModeKey()))
    }

    /** B11: the short sheet keeps what the request does and what only the wallet knows, never the field-by-field reading. */
    @Test
    fun `the short sheet keeps no field reading`() {
        assertTrue(SigningLive.shortSheetKeeps(SigningBlock.Intent("Send", SigningTone.Neutral)))
        assertTrue(SigningLive.shortSheetKeeps(SigningBlock.Warning(SigningTone.Danger, "!")))
        assertFalse(SigningLive.shortSheetKeeps(SigningBlock.Rows(emptyList())))
        assertFalse(SigningLive.shortSheetKeeps(SigningBlock.Sentence("plain", SigningTone.Neutral)))
    }

    // -- the spine ---------------------------------------------------------------

    private class Port(private val answer: (ByteArray, List<WalletKeyRecord>) -> SignThisSigned) : SignThisPort {
        val asked = CopyOnWriteArrayList<Pair<String, String>>()
        override suspend fun sign(input: TrustedSignerInput, draft: UserOpDraft?, digest: ByteArray, keys: List<WalletKeyRecord>, channel: String): SignThisSigned {
            asked += input.method to channel
            return answer(digest, keys)
        }
        override suspend fun approve(input: TrustedSignerApprovalInput, digest: ByteArray, keys: List<WalletKeyRecord>, channel: String) = answer(digest, keys)
        override suspend fun ceremony(operationJson: String, walletName: String, registry: String, deployment: SignerRegistryDeployment?, memberChallenge: ByteArray?, memberKey: WalletKeyRecord?): SignThisCeremonyStep =
            SignThisCeremonyStep.Failed(FailureKind.Other, "not here")
    }

    private val inApp = CopyOnWriteArrayList<String>()
    private val signer = object : UserOpSigner {
        override suspend fun sign(challenge: ByteArray, credentialIdHex: String?, transports: String, method: KeyMethod): Assertion {
            inApp += "sign"
            throw PasskeyFailure(FailureKind.NotSupported, "the app's own sheet signs nothing")
        }
        override suspend fun signFor(rpId: String, challenge: ByteArray, credentialIdHex: String?, transports: String, method: KeyMethod): Assertion {
            inApp += "signFor:$rpId"
            val signed = fixtureAssert(challenge, listOfNotNull(credentialIdHex), 0u)
            return Assertion(signed.credentialIdHex, signed.signatureDerHex, signed.authenticatorDataHex, signed.clientDataJsonHex, null, "cross-platform")
        }
    }

    private fun spine(store: FakeStore, port: SignThisPort, recovery: String? = null) = UserOpSpine(
        relay = RelayClient(FakeRelayPort(), builtinBase = { "https://builtin.test" }, retryDelayMs = 0),
        accounts = StoreAccountPort(AccountStore(store)),
        signer = { signer },
        signThis = { port },
        recoveryStored = { recovery },
    )

    private fun storeWith(record: JSONObject) = FakeStore(mapOf("vela.accounts" to JSONArray().put(record).toString()))

    private val message = TrustedSignerIntent(
        "personal_sign", JSONArray().put("0x68656c6c6f").put("0x0000000000000000000000000000000000000000").toString(),
        "https://site.example", seenByBrowser = true,
    )

    /** D1: a site's message by a `getvela.app` account goes to SignThis, on its web deployment, and its answer is what is signed. */
    @Test
    fun `a getvela app account's message is signed on SignThis`() = runBlocking<Unit> {
        val port = Port { digest, keys ->
            val signed = fixtureAssert(digest, keys.map { it.credentialId }, 0u)
            SignThisSigned.Accepted(
                signed.credentialIdHex,
                WebAuthnAssertion(unhex(signed.authenticatorDataHex), unhex(signed.clientDataJsonHex), unhex(signed.signatureDerHex)),
            )
        }
        val signature = spine(storeWith(record()), port).signMessage(100, safe, ByteArray(32) { 7 }, intent = message)
        assertEquals(listOf("personal_sign" to "web"), port.asked.toList())
        assertTrue(signature.startsWith("0x"))
        assertTrue("nothing in the app: $inApp", inApp.isEmpty())
    }

    /** "Nothing falls back to the app's own passkey call": SignThis's failure is the signature's failure. */
    @Test
    fun `a SignThis that did not sign is refused, never signed in the app`() = runBlocking<Unit> {
        for (end in listOf(SignThisEnd.TooLarge, SignThisEnd.Unverified, SignThisEnd.Closed)) {
            val port = Port { _, _ -> SignThisSigned.Failed(end) }
            try {
                spine(storeWith(record()), port).signMessage(100, safe, ByteArray(32) { 7 }, intent = message)
                fail("$end: signed")
            } catch (refused: UserOpSpine.Refused) {
                val expected = end.pageFailure?.let(UserOpSpine.Failure::PageFailed) ?: UserOpSpine.Failure.PageDeclined
                assertEquals("$end", expected, refused.failure)
            }
        }
        assertTrue("nothing in the app: $inApp", inApp.isEmpty())
    }

    /** D14: with Recovery mode on for the account's rpId, the app's own authenticator signs, for that rpId, and SignThis is not asked. */
    @Test
    fun `recovery mode signs in the app for its rpId`() = runBlocking<Unit> {
        val port = Port { _, _ -> SignThisSigned.Failed(SignThisEnd.Unavailable) }
        runCatching { spine(storeWith(record()), port, recovery = "getvela.app").signMessage(100, safe, ByteArray(32) { 7 }, intent = message) }
            .onFailure { error ->
                // The core rules on the app's own answer (`accept_own`): a refusal is a mismatch, never a second try elsewhere.
                assertEquals(UserOpSpine.Failure.PageFailed(PageFailure.Mismatch), (error as UserOpSpine.Refused).failure)
            }
        assertEquals(listOf("signFor:getvela.app"), inApp.toList())
        assertTrue("SignThis is not asked in recovery", port.asked.isEmpty())
    }

    // -- the phone's own authenticator ----------------------------------------------

    /** B14: "This device" makes no key in the app; a key that lives here is asked from the phone it is on. */
    @Test
    fun `this device makes no key in the app and a phone answers for it`() = runBlocking<Unit> {
        val executor = PasskeyExecutor()
        executor.words = { "said:$it" }
        try {
            executor.register("k", emptyList(), KeyMethod.Platform, rpId = "getvela.app")
            fail("a key was made on this device in the app")
        } catch (failure: PasskeyFailure) {
            assertEquals(FailureKind.NotSupported, failure.kind)
            assertEquals("said:${PasskeyExecutor.RECOVERY_KEYS_KEY}", failure.message)
        }
        assertEquals(PasskeyExecutor.AssertionPath.Hybrid, PasskeyExecutor.assertionPath("internal", KeyMethod.Platform))
        assertEquals(PasskeyExecutor.AssertionPath.Hybrid, PasskeyExecutor.assertionPath("", KeyMethod.Platform))
        assertEquals(PasskeyExecutor.AssertionPath.SecurityKey, PasskeyExecutor.assertionPath("usb,nfc", KeyMethod.Platform))
        assertEquals(PasskeyExecutor.AssertionPath.Hybrid, PasskeyExecutor.assertionPath("usb", KeyMethod.Hybrid))
    }

    /**
     * D1, D14: a ceremony with no recovery rpId runs on SignThis; one the
     * flow fixed in recovery (the operation's own `rp_id`, read by the core)
     * runs in the app, for that rpId — and nothing else reaches the app's own
     * ceremony. A unit with no page is filed under SignThis's rpId.
     */
    @Test
    fun `a ceremony runs on SignThis unless its flow is in recovery`() {
        val plain = JSONObject().put("type", "authenticate_passkey").put("method", "platform")
        assertEquals(SigningRoute.SignThis("web"), SigningRoute.ceremony(null, OnboardingExecutor.recoveryRpId(plain)))
        assertEquals("getvela.app", OnboardingExecutor.walletRpId(plain))
        try {
            OnboardingExecutor.inVela(plain)
            fail("a getvela.app ceremony reached the app's own call")
        } catch (failure: PasskeyFailure) {
            assertEquals(FailureKind.NotSupported, failure.kind)
        }
        val recovering = JSONObject(plain.toString()).put("rp_id", "example.org")
        assertEquals(SigningRoute.Recovery("example.org"), SigningRoute.ceremony(null, OnboardingExecutor.recoveryRpId(recovering)))
        assertEquals("example.org", OnboardingExecutor.inVela(recovering))
        assertEquals("example.org", OnboardingExecutor.walletRpId(recovering))
        // Anything but a domain the core writes is not recovery.
        val bogus = JSONObject(plain.toString()).put("rp_id", "https://example.org/")
        assertNull(OnboardingExecutor.recoveryRpId(bogus))
    }

    /** The card's cancel ends the wait: nothing signed, said as closed. */
    @Test
    fun `a signer whose page is given up on ends closed`() = runBlocking<Unit> {
        SignThisChecks.setForBoard(
            SignThisChecks.State(
                last = SignThisChecks.Checked(
                    observed = null,
                    ended = true, atMs = System.currentTimeMillis(),
                    line = uniffi.vela_core_uniffi.signthisWebAdmit(null, System.currentTimeMillis().toULong()),
                ),
            ),
        )
        SignThisChecks.fetch = SignThisChecks.Fetch { _ -> null to true }
        var opened: String? = null
        val signer = SignThisSigner(openPage = { url -> opened = url; true }, words = { it })
        val operation = JSONObject().put("type", "authenticate_passkey").put("method", "platform").toString()
        val step = async {
            signer.ceremony(operation, "", "", null, null, null)
        }
        // The card asks first; the page's check did not pass here, so nothing opens.
        withTimeout(5_000) { while (signer.state.value == null) delay(10) }
        assertEquals(SignThisSigner.Card.Stage.Ready, signer.state.value?.stage)
        signer.answer(false)
        val ended = step.await()
        assertEquals(SignThisCeremonyStep.Failed(FailureKind.Cancelled, null), ended)
        assertNull("nothing was opened", opened)
    }

    private fun unhex(hex: String): ByteArray = hex.removePrefix("0x").chunked(2).map { it.toInt(16).toByte() }.toByteArray()
}
